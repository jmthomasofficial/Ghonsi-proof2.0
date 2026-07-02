'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Sparkles, Send, ChevronRight, ArrowLeft, Loader2, User, X, Plus, MessageSquare, PanelLeft, Upload, LayoutDashboard } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import { getCurrentUser } from '@/utils/supabaseAuth';
import { getUserAgent } from '@/utils/miniMeApi';
import { Player } from '@lottiefiles/react-lottie-player';
import {
  chatWithAgent,
  subscribeToSessionChatUpdates,
  createNewSession,
  getUserSessions,
  getSessionHistory,
} from '@/utils/agentChatApi';
import { getProfile } from '@/utils/profileApi';
import { getUserProofs } from '@/utils/proofsApi';
import { getDomainQuestionsProfessionals } from '@/utils/domainQuestionsApi';
import SolanaPaymentModal from '@/components/shared/SolanaPaymentModal';
import PremiumCanvas from '@/components/shared/PremiumCanvas';

//  Time formatter 
const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

//  Suggestion pills
const SuggestionPill = ({ label, onClick }) => (
  <button
    onClick={onClick}
    className="whitespace-nowrap text-xs text-gray-300 bg-[#111625] border border-white/10 px-4 py-2 rounded-full hover:border-[#C19A4A]/40 hover:text-[#C19A4A] transition-all active:scale-[0.97] shrink-0"
  >
    {label}
  </button>
);

//  Chat message bubble 
const MessageBubble = ({ msg, isFirstInGroup, onPremiumAction }) => {
  if (msg.message_type === 'agent') {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
        {isFirstInGroup && (
          <div className="flex items-center gap-2 mb-1.5">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] blur-sm opacity-60" />
              <div className="relative w-6 h-6 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
                <Bot size={12} strokeWidth={2} className="text-[#0B0F1B]" />
              </div>
            </div>
            <span className="text-xs font-semibold font-[Inter] text-[#C19A4A]">Mini Me</span>
          </div>
        )}
        <div className="flex gap-2 items-start">
          {!isFirstInGroup && <div className="w-6 shrink-0" />}
          <div className="relative p-[1.5px] rounded-2xl rounded-tl-sm bg-gradient-to-br from-[#C19A4A]/40 to-transparent max-w-[85%]">
            <div className="bg-[#111625] rounded-2xl rounded-tl-sm px-4 py-3">
              <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{msg.message}</p>
            </div>
          </div>
        </div>
        <div className="ml-8 mt-1">
          <span className="text-[10px] text-gray-600">{msg.created_at ? formatTime(msg.created_at) : ''}</span>
        </div>

        {msg.metadata?.premiumAction && (
          <div className="ml-8 mt-3">
            <button
              onClick={() => onPremiumAction?.(msg.metadata.premiumAction)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C19A4A]/20 to-[#d9b563]/20 border border-[#C19A4A]/40 hover:border-[#C19A4A] hover:from-[#C19A4A]/30 hover:to-[#d9b563]/30 transition-all group"
            >
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center shrink-0">
                <Sparkles size={10} className="text-[#0B0F1B]" />
              </div>
              <span className="text-sm font-semibold text-[#C19A4A] group-hover:text-[#d9b563] transition-colors">
                Generate Premium {msg.metadata.premiumAction.charAt(0) + msg.metadata.premiumAction.slice(1).toLowerCase()}
                <span className="text-xs text-gray-400 font-normal ml-1">(4 credits)</span>
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      {isFirstInGroup && (
        <div className="flex justify-end items-center gap-2 mb-1.5">
          <span className="text-xs font-semibold text-gray-400">You</span>
          <div className="w-5 h-5 rounded-full bg-[#1A1F2E] border border-white/10 flex items-center justify-center">
            <User size={10} className="text-gray-400" />
          </div>
        </div>
      )}
      <div className="flex justify-end">
        <div className="bg-[#C19A4A] rounded-2xl rounded-tr-sm px-4 py-3 max-w-[80%]">
          <p className="text-sm text-[#0B0F1B] leading-relaxed whitespace-pre-wrap font-medium">{msg.message}</p>
        </div>
      </div>
      <div className="text-right mt-1 mr-1">
        <span className="text-[10px] text-gray-600">{msg.created_at ? formatTime(msg.created_at) : ''}</span>
      </div>
    </div>
  );
};

//  Typing indicator   ─
const TypingIndicator = () => (
  <div className="animate-in fade-in duration-200">
    <div className="flex items-center gap-2 mb-1.5">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] blur-sm opacity-60" />
        <div className="relative w-6 h-6 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
          <Bot size={12} strokeWidth={2} className="text-[#0B0F1B]" />
        </div>
      </div>
      <span className="text-xs font-semibold text-[#C19A4A]">Mini Me</span>
    </div>
    <div className="flex gap-2 items-start">
      <div className="relative p-[1.5px] rounded-2xl rounded-tl-sm bg-gradient-to-br from-[#C19A4A]/40 to-transparent">
        <div className="bg-[#111625] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-[#C19A4A] animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  </div>
);

//  Suggestions 
const SUGGESTIONS = [
  'Draft proposal for motion design brief',
  'Apply to the De-Fi job for me',
  'Summarize my skill for a recruiter',
];

//  Main Component 
const isUserAuthenticated = (authState) => {
  return authState?.authLoading === false && !!authState?.user;
};

function MiniThemAI() {
  const router = useRouter();
  const walletContext = useWallet();
  const { user: authUser, authLoading } = useAuth();
  const [agent, setAgent]                     = useState(null);
  const [chatHistory, setChatHistory]         = useState([]);
  const [chatMessage, setChatMessage]         = useState('');
  const [sendingMessage, setSendingMessage]   = useState(false);
  const [profile, setProfile]                 = useState(null);
  const [proofs, setProofs]                   = useState([]);
  const [domainQuestions, setDomainQuestions] = useState(null);
  const [loading, setLoading]                 = useState(true);
  const [sessionToken, setSessionToken]       = useState(null);
  const [showPaywall, setShowPaywall]             = useState(false);
  const [showPaymentModal, setShowPaymentModal]   = useState(false);
  const [paywallResetMeta, setPaywallResetMeta] = useState(null);

  const [canvasOpen, setCanvasOpen] = useState(false);
  const [canvasActionType, setCanvasActionType] = useState(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);

  const activeSessionIdRef = useRef(null);
  const subscriptionReadyRef = useRef(false);
  const autoKickoffDoneRef = useRef(false);

  const [selectedPackage, setSelectedPackage] = useState(null);
  const [sliderCredits, setSliderCredits] = useState(5);

  const initialScrollDoneRef = useRef(false);

  const scrollToBottom = (behavior = 'auto') => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
      return;
    }
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  const calculateCreditPrice = (credits) => {
    const pricePerCredit = 0.15 - (0.05 * (credits - 1) / 49);
    const totalUsdt = pricePerCredit * credits;
    const totalSmallestUnit = BigInt(Math.round(totalUsdt * 1000000)); // USDT has 6 decimals
    const discountPercent = Math.round(((0.15 - pricePerCredit) / 0.15) * 100);
    return {
      credits,
      pricePerCredit: pricePerCredit.toFixed(3),
      totalUsdt: totalUsdt.toFixed(2),
      totalSmallestUnit,
      discountPercent,
    };
  };

  const messagesEndRef                        = useRef(null);
  const messagesContainerRef                  = useRef(null);
  const subscriptionRef                       = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.access_token) setSessionToken(session.access_token);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) setSessionToken(session.access_token);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const initData = async () => {
      try {
        if (authLoading) return;

        const currentUser = authUser || (await getCurrentUser());

        if (!currentUser) { router.push('/login'); return; }

        const userAgent = await getUserAgent(currentUser.id);
        if (!userAgent) { router.push('/professionals/mini-me'); return; }
        setAgent(userAgent);

        const [userProfile, userProofs] = await Promise.all([
          getProfile(currentUser.id),
          getUserProofs(currentUser.id),
        ]);

        setProfile(userProfile);
        setProofs(userProofs);

        try {
          const domainQuestionsData = await getDomainQuestionsProfessionals(currentUser.id);
          setDomainQuestions(domainQuestionsData);
        } catch (error) {
          console.log('No domain questions found:', error);
        }
      } catch (error) {
        console.error('Init error:', error);
      } finally {
        if (!authLoading) setLoading(false);
      }
    };
    initData();
  }, [router, authLoading, authUser]);

  // ── Load real conversation sessions for the sidebar ─
  useEffect(() => {
    if (!agent) return;

    const loadSessions = async () => {
      try {
        const sessionIds = await getUserSessions(agent.id);
        if (!sessionIds || sessionIds.length === 0) {
          setSessions([]);
          return;
        }

        const enriched = await Promise.all(
          sessionIds.map(async (sessionId) => {
            try {
              const history = await getSessionHistory(sessionId);
              const firstUserMsg = history?.find(m => m.message_type === 'user');
              return {
                session_id: sessionId,
                first_message: firstUserMsg?.message || null,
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
        console.error('[mini-me] Failed to load sessions:', err);
        setSessions([]);
      }
    };

    loadSessions();
  }, [agent]);

  useEffect(() => {
    if (!agent) return;

    const ensureActiveSessionAndLoad = async () => {
      try {
        const sessionIds = await getUserSessions(agent.id);

        // Kill-switch fix: if no sessions exist yet, create one so the subscription can start.
        if (!sessionIds || sessionIds.length === 0) {
          const freshId = createNewSession();

          const nowIso = new Date().toISOString();
          setSessions([
            {
              session_id: freshId,
              first_message: null,
              created_at: nowIso,
            },
          ]);
          setActiveSessionId(freshId);
          activeSessionIdRef.current = freshId;
          setChatHistory([]);
          return;
        }

        // If we already have an activeSessionId, keep it; otherwise choose newest session.
        const newestSessionId = sessionIds[0] || null;

        const targetSessionId = activeSessionId || newestSessionId;
        if (!targetSessionId) {
          setActiveSessionId(null);
          activeSessionIdRef.current = null;
          setChatHistory([]);
          return;
        }

        setActiveSessionId(targetSessionId);
        activeSessionIdRef.current = targetSessionId;

        const history = await getSessionHistory(targetSessionId);
        setChatHistory(history || []);
      } catch (err) {
        console.error('[mini-me] Failed to initialize active session:', err);
      }
    };

    ensureActiveSessionAndLoad();
    // We intentionally depend only on `agent` here; session switching is handled elsewhere.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent]);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    if (!agent) return;
    if (!activeSessionId) return;

    subscriptionReadyRef.current = false;

    // Unsubscribe previous session subscription (if any)
    if (subscriptionRef.current) {
      subscriptionRef.current.unsubscribe();
      subscriptionRef.current = null;
    }

    const sub = subscribeToSessionChatUpdates(
      agent.id,
      activeSessionId,
      (newMessage) => {
        // Client-side guard: ignore inserts not matching the currently active session.
        // (Server filter should already do this, but avoids stale callbacks during rapid switches.)
        if (newMessage?.session_id && newMessage.session_id !== activeSessionIdRef.current) return;

        setChatHistory(prev => {
          const exists = prev.some(msg => msg.id === newMessage.id);
          if (exists) return prev;
          return [...prev, newMessage];
        });
      }
    );

    subscriptionRef.current = sub;
    subscriptionReadyRef.current = true;

    return () => {
      if (subscriptionRef.current) subscriptionRef.current.unsubscribe();
      subscriptionRef.current = null;
      subscriptionReadyRef.current = false;
    };
  }, [agent, activeSessionId]);

  // Send first message immediately after page load (after session + realtime subscription are ready)
  useEffect(() => {
    if (!agent) return;
    if (!activeSessionId) return;
    if (!subscriptionReadyRef.current) return;
    if (autoKickoffDoneRef.current) return;
    if (authLoading) return;
    if (!authUser) return;
    if (chatHistory.length > 0) return;

    autoKickoffDoneRef.current = true;

    const firstSuggestion = SUGGESTIONS?.[0] || 'Draft proposal for motion design brief';
    handleSendMessage(firstSuggestion, {
      sessionIdOverride: activeSessionId,
      skipOptimisticUi: false,
    }).catch(() => {});
  }, [agent, activeSessionId, authLoading, authUser, chatHistory.length]);

  useEffect(() => {
    if (!messagesContainerRef.current) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!initialScrollDoneRef.current) {
          initialScrollDoneRef.current = true;
        }
        scrollToBottom('auto');
      });
    });
  }, [chatHistory, sendingMessage]);

  const handleOpenCanvas = async (actionType) => {
    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) return;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', resolvedUserId)
        .single();

      const currentCredits = Number(profileRow?.credits || 0);

      if (currentCredits < 4) {
        setPaywallResetMeta(null);
        setShowPaywall(true);
        return;
      }

      setCanvasActionType(actionType);
      setCanvasOpen(true);
    } catch (err) {
      console.error('[canvas] Check failed:', err);
    }
  };

  const handleCanvasSuccess = async () => {
    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) return;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', resolvedUserId)
        .single();

      const currentCredits = Number(profileRow?.credits || 0);
      const newBalance = Math.max(0, currentCredits - 4);

      await supabase
        .from('profiles')
        .update({ credits: newBalance })
        .eq('user_id', resolvedUserId);

      setProfile(prev => ({ ...prev, credits: newBalance }));
    } catch (err) {
      console.error('[canvas] Deduction failed:', err);
    }
  };

  const handleSendMessage = async (text = chatMessage, options = {}) => {
    const { sessionIdOverride = null, skipOptimisticUi = false } = options;

    if (!text || !text.trim() || sendingMessage || !agent) return;

    if (authLoading) return;
    if (!authUser) {
      router.push('/login');
      return;
    }

    setSendingMessage(true);

    // Edge case: user hits send before ensureActiveSessionAndLoad finishes
    let sessionIdToUse = sessionIdOverride || activeSessionId;
    if (!sessionIdToUse) {
      sessionIdToUse = createNewSession();
      setActiveSessionId(sessionIdToUse);
      activeSessionIdRef.current = sessionIdToUse;
      // Keep sidebar reasonably in sync for new users
      setSessions(prev => {
        if (prev.some(s => s.session_id === sessionIdToUse)) return prev;
        const fresh = {
          session_id: sessionIdToUse,
          first_message: null,
          created_at: new Date().toISOString(),
        };
        return [fresh, ...prev];
      });
      setChatHistory([]);
    }

    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) {
        console.error('[mini-me] Missing resolved user_id');
        setSendingMessage(false);
        return;
      }

      // Paywall/credits path: do credit check BEFORE optimistic UI
      const { data: profileRowForReset, error: resetErr } = await supabase
        .from('profiles')
        .select('user_type, credits, last_credit_reset, created_at')
        .eq('user_id', resolvedUserId)
        .maybeSingle();

      if (resetErr && resetErr.code !== 'PGRST116') {
        console.error('[mini-me] Failed to fetch profile for reset:', resetErr);
        setSendingMessage(false);
        return;
      }

      const userType = profileRowForReset?.user_type;
      const lastCreditResetRaw = profileRowForReset?.last_credit_reset;
      const creditsCurrentRaw = profileRowForReset?.credits;
      const createdAtRaw = profileRowForReset?.created_at;

      const now = new Date();
      const todayUtcMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));

      const lastResetDate = lastCreditResetRaw ? new Date(lastCreditResetRaw) : null;
      const hasLastReset = !!lastResetDate && !Number.isNaN(lastResetDate.getTime());

      const shouldResetProfessionalsOrTalent =
        (userType === 'professional' || userType === 'talent') &&
        (!hasLastReset || lastResetDate < todayUtcMidnight);

      const resetResultForPaywallMeta = { creditsResetTo: null, resetWhen: null };

      if (shouldResetProfessionalsOrTalent) {
        const { error: resetCreditsErr } = await supabase
          .from('profiles')
          .update({
            credits: 15,
            last_credit_reset: todayUtcMidnight.toISOString(),
          })
          .eq('user_id', resolvedUserId);

        if (resetCreditsErr) {
          console.warn('[mini-me] Professional/Talent reset failed:', resetCreditsErr);
        } else {
          resetResultForPaywallMeta.creditsResetTo = 15;
          resetResultForPaywallMeta.resetWhen = todayUtcMidnight.toISOString();
        }
      } else if (userType === 'hirer') {
        const createdAt = createdAtRaw ? new Date(createdAtRaw) : null;
        const hasCreatedAt = !!createdAt && !Number.isNaN(createdAt.getTime());

        const twoMonthsAgo = new Date(now.getTime() - 2 * 30 * 24 * 60 * 60 * 1000);
        const accountYoungerThanTwoMonths = hasCreatedAt ? createdAt >= twoMonthsAgo : false;

        const lastResetMonthKey = hasLastReset
          ? `${lastResetDate.getUTCFullYear()}-${lastResetDate.getUTCMonth()}`
          : null;

        const currentMonthKey = `${now.getUTCFullYear()}-${now.getUTCMonth()}`;
        const isPreviousCalendarMonth = hasLastReset && lastResetMonthKey && lastResetMonthKey !== currentMonthKey;

        const shouldResetHirer = accountYoungerThanTwoMonths && isPreviousCalendarMonth;

        if (shouldResetHirer) {
          const monthResetAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
          const { error: resetCreditsErr } = await supabase
            .from('profiles')
            .update({
              credits: 20,
              last_credit_reset: monthResetAt.toISOString(),
            })
            .eq('user_id', resolvedUserId);

          if (resetCreditsErr) {
            console.warn('[mini-me] Hirer reset failed:', resetCreditsErr);
          } else {
            resetResultForPaywallMeta.creditsResetTo = 20;
            resetResultForPaywallMeta.resetWhen = monthResetAt.toISOString();
          }
        }
      }

      const { data: profileRow, error: creditsErr } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', resolvedUserId)
        .maybeSingle();

      if (creditsErr && creditsErr.code !== 'PGRST116') {
        console.error('[mini-me] Failed to fetch credits:', creditsErr);
        setSendingMessage(false);
        return;
      }

      const currentCredits = Number(profileRow?.credits ?? creditsCurrentRaw ?? 0);

      if (currentCredits <= 0) {
        setPaywallResetMeta(resetResultForPaywallMeta);
        setShowPaywall(true);
        setSendingMessage(false);
        return;
      }

      // Optimistic UI — show user message immediately (only after credits check passed)
      if (!skipOptimisticUi) {
        setChatHistory(prev => [
          ...prev,
          {
            id: `temp_${Date.now()}`,
            message: text,
            message_type: 'user',
            created_at: new Date().toISOString(),
          },
        ]);
      }

      setChatMessage('');

      const chatResult = await chatWithAgent(
        agent.id,
        text,
        { profile, proofs, agent, domainQuestions },
        walletContext,
        sessionToken,
        sessionIdToUse
      );

      if (chatResult?.premiumAction) {
        console.log('[mini-me] Premium action detected:', chatResult.premiumAction);
      }

      const { error: deductErr } = await supabase
        .from('profiles')
        .update({ credits: currentCredits - 1 })
        .eq('user_id', resolvedUserId);

      if (deductErr) {
        console.warn('[mini-me] Credit deduction failed but message was sent:', deductErr);
      }

    } catch (error) {
      console.error('Send message error:', error);
      if (error?.code === 'WALLET_NOT_CONNECTED') {
        try {
          const didConnect = await walletContext.connectWallet?.();
          if (didConnect) {
            await chatWithAgent(
              agent.id,
              text,
              { profile, proofs, agent, domainQuestions },
              walletContext,
              sessionToken
            );
          }
        } catch (e) {
          console.error('Wallet connect retry failed:', e);
        }
      }
    } finally {
      setSendingMessage(false);
    }
  };

  const handleTopUpSuccess = async (txSignature) => {
    if (!selectedPackage) return;
    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) return;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', resolvedUserId)
        .maybeSingle();

      const currentCredits = Number(profileRow?.credits ?? 0);
      const newCredits = currentCredits + selectedPackage.credits;

      const { error } = await supabase
        .from('profiles')
        .update({ credits: newCredits })
        .eq('user_id', resolvedUserId);

      if (error) {
        console.error('[mini-me] Failed to add credits after payment:', error);
        return;
      }

      console.log(`[mini-me] Topped up ${selectedPackage.credits} credits. New total: ${newCredits}`);
      setShowPaymentModal(false);
      setShowPaywall(false);
      setSelectedPackage(null);
      setPaywallResetMeta(null);
    } catch (err) {
      console.error('[mini-me] Top-up success handler error:', err);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0F1B] text-white flex items-center justify-center pt-[105px]">
        <Loader2 size={48} className="animate-spin text-[#C19A4A]" />
      </div>
    );
  }

  if (!agent) return null;

  return (
    <>
      <div
        className="text-white pt-[105px] relative overflow-hidden flex flex-col h-[100dvh]"
        style={{ fontFamily: 'Inter, sans-serif' }}
      >
        {/* Ambient blobs */}
        <div className="fixed inset-0 opacity-25 pointer-events-none">
          <div className="absolute top-0 -left-40 w-96 h-96 bg-[#C19A4A] rounded-full mix-blend-multiply filter blur-[128px] animate-blob" />
          <div className="absolute top-0 -right-40 w-96 h-96 bg-[#d9b563] rounded-full mix-blend-multiply filter blur-[128px] animate-blob animation-delay-2000" />
          <div className="absolute -bottom-40 left-1/2 w-96 h-96 bg-blue-500 rounded-full mix-blend-multiply filter blur-[128px] animate-blob animation-delay-4000" />
        </div>

        {/* Gold grid */}
        <div className="fixed inset-0 pointer-events-none opacity-20">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `
                linear-gradient(90deg, rgba(193,154,74,0.1) 1px, transparent 1px),
                linear-gradient(0deg,  rgba(193,154,74,0.1) 1px, transparent 1px)
              `,
              backgroundSize: '80px 80px',
            }}
          />
        </div>

        <div className="relative z-10 px-4 flex flex-1 min-h-0 w-full transition-all duration-300">

          {/* Sidebar backdrop — all breakpoints, hidden by default */}
          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          {/* Sidebar — hidden by default, user-triggered via toggle */}
          <aside className={`
            fixed top-0 left-0 h-full z-50 w-[260px]
            flex flex-col
            bg-[#0d1117] border-r border-[#C19A4A]/15
            transition-transform duration-300 ease-in-out
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          `} style={{ paddingTop: '105px' }}>

            {/* Sidebar header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center shrink-0">
                  <Sparkles size={13} className="text-[#0B0F1B]" />
                </div>
                <span className="text-white font-bold text-sm">Mini Me</span>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                type="button"
              >
                <X size={14} />
              </button>
            </div>

            {/* New Chat button */}
            <div className="px-3 py-3 shrink-0">
              <button
                onClick={async () => {
                  setSidebarOpen(false);
                  try {
                    const newSessionId = createNewSession();
                    setActiveSessionId(newSessionId);
                    setChatHistory([]);
                    // Update sidebar list quickly (optional, but helps UX)
                    setSessions(prev => [{ session_id: newSessionId, first_message: null, created_at: new Date().toISOString() }, ...prev]);
                  } catch (e) {
                    console.error('[mini-me] Failed to create new session:', e);
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[#C19A4A]/30 bg-[#C19A4A]/8 hover:bg-[#C19A4A]/15 hover:border-[#C19A4A]/50 transition-all group"
                type="button"
              >
                <div className="w-5 h-5 rounded-md bg-[#C19A4A]/20 flex items-center justify-center shrink-0">
                  <Plus size={12} className="text-[#C19A4A]" />
                </div>
                <span className="text-sm text-gray-300 group-hover:text-white transition-colors font-medium">New Chat</span>
              </button>
            </div>

            {/* Conversations list */}
            <div className="flex-1 overflow-y-auto px-2 pb-2">
              <div className="px-2 py-2 mb-1">
                <span className="text-[10px] text-gray-600 font-bold uppercase tracking-[0.15em]">Recent</span>
              </div>

              {sessions.length === 0 ? (
                <div className="px-3 py-6 text-center">
                  <p className="text-xs text-gray-600">No conversations yet.</p>
                  <p className="text-xs text-gray-700 mt-1">Start chatting to see history here.</p>
                </div>
              ) : (
                sessions.map((session, idx) => {
                  const isActive = activeSessionId === session.session_id;
                  const title = session.first_message
                    ? session.first_message.slice(0, 35) + (session.first_message.length > 35 ? '...' : '')
                    : `Chat ${idx + 1}`;
                  return (
                    <button
                      key={session.session_id || idx}
                      onClick={async () => {
                        setActiveSessionId(session.session_id);
                        setSidebarOpen(false);
                        try {
                          const history = await getSessionHistory(session.session_id);
                          setChatHistory(history || []);
                        } catch (err) {
                          console.error('[mini-me] Failed to load session history:', err);
                        }
                      }}
                      className={`w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all mb-0.5 group ${
                        isActive
                          ? 'bg-[#C19A4A]/12 border border-[#C19A4A]/25 text-white'
                          : 'hover:bg-white/5 text-gray-400 hover:text-gray-200 border border-transparent'
                      }`}
                      type="button"
                    >
                      <MessageSquare size={13} className={`mt-0.5 shrink-0 ${isActive ? 'text-[#C19A4A]' : 'text-gray-600 group-hover:text-gray-400'}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate leading-snug">{title}</p>
                        {session.created_at && (
                          <p className="text-[10px] text-gray-600 mt-0.5">
                            {new Date(session.created_at).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Credits footer */}
            <div className="px-3 py-3 border-t border-white/8 shrink-0">
              <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#111625] border border-[#C19A4A]/20">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#C19A4A]/20 to-[#d9b563]/20 flex items-center justify-center shrink-0">
                  <Sparkles size={12} className="text-[#C19A4A]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold">Credits</p>
                  <p className="text-white text-xs font-bold">{profile?.credits ?? '—'} remaining</p>
                </div>
              </div>
            </div>
          </aside>

          {/* Chat Column */}
          <div className="flex-1 min-h-0 flex flex-col lg:pl-0">

            {/* Top row */}
            <div className="py-3 shrink-0 flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors shrink-0"
                aria-label="Open sidebar"
                type="button"
              >
                <PanelLeft size={15} />
              </button>

              <button
                onClick={() => router.push('/professionals/dashboard')}
                className="inline-flex items-center text-[#C19A4A] text-sm hover:underline gap-1"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </button>
            </div>

            {/* Chat surface (card-like) */}
            <div className="relative p-[2px] rounded-2xl bg-gradient-to-br from-[#C19A4A] via-[#d9b563] to-blue-500 flex-1 min-h-0 overflow-hidden">
              <div className="bg-[#111625] rounded-2xl border border-white/10 h-full overflow-hidden flex flex-col">

                {/* Messages container */}
                <div
                  className="flex-1 overflow-y-auto min-h-0"
                  ref={messagesContainerRef}
                >
                  {chatHistory.length === 0 ? (
                    <div className="min-h-full flex flex-col items-center justify-center text-center px-2 py-10">
                      <div className="relative mb-8">
                        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] blur-2xl opacity-30" />
                        <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center">
                          <Sparkles size={32} strokeWidth={1.5} className="text-[#0B0F1B]" />
                        </div>
                      </div>

                      <h1 className="text-3xl font-bold text-white mb-2">Mini Me</h1>
                      <p className="text-gray-400 text-sm mb-10">
                        Your AI-powered Mini Me — trained on your verified proofs
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-lg mb-8">
                        {SUGGESTIONS.map((suggestion, index) => (
                          <button
                            key={index}
                            onClick={() => handleSendMessage(suggestion)}
                            className="text-left p-4 rounded-xl border border-white/10 bg-[#111625]/80 hover:border-[#C19A4A]/30 hover:bg-[#111625] transition-all group"
                            type="button"
                          >
                            <p className="text-sm text-gray-300 group-hover:text-white transition-colors">
                              {suggestion}
                            </p>
                            <ChevronRight size={14} className="text-gray-600 group-hover:text-[#C19A4A] mt-2 transition-colors" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5 py-2">
                      <div className="flex items-center justify-center py-2">
                        <div className="flex items-center gap-2">
                          <div className="relative w-6 h-6 flex items-center justify-center">
                            <Player
                              autoplay
                              loop
                              src="/assets/animations/lottie_transparent.json"
                              style={{ width: 100, height: 100 }}
                            />
                          </div>
                          <span className="text-m text-[#C19A4A] font-semibold">Mini Me</span>
                        </div>
                      </div>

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
                      <div ref={messagesEndRef} />

                      {chatHistory.filter(m => m.message_type === 'agent').length >= 1 &&
                        chatHistory.filter(m => m.message_type === 'agent').length < 3 && (
                          <div className="max-w-[85%] ml-8 mt-4 mb-2">
                            <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-2 font-semibold">
                              Quick actions
                            </p>
                            <div className="flex gap-2 flex-wrap">
                              <button
                                onClick={() => router.push('/professionals/create-profile')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-[#C19A4A] bg-[#C19A4A]/10 border border-[#C19A4A]/20 hover:bg-[#C19A4A]/20 hover:border-[#C19A4A]/40 transition-all"
                                type="button"
                              >
                                <User size={10} />
                                Complete your profile
                              </button>
                              <button
                                onClick={() => router.push('/professionals/upload')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-gray-400 bg-white/5 border border-white/10 hover:bg-white/10 hover:text-white transition-all"
                                type="button"
                              >
                                <Upload size={10} />
                                Upload a proof
                              </button>
                              <button
                                onClick={() => router.push('/professionals/dashboard')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-gray-400 bg-white/5 border border-white/10 hover:bg-white/10 hover:text-white transition-all"
                                type="button"
                              >
                                <LayoutDashboard size={10} />
                                Dashboard
                              </button>
                            </div>
                          </div>
                        )}

                      {chatHistory.length < 3 && (
                        <div className="flex gap-6 overflow-x-auto no-scrollbar pb-2 justify-center">
                          {SUGGESTIONS.map((s) => (
                            <SuggestionPill
                              key={s}
                              label={s}
                              onClick={() => handleSendMessage(s)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Input Bar (pinned) */}
                <div className="py-3 shrink-0 border-t border-white/10">
                  <div className="relative p-[2px] rounded-2xl bg-gradient-to-br from-[#C19A4A] via-[#d9b563] to-blue-500 mx-4 mb-2">
                    <div className="bg-[#111625] rounded-2xl flex items-center gap-3 px-4 py-3">
                      <input
                        type="text"
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Message Mini Me..."
                        className="flex-1 bg-transparent text-sm text-white placeholder:text-gray-500 focus:outline-none"
                      />
                      <button
                        onClick={() => handleSendMessage()}
                        disabled={!chatMessage.trim() || sendingMessage}
                        className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C19A4A] to-[#d9b563] flex items-center justify-center text-[#0B0F1B] hover:from-[#d9b563] hover:to-[#C19A4A] hover:shadow-[0_0_14px_rgba(193,154,74,0.5)] transition-all active:scale-[0.95] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                        type="button"
                      >
                        <Send size={15} strokeWidth={2} />
                      </button>
                    </div>
                  </div>

                  <p className="text-center text-xs text-gray-600">
                    Mini Me can make mistakes. Verify important information.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <PremiumCanvas
          isOpen={canvasOpen}
          onClose={() => {
            setCanvasOpen(false);
            setCanvasActionType(null);
          }}
          onSuccess={handleCanvasSuccess}
          actionType={canvasActionType}
          profile={profile}
          proofs={proofs}
          domainQuestions={domainQuestions}
          chatHistory={chatHistory}
          sessionToken={sessionToken}
          marketContext=""
        />

        <style>{`
          @keyframes blob {
            0%, 100% { transform: translate(0, 0) scale(1); }
            25%       { transform: translate(20px, -50px) scale(1.1); }
            50%       { transform: translate(-20px, 20px) scale(0.9); }
            75%       { transform: translate(50px, 50px) scale(1.05); }
          }
          .animate-blob { animation: blob 7s infinite; }
          .animation-delay-2000 { animation-delay: 2s; }
          .animation-delay-4000 { animation-delay: 4s; }
          .no-scrollbar::-webkit-scrollbar { display: none; }
          .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
          input[type='range']::-webkit-slider-thumb {
            -webkit-appearance: none;
            appearance: none;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background: linear-gradient(135deg, #C19A4A, #d9b563);
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(193,154,74,0.5);
            border: 2px solid #0B0F1B;
          }
          input[type='range']::-moz-range-thumb {
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background: linear-gradient(135deg, #C19A4A, #d9b563);
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(193,154,74,0.5);
            border: 2px solid #0B0F1B;
          }
        `}</style>
      </div>

      {showPaywall && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
          <div className="w-full max-w-md">
            <div className="relative p-[2px] rounded-2xl bg-gradient-to-br from-[#C19A4A] via-[#d9b563] to-blue-500 shadow-2xl">
              <div className="bg-[#0d1020] rounded-[14px] p-6">
                <button
                  onClick={() => setShowPaywall(false)}
                  className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Dismiss paywall"
                >
                  <X size={14} />
                </button>

                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-[#C19A4A]/15 border border-[#C19A4A]/30 flex items-center justify-center shrink-0">
                    <Sparkles size={18} className="text-[#C19A4A]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-white font-bold text-lg leading-tight">Credits exhausted</h3>
                    <p className="text-gray-400 text-sm mt-1">Your Mini Me credits have hit zero. Top up to continue chatting.</p>
                  </div>
                </div>

                <div className="bg-[#111625] rounded-xl border border-white/10 p-4 mb-4">
                  <p className="text-gray-300 text-xs leading-relaxed">
                    <span className="text-[#C19A4A] font-semibold">Reset schedule:</span><br />
                    Professionals &amp; talent: resets daily at <span className="font-mono">00:00 UTC</span>.<br />
                    Hirers: resets monthly during the first <span className="font-mono">2 months</span>.
                  </p>
                  {paywallResetMeta?.creditsResetTo && paywallResetMeta?.resetWhen && (
                    <p className="text-gray-400 text-[11px] mt-3 font-mono">
                      Last reset applied: {new Date(paywallResetMeta.resetWhen).toISOString()} → credits = {paywallResetMeta.creditsResetTo}
                    </p>
                  )}
                </div>

                <div className="mb-4">
                  {(() => {
                    const priceInfo = calculateCreditPrice(sliderCredits);
                    return (
                      <>
                        {/* Live price display */}
                        <div className="bg-[#111625] rounded-xl border border-[#C19A4A]/20 p-4 mb-4">
                          <div className="flex items-baseline justify-between mb-1">
                            <span className="text-2xl font-black text-white">{priceInfo.credits}</span>
                            <span className="text-xs text-gray-500 uppercase tracking-wider">Credits</span>
                          </div>
                          <div className="flex items-baseline justify-between">
                            <span className="text-[#C19A4A] text-lg font-bold">${priceInfo.totalUsdt} USDT</span>
                            {priceInfo.discountPercent > 0 && (
                              <span className="text-[10px] text-green-400 font-semibold bg-green-400/10 px-2 py-0.5 rounded-full">
                                {priceInfo.discountPercent}% off
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-600 mt-1">
                            ${priceInfo.pricePerCredit} per credit
                          </p>
                        </div>

                        {/* Slider */}
                        <div className="px-1 mb-2">
                          <input
                            type="range"
                            min="1"
                            max="50"
                            value={sliderCredits}
                            onChange={(e) => setSliderCredits(Number(e.target.value))}
                            className="w-full h-2 rounded-full appearance-none cursor-pointer bg-white/10 accent-[#C19A4A]"
                            style={{
                              background: `linear-gradient(to right, #C19A4A 0%, #d9b563 ${((sliderCredits - 1) / 49) * 100}%, rgba(255,255,255,0.1) ${((sliderCredits - 1) / 49) * 100}%, rgba(255,255,255,0.1) 100%)`,
                            }}
                          />
                          <div className="flex justify-between text-[10px] text-gray-600 mt-1.5">
                            <span>1 credit</span>
                            <span>50 credits</span>
                          </div>
                        </div>

                        {/* Quick-select pills */}
                        <div className="flex gap-2 mb-4">
                          {[1, 5, 10, 25, 50].map((val) => (
                            <button
                              key={val}
                              onClick={() => setSliderCredits(val)}
                              className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                                sliderCredits === val
                                  ? 'bg-[#C19A4A] text-[#0B0F1B]'
                                  : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              {val}
                            </button>
                          ))}
                        </div>

                        {/* Purchase button */}
                        <button
                          onClick={() => {
                            setSelectedPackage({
                              credits: priceInfo.credits,
                              usdtSmallestUnit: priceInfo.totalSmallestUnit,
                              desc: `${priceInfo.credits} Mini Me Credits top-up`,
                            });
                            setShowPaywall(false);
                            setShowPaymentModal(true);
                          }}
                          className="w-full px-4 py-3.5 rounded-xl bg-gradient-to-r from-[#C19A4A] to-[#d9b563] text-[#0B0F1B] text-sm font-bold hover:shadow-[0_0_20px_rgba(193,154,74,0.4)] transition-all"
                        >
                          Buy {priceInfo.credits} Credits for ${priceInfo.totalUsdt} USDT
                        </button>
                      </>
                    );
                  })()}
                </div>

                <button
                  onClick={() => {
                    setShowPaywall(false);
                    setSelectedPackage(null);
                    setSliderCredits(5);
                  }}
                  className="w-full mt-0 px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SolanaPaymentModal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setSelectedPackage(null);
          setSliderCredits(5);
        }}
        onSuccess={handleTopUpSuccess}
        type="request"
        description={selectedPackage?.desc || 'Mini Me Credits top-up'}
        amountOverride={selectedPackage?.usdtSmallestUnit ?? undefined}
      />
    </>
  );
}

export default MiniThemAI;