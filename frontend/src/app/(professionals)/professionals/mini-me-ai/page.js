'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bot, Sparkles, Send, ChevronRight, ArrowLeft,
  Loader2, User, X, Plus, MessageSquare, PanelLeft,
  Upload, LayoutDashboard, Square, ChevronDown
} from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import { getCurrentUser } from '@/utils/supabaseAuth';
import { getUserAgent } from '@/utils/miniMeApi';
import { Player } from '@lottiefiles/react-lottie-player';
import {
  getChatHistory,
  chatWithAgent,
  subscribeToChatUpdates,
  getUserSessions,
  getSessionHistory,
} from '@/utils/agentChatApi';
import { getProfile } from '@/utils/profileApi';
import { getUserProofs } from '@/utils/proofsApi';
import { getDomainQuestionsProfessionals } from '@/utils/domainQuestionsApi';
import SolanaPaymentModal from '@/components/shared/SolanaPaymentModal';
import PremiumCanvas from '@/components/shared/PremiumCanvas';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatTime = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const isYesterday = new Date(now - 86400000).toDateString() === d.toDateString();
  if (isToday) return 'Today';
  if (isYesterday) return 'Yesterday';
  return d.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' });
};

// ─── Message Bubble ───────────────────────────────────────────────────────────
const MessageBubble = ({ msg, isFirstInGroup, onPremiumAction }) => {
  const isAgent = msg.message_type === 'agent';

  if (isAgent) {
    return (
      <div className="group animate-in fade-in slide-in-from-bottom-1 duration-200">
        {isFirstInGroup && (
          <div className="flex items-center gap-2 mb-2">
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] blur-[6px] opacity-50" />
              <div className="relative w-6 h-6 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
                <Bot size={11} strokeWidth={2.5} className="text-[#0B0F1B]" />
              </div>
            </div>
            <span className="text-xs font-semibold text-[#C19A4A] tracking-wide">Mini Me</span>
          </div>
        )}
        <div className={`flex gap-2 items-start ${!isFirstInGroup ? 'pl-8' : ''}`}>
          <div className="max-w-[88%]">
            <div className="bg-[#151B2D] border border-white/8 rounded-2xl rounded-tl-sm px-4 py-3">
              <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap select-text">{msg.message}</p>
            </div>
            <span className="text-[10px] text-gray-600 mt-1 ml-1 block">{formatTime(msg.created_at)}</span>
          </div>
        </div>

        {msg.metadata?.premiumAction && (
          <div className={`mt-2 ${!isFirstInGroup ? 'pl-8' : ''}`}>
            <button
              onClick={() => onPremiumAction?.(msg.metadata.premiumAction)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#C19A4A]/10 border border-[#C19A4A]/30 hover:bg-[#C19A4A]/20 hover:border-[#C19A4A]/50 transition-all group/btn"
            >
              <Sparkles size={12} className="text-[#C19A4A]" />
              <span className="text-xs font-semibold text-[#C19A4A]">
                Generate Premium {msg.metadata.premiumAction.charAt(0) + msg.metadata.premiumAction.slice(1).toLowerCase()}
              </span>
              <span className="text-[10px] text-gray-500 font-normal">4 credits</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-1 duration-200 flex flex-col items-end">
      {isFirstInGroup && (
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="text-xs text-gray-500 font-medium">You</span>
          <div className="w-5 h-5 rounded-full bg-[#1E2435] border border-white/10 flex items-center justify-center">
            <User size={9} className="text-gray-400" />
          </div>
        </div>
      )}
      <div className="max-w-[80%]">
        <div className="bg-[#C19A4A] rounded-2xl rounded-tr-sm px-4 py-3">
          <p className="text-sm text-[#0B0F1B] leading-relaxed whitespace-pre-wrap font-medium select-text">{msg.message}</p>
        </div>
        <span className="text-[10px] text-gray-600 mt-1 mr-1 block text-right">{formatTime(msg.created_at)}</span>
      </div>
    </div>
  );
};

// ─── Typing Indicator ─────────────────────────────────────────────────────────
const TypingIndicator = () => (
  <div className="animate-in fade-in duration-200 flex items-start gap-2">
    <div className="relative shrink-0 mt-0.5">
      <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] blur-[6px] opacity-50" />
      <div className="relative w-6 h-6 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
        <Bot size={11} strokeWidth={2.5} className="text-[#0B0F1B]" />
      </div>
    </div>
    <div className="bg-[#151B2D] border border-white/8 rounded-2xl rounded-tl-sm px-4 py-3.5">
      <div className="flex items-center gap-1">
        {[0, 1, 2].map(i => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-[#C19A4A]/60 animate-bounce"
            style={{ animationDelay: `${i * 0.12}s`, animationDuration: '0.8s' }}
          />
        ))}
      </div>
    </div>
  </div>
);

// ─── Suggestions ──────────────────────────────────────────────────────────────
const SUGGESTIONS = [
  { label: 'Draft a proposal for a motion design brief', short: 'Draft proposal' },
  { label: 'Apply to the DeFi job posting for me', short: 'Apply to DeFi job' },
  { label: 'Summarize my skills for a recruiter', short: 'Summarize skills' },
];

// ─── Empty State ──────────────────────────────────────────────────────────────
const EmptyState = ({ onSuggestion, profileName }) => (
  <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
    <div className="relative mb-6">
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#C19A4A] to-[#d9b563] blur-xl opacity-25" />
      <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
        <Sparkles size={26} strokeWidth={1.5} className="text-[#0B0F1B]" />
      </div>
    </div>
    <h2 className="text-xl font-bold text-white mb-1">
      {profileName ? `Hi ${profileName.split(' ')[0]}, I'm your Mini Me` : "I'm your Mini Me"}
    </h2>
    <p className="text-gray-500 text-sm mb-8 max-w-xs leading-relaxed">
      Trained on your verified proofs and Nigerian market data. What can I help you with?
    </p>
    <div className="grid grid-cols-1 gap-2 w-full max-w-sm">
      {SUGGESTIONS.map((s, i) => (
        <button
          key={i}
          onClick={() => onSuggestion(s.label)}
          className="flex items-center justify-between p-3.5 rounded-xl border border-white/8 bg-white/[0.02] hover:bg-white/[0.05] hover:border-[#C19A4A]/25 transition-all group text-left"
        >
          <span className="text-sm text-gray-400 group-hover:text-gray-200 transition-colors">{s.label}</span>
          <ChevronRight size={14} className="text-gray-700 group-hover:text-[#C19A4A] transition-colors shrink-0 ml-3" />
        </button>
      ))}
    </div>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
function MiniThemAI() {
  const router = useRouter();
  const walletContext = useWallet();
  const { user: authUser, authLoading } = useAuth();

  // ── Core state
  const [agent, setAgent]                         = useState(null);
  const [chatHistory, setChatHistory]             = useState([]);
  const [chatMessage, setChatMessage]             = useState('');
  const [sendingMessage, setSendingMessage]       = useState(false);
  const [profile, setProfile]                     = useState(null);
  const [proofs, setProofs]                       = useState([]);
  const [domainQuestions, setDomainQuestions]     = useState(null);
  const [loading, setLoading]                     = useState(true);
  const [sessionToken, setSessionToken]           = useState(null);

  // ── Sidebar state
  const [sidebarOpen, setSidebarOpen]             = useState(false);
  const [sessions, setSessions]                   = useState([]);
  const [activeSessionId, setActiveSessionId]     = useState(null);
  const [sessionsLoading, setSessionsLoading]     = useState(false);

  // ── Canvas state
  const [canvasOpen, setCanvasOpen]               = useState(false);
  const [canvasActionType, setCanvasActionType]   = useState(null);

  // ── Paywall state
  const [showPaywall, setShowPaywall]             = useState(false);
  const [showPaymentModal, setShowPaymentModal]   = useState(false);
  const [paywallResetMeta, setPaywallResetMeta]   = useState(null);
  const [sliderCredits, setSliderCredits]         = useState(5);
  const [selectedPackage, setSelectedPackage]     = useState(null);

  // ── Refs
  const messagesEndRef           = useRef(null);
  const messagesContainerRef     = useRef(null);
  const textareaRef              = useRef(null);
  const subscriptionRef          = useRef(null);
  const abortControllerRef       = useRef(null);

  // ── Credit pricing
  const calculateCreditPrice = useCallback((credits) => {
    const pricePerCredit = 0.15 - (0.05 * (credits - 1) / 49);
    const totalUsdt = pricePerCredit * credits;
    const totalSmallestUnit = BigInt(Math.round(totalUsdt * 1_000_000));
    const discountPercent = Math.round(((0.15 - pricePerCredit) / 0.15) * 100);
    return {
      credits,
      pricePerCredit: pricePerCredit.toFixed(3),
      totalUsdt: totalUsdt.toFixed(2),
      totalSmallestUnit,
      discountPercent,
    };
  }, []);

  // ── Auto-resize textarea
  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, []);

  useEffect(() => { autoResize(); }, [chatMessage, autoResize]);

  // ── Scroll to bottom
  const scrollToBottom = useCallback((behavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  useEffect(() => {
    if (chatHistory.length > 0 || sendingMessage) {
      requestAnimationFrame(() => scrollToBottom(chatHistory.length <= 1 ? 'auto' : 'smooth'));
    }
  }, [chatHistory, sendingMessage, scrollToBottom]);

  // ── Auth session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.access_token) setSessionToken(session.access_token);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) setSessionToken(session.access_token);
    });
    return () => subscription.unsubscribe();
  }, []);

  // ── Init data
  useEffect(() => {
    const initData = async () => {
      try {
        if (authLoading) return;
        const currentUser = authUser || (await getCurrentUser());
        if (!currentUser) { router.push('/login'); return; }

        const userAgent = await getUserAgent(currentUser.id);
        if (!userAgent) { router.push('/professionals/mini-me'); return; }
        setAgent(userAgent);

        const [history, userProfile, userProofs] = await Promise.all([
          getChatHistory(userAgent.id),
          getProfile(currentUser.id),
          getUserProofs(currentUser.id),
        ]);

        setChatHistory(history || []);
        setProfile(userProfile);
        setProofs(userProofs || []);

        try {
          const dq = await getDomainQuestionsProfessionals(currentUser.id);
          setDomainQuestions(dq);
        } catch { /* no domain questions */ }
      } catch (err) {
        console.error('[mini-me] Init error:', err);
      } finally {
        if (!authLoading) setLoading(false);
      }
    };
    initData();
  }, [router, authLoading, authUser]);

  // ── Load sessions for sidebar
  useEffect(() => {
    if (!agent) return;
    const loadSessions = async () => {
      setSessionsLoading(true);
      try {
        const sessionIds = await getUserSessions(agent.id);
        if (!sessionIds?.length) { setSessions([]); return; }

        const enriched = await Promise.all(
          sessionIds.map(async (sessionId) => {
            try {
              const history = await getSessionHistory(sessionId);
              const firstUser = history?.find(m => m.message_type === 'user');
              return {
                session_id: sessionId,
                first_message: firstUser?.message || null,
                created_at: history?.[0]?.created_at || null,
              };
            } catch {
              return { session_id: sessionId, first_message: null, created_at: null };
            }
          })
        );

        enriched.sort((a, b) => {
          if (!a.created_at) return 1;
          if (!b.created_at) return -1;
          return new Date(b.created_at) - new Date(a.created_at);
        });

        setSessions(enriched);
      } catch (err) {
        console.error('[mini-me] Sessions load error:', err);
      } finally {
        setSessionsLoading(false);
      }
    };
    loadSessions();
  }, [agent]);

  // ── Realtime chat updates
  useEffect(() => {
    if (!agent) return;
    subscriptionRef.current = subscribeToChatUpdates(agent.id, (newMsg) => {
      setChatHistory(prev => {
        if (prev.some(m => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
    });
    return () => subscriptionRef.current?.unsubscribe();
  }, [agent]);

  // ── Canvas handlers
  const handleOpenCanvas = useCallback(async (actionType) => {
    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) return;
      const { data } = await supabase
        .from('profiles').select('credits').eq('user_id', resolvedUserId).single();
      if (Number(data?.credits ?? 0) < 4) {
        setPaywallResetMeta(null);
        setShowPaywall(true);
        return;
      }
      setCanvasActionType(actionType);
      setCanvasOpen(true);
    } catch (err) {
      console.error('[canvas] Open error:', err);
    }
  }, [authUser]);

  const handleCanvasSuccess = useCallback(async () => {
    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) return;
      const { data } = await supabase
        .from('profiles').select('credits').eq('user_id', resolvedUserId).single();
      const current = Number(data?.credits ?? 0);
      await supabase.from('profiles')
        .update({ credits: Math.max(0, current - 4) })
        .eq('user_id', resolvedUserId);
      setProfile(prev => ({ ...prev, credits: Math.max(0, current - 4) }));
    } catch (err) {
      console.error('[canvas] Deduction error:', err);
    }
  }, [authUser]);

  // ── Send message
  const handleSendMessage = useCallback(async (text = chatMessage) => {
    const trimmed = (typeof text === 'string' ? text : chatMessage).trim();
    if (!trimmed || sendingMessage || !agent) return;
    if (authLoading || !authUser) { router.push('/login'); return; }

    setChatMessage('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setSendingMessage(true);

    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) { setSendingMessage(false); return; }

      // Credit check + lazy reset
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('user_type, credits, last_credit_reset, created_at')
        .eq('user_id', resolvedUserId)
        .maybeSingle();

      const userType = profileRow?.user_type;
      let credits = Number(profileRow?.credits ?? 0);
      const lastResetDate = profileRow?.last_credit_reset ? new Date(profileRow.last_credit_reset) : null;
      const now = new Date();
      const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

      // Talent daily reset
      if ((userType === 'professional' || userType === 'talent') &&
          (!lastResetDate || lastResetDate < todayUTC)) {
        await supabase.from('profiles')
          .update({ credits: 15, last_credit_reset: todayUTC.toISOString() })
          .eq('user_id', resolvedUserId);
        credits = 15;
      }

      // Hirer monthly reset (first 2 months)
      if (userType === 'hirer' && profileRow?.created_at) {
        const createdAt = new Date(profileRow.created_at);
        const monthsElapsed = (now.getFullYear() - createdAt.getFullYear()) * 12 +
          (now.getMonth() - createdAt.getMonth());
        if (monthsElapsed < 2 && lastResetDate) {
          const isNewMonth = lastResetDate.getMonth() !== now.getMonth() ||
            lastResetDate.getFullYear() !== now.getFullYear();
          if (isNewMonth) {
            await supabase.from('profiles')
              .update({ credits: 20, last_credit_reset: now.toISOString() })
              .eq('user_id', resolvedUserId);
            credits = 20;
          }
        }
      }

      if (credits < 1) {
        setPaywallResetMeta(null);
        setShowPaywall(true);
        setSendingMessage(false);
        return;
      }

      // Send message — optimistic UI
      const optimisticMsg = {
        id: `optimistic-${Date.now()}`,
        message: trimmed,
        message_type: 'user',
        created_at: new Date().toISOString(),
        agent_id: agent.id,
        metadata: {},
      };
      setChatHistory(prev => [...prev, optimisticMsg]);

      const chatResult = await chatWithAgent(
        agent.id,
        trimmed,
        { profile, proofs, agent, domainQuestions },
        walletContext,
        sessionToken
      );

      if (chatResult?.premiumAction) {
        console.log('[mini-me] Premium action:', chatResult.premiumAction);
      }

      // Deduct credit
      await supabase.from('profiles')
        .update({ credits: credits - 1 })
        .eq('user_id', resolvedUserId);

      setProfile(prev => ({ ...prev, credits: (prev?.credits ?? 1) - 1 }));

    } catch (err) {
      console.error('[mini-me] Send error:', err);
      // Remove optimistic message on error
      setChatHistory(prev => prev.filter(m => !m.id?.startsWith('optimistic-')));
    } finally {
      setSendingMessage(false);
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [chatMessage, sendingMessage, agent, authLoading, authUser, profile, proofs,
      domainQuestions, walletContext, sessionToken, router]);

  // ── Top-up
  const handleTopUpSuccess = useCallback(async () => {
    if (!selectedPackage) return;
    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) return;
      const { data } = await supabase
        .from('profiles').select('credits').eq('user_id', resolvedUserId).maybeSingle();
      const current = Number(data?.credits ?? 0);
      const newCredits = current + selectedPackage.credits;
      await supabase.from('profiles')
        .update({ credits: newCredits }).eq('user_id', resolvedUserId);
      setProfile(prev => ({ ...prev, credits: newCredits }));
      setShowPaymentModal(false);
      setShowPaywall(false);
      setSelectedPackage(null);
      setSliderCredits(5);
    } catch (err) {
      console.error('[mini-me] Top-up error:', err);
    }
  }, [selectedPackage, authUser]);

  // ── Keyboard handler for textarea
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
    // Shift+Enter: let it naturally add a newline (default textarea behavior)
  }, [handleSendMessage]);

  // ── Session click
  const handleSessionClick = useCallback(async (session) => {
    setActiveSessionId(session.session_id);
    setSidebarOpen(false);
    try {
      const history = await getSessionHistory(session.session_id);
      setChatHistory(history || []);
    } catch (err) {
      console.error('[mini-me] Load session error:', err);
    }
  }, []);

  // ── Loading state
  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#0B0F1B] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
            <Sparkles size={20} className="text-[#0B0F1B]" />
          </div>
          <div className="flex gap-1">
            {[0, 1, 2].map(i => (
              <span key={i} className="w-1 h-1 rounded-full bg-[#C19A4A]/60 animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!agent) return null;

  const priceInfo = calculateCreditPrice(sliderCredits);

  // ── Render
  return (
    <>
      <div
        className="fixed inset-0 bg-[#0B0F1B] text-white flex overflow-hidden"
        style={{ fontFamily: 'Inter, sans-serif', paddingTop: '72px' }}
      >
        {/* Subtle ambient glow */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-1/4 w-[500px] h-[300px] bg-[#C19A4A] opacity-[0.03] rounded-full blur-[80px]" />
          <div className="absolute bottom-0 right-1/4 w-[400px] h-[200px] bg-blue-500 opacity-[0.03] rounded-full blur-[80px]" />
        </div>

        {/* ── Sidebar backdrop ── */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── Sidebar ── */}
        <aside className={`
          fixed top-0 left-0 bottom-0 z-50 w-[260px] flex flex-col
          bg-[#0C0F1A] border-r border-white/[0.06]
          transition-transform duration-250 ease-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `} style={{ paddingTop: '72px' }}>

          {/* Sidebar top */}
          <div className="flex items-center justify-between px-3 py-3 shrink-0">
            <button
              onClick={() => {
                setSidebarOpen(false);
                setActiveSessionId(null);
                setChatHistory([]);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/[0.06] transition-colors w-full text-left"
              type="button"
            >
              <div className="w-5 h-5 rounded-md bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center shrink-0">
                <Plus size={11} className="text-[#0B0F1B]" />
              </div>
              <span className="text-sm font-medium text-gray-300">New chat</span>
            </button>
            <button
              onClick={() => setSidebarOpen(false)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-600 hover:text-gray-300 hover:bg-white/[0.06] transition-all ml-1 shrink-0"
              type="button"
            >
              <X size={14} />
            </button>
          </div>

          {/* Sessions list */}
          <div className="flex-1 overflow-y-auto px-2 pb-4">
            {sessionsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={16} className="animate-spin text-gray-600" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <MessageSquare size={20} className="text-gray-700 mx-auto mb-2" />
                <p className="text-xs text-gray-600">No conversations yet</p>
                <p className="text-[11px] text-gray-700 mt-1">Start a chat to see history here</p>
              </div>
            ) : (
              <>
                {/* Group by date */}
                {(() => {
                  const groups = {};
                  sessions.forEach(s => {
                    const label = formatDate(s.created_at) || 'Earlier';
                    if (!groups[label]) groups[label] = [];
                    groups[label].push(s);
                  });
                  return Object.entries(groups).map(([date, group]) => (
                    <div key={date}>
                      <p className="px-3 py-2 text-[10px] font-semibold text-gray-600 uppercase tracking-wider">{date}</p>
                      {group.map((session, idx) => {
                        const isActive = activeSessionId === session.session_id;
                        const title = session.first_message
                          ? session.first_message.slice(0, 32) + (session.first_message.length > 32 ? '…' : '')
                          : `Chat ${idx + 1}`;
                        return (
                          <button
                            key={session.session_id}
                            onClick={() => handleSessionClick(session)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all mb-px ${
                              isActive
                                ? 'bg-white/[0.08] text-white'
                                : 'text-gray-400 hover:bg-white/[0.04] hover:text-gray-200'
                            }`}
                            type="button"
                          >
                            <MessageSquare size={12} className={isActive ? 'text-[#C19A4A] shrink-0' : 'text-gray-700 shrink-0'} />
                            <span className="text-xs truncate">{title}</span>
                          </button>
                        );
                      })}
                    </div>
                  ));
                })()}
              </>
            )}
          </div>

          {/* Credits footer */}
          <div className="px-3 py-3 border-t border-white/[0.06] shrink-0">
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div className="w-6 h-6 rounded-lg bg-[#C19A4A]/15 flex items-center justify-center shrink-0">
                <Sparkles size={11} className="text-[#C19A4A]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-gray-600 uppercase tracking-wider font-medium">Credits</p>
                <p className="text-white text-xs font-bold">{profile?.credits ?? '—'} remaining</p>
              </div>
            </div>
          </div>
        </aside>

        {/* ── Main chat area ── */}
        <div className={`relative z-10 flex flex-col flex-1 min-w-0 transition-all duration-300 ${canvasOpen ? 'lg:mr-[45%]' : ''}`}>

          {/* Top bar */}
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-white/[0.06] bg-[#0B0F1B]/95 backdrop-blur-sm shrink-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-white/[0.06] transition-all shrink-0"
              type="button"
              aria-label="Open sidebar"
            >
              <PanelLeft size={16} />
            </button>

            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center shrink-0">
                <Bot size={12} className="text-[#0B0F1B]" />
              </div>
              <span className="text-sm font-semibold text-white">Mini Me</span>
              <span className="text-[11px] text-gray-600 hidden sm:block">· Your AI Marketing Twin</span>
            </div>

            <button
              onClick={() => router.push('/professionals/mini-me-control')}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors shrink-0"
              type="button"
            >
              <ArrowLeft size={12} />
              <span className="hidden sm:block">Control Panel</span>
            </button>
          </div>

          {/* Messages area */}
          <div
            className="flex-1 overflow-y-auto min-h-0 scroll-smooth"
            ref={messagesContainerRef}
          >
            {chatHistory.length === 0 ? (
              <EmptyState
                onSuggestion={handleSendMessage}
                profileName={profile?.display_name || profile?.name}
              />
            ) : (
              <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
                {chatHistory.map((msg, idx) => {
                  const isFirstInGroup =
                    idx === 0 || chatHistory[idx - 1].message_type !== msg.message_type;
                  return (
                    <MessageBubble
                      key={msg.id || idx}
                      msg={msg}
                      isFirstInGroup={isFirstInGroup}
                      onPremiumAction={handleOpenCanvas}
                    />
                  );
                })}

                {sendingMessage && <TypingIndicator />}

                {/* Silent nudges after first agent response */}
                {chatHistory.filter(m => m.message_type === 'agent').length >= 1 &&
                 chatHistory.filter(m => m.message_type === 'agent').length < 3 && (
                  <div className="flex gap-2 flex-wrap pl-8">
                    <button
                      onClick={() => router.push('/professionals/create-profile')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-[#C19A4A] bg-[#C19A4A]/10 border border-[#C19A4A]/15 hover:bg-[#C19A4A]/20 transition-all"
                      type="button"
                    >
                      <User size={9} />
                      Complete profile
                    </button>
                    <button
                      onClick={() => router.push('/professionals/upload')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-gray-400 bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] hover:text-gray-200 transition-all"
                      type="button"
                    >
                      <Upload size={9} />
                      Upload proof
                    </button>
                    <button
                      onClick={() => router.push('/professionals/dashboard')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-gray-400 bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] hover:text-gray-200 transition-all"
                      type="button"
                    >
                      <LayoutDashboard size={9} />
                      Dashboard
                    </button>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input area */}
          <div className="shrink-0 border-t border-white/[0.06] bg-[#0B0F1B]/95 backdrop-blur-sm px-4 py-3">
            <div className="max-w-2xl mx-auto">
              <div className="relative flex items-end gap-3 bg-[#13182A] border border-white/[0.08] rounded-2xl px-4 pt-3 pb-3 focus-within:border-[#C19A4A]/30 focus-within:bg-[#141929] transition-all">

                {/* Textarea */}
                <textarea
                  ref={textareaRef}
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onInput={autoResize}
                  placeholder="Message Mini Me…"
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-gray-600 focus:outline-none resize-none leading-relaxed max-h-40 overflow-y-auto"
                  style={{ minHeight: '22px' }}
                />

                {/* Send button */}
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!chatMessage.trim() || sendingMessage}
                  className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center text-[#0B0F1B] hover:shadow-[0_0_12px_rgba(193,154,74,0.4)] transition-all active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed shrink-0 self-end"
                  type="button"
                >
                  {sendingMessage
                    ? <Square size={10} className="fill-[#0B0F1B]" />
                    : <Send size={13} strokeWidth={2.5} />
                  }
                </button>
              </div>

              <p className="text-center text-[10px] text-gray-700 mt-2">
                Shift + Enter for new line · Mini Me can make mistakes
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Canvas ── */}
      <PremiumCanvas
        isOpen={canvasOpen}
        onClose={() => { setCanvasOpen(false); setCanvasActionType(null); }}
        onSuccess={handleCanvasSuccess}
        actionType={canvasActionType}
        profile={profile}
        proofs={proofs}
        domainQuestions={domainQuestions}
        chatHistory={chatHistory}
        sessionToken={sessionToken}
        marketContext=""
      />

      {/* ── Paywall modal ── */}
      {showPaywall && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm px-4 pb-4 sm:pb-0">
          <div className="w-full max-w-sm">
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#C19A4A]/15 flex items-center justify-center">
                    <Sparkles size={14} className="text-[#C19A4A]" />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-sm">Top up credits</p>
                    <p className="text-gray-500 text-[11px]">Credits reset daily for professionals</p>
                  </div>
                </div>
                <button
                  onClick={() => { setShowPaywall(false); setSliderCredits(5); }}
                  className="w-7 h-7 rounded-lg bg-white/[0.05] flex items-center justify-center text-gray-500 hover:text-white transition-colors"
                  type="button"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Slider section */}
              <div className="px-5 py-5">
                {/* Live price display */}
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <p className="text-3xl font-black text-white">{priceInfo.credits}
                      <span className="text-base font-medium text-gray-500 ml-1">credits</span>
                    </p>
                    <p className="text-[#C19A4A] font-bold text-lg mt-0.5">
                      ${priceInfo.totalUsdt} <span className="text-sm font-normal text-gray-500">USDT</span>
                    </p>
                  </div>
                  {priceInfo.discountPercent > 0 && (
                    <div className="bg-green-500/10 border border-green-500/20 rounded-xl px-3 py-2 text-center">
                      <p className="text-green-400 font-black text-lg">{priceInfo.discountPercent}%</p>
                      <p className="text-green-500/70 text-[10px] font-medium">off</p>
                    </div>
                  )}
                </div>

                {/* Slider */}
                <div className="mb-4">
                  <input
                    type="range"
                    min="1"
                    max="50"
                    value={sliderCredits}
                    onChange={(e) => setSliderCredits(Number(e.target.value))}
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
                    style={{
                      background: `linear-gradient(to right, #C19A4A 0%, #d9b563 ${((sliderCredits - 1) / 49) * 100}%, rgba(255,255,255,0.08) ${((sliderCredits - 1) / 49) * 100}%, rgba(255,255,255,0.08) 100%)`,
                    }}
                  />
                  <div className="flex justify-between text-[10px] text-gray-600 mt-1.5">
                    <span>1 credit · $0.15</span>
                    <span>50 credits · $5.00</span>
                  </div>
                </div>

                {/* Quick picks */}
                <div className="grid grid-cols-5 gap-1.5 mb-5">
                  {[1, 5, 10, 25, 50].map(val => (
                    <button
                      key={val}
                      onClick={() => setSliderCredits(val)}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                        sliderCredits === val
                          ? 'bg-[#C19A4A] text-[#0B0F1B]'
                          : 'bg-white/[0.04] text-gray-500 hover:bg-white/[0.08] hover:text-gray-300'
                      }`}
                      type="button"
                    >
                      {val}
                    </button>
                  ))}
                </div>

                {/* Per-credit rate */}
                <p className="text-[11px] text-gray-600 text-center mb-4">
                  ${priceInfo.pricePerCredit} per credit
                </p>

                {/* Buy button */}
                <button
                  onClick={() => {
                    setSelectedPackage({
                      credits: priceInfo.credits,
                      usdtSmallestUnit: priceInfo.totalSmallestUnit,
                      desc: `${priceInfo.credits} Mini Me Credits`,
                    });
                    setShowPaywall(false);
                    setShowPaymentModal(true);
                  }}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#C19A4A] to-[#d9b563] text-[#0B0F1B] text-sm font-bold hover:shadow-[0_0_20px_rgba(193,154,74,0.3)] transition-all active:scale-[0.99]"
                  type="button"
                >
                  Buy {priceInfo.credits} credits for ${priceInfo.totalUsdt} USDT
                </button>

                <button
                  onClick={() => { setShowPaywall(false); setSliderCredits(5); }}
                  className="w-full py-2.5 mt-2 text-xs text-gray-600 hover:text-gray-400 transition-colors"
                  type="button"
                >
                  Wait for daily reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Payment modal ── */}
      <SolanaPaymentModal
        isOpen={showPaymentModal}
        onClose={() => { setShowPaymentModal(false); setSelectedPackage(null); }}
        onSuccess={handleTopUpSuccess}
        type="request"
        description={selectedPackage?.desc || 'Mini Me Credits top-up'}
        amountOverride={selectedPackage?.usdtSmallestUnit ?? undefined}
      />

      <style>{`
        input[type='range']::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: linear-gradient(135deg, #C19A4A, #d9b563);
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(193,154,74,0.5);
          border: 2px solid #0B0F1B;
        }
        input[type='range']::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: linear-gradient(135deg, #C19A4A, #d9b563);
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(193,154,74,0.5);
          border: 2px solid #0B0F1B;
          border: none;
        }
        .scroll-smooth { scroll-behavior: smooth; }
        textarea { scrollbar-width: thin; scrollbar-color: rgba(193,154,74,0.2) transparent; }
        textarea::-webkit-scrollbar { width: 4px; }
        textarea::-webkit-scrollbar-track { background: transparent; }
        textarea::-webkit-scrollbar-thumb { background: rgba(193,154,74,0.2); border-radius: 2px; }
      `}</style>
    </>
  );
}

export default MiniThemAI;