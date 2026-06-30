'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Sparkles, Send, ChevronRight, ArrowLeft, Loader2, User, X, Plus, MessageSquare, PanelLeft } from 'lucide-react';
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

// ─── Time formatter ───────────────────────────────────────────────────────────
const formatTime = (dateStr) => {

  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// ─── Suggestion pills ─────────────────────────────────────────────────────────
const SuggestionPill = ({ label, onClick }) => (
  <button
    onClick={onClick}
    className="whitespace-nowrap text-xs text-gray-300 bg-[#111625] border border-white/10 px-4 py-2 rounded-full hover:border-[#C19A4A]/40 hover:text-[#C19A4A] transition-all active:scale-[0.97] shrink-0"
  >
    {label}
  </button>
);

// ─── Chat message bubble ──────────────────────────────────────────────────────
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

// ─── Typing indicator ─────────────────────────────────────────────────────────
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

// ─── Suggestions ──────────────────────────────────────────────────────────────
const SUGGESTIONS = [
  'Draft proposal for motion design brief',
  'Apply to the De-Fi job for me',
  'Summarize my skill for a recruiter',
];

// ─── Main Component ───────────────────────────────────────────────────────────
const isUserAuthenticated = (authState) => {
  // Centralized auth eligibility:
  // Authenticated ONLY when hydration is complete AND user exists.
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

  // Chat sidebar (now session-based)
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Session/thread state 
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);

  // Track which tier user selected before opening the Solana modal
  const [selectedPackage, setSelectedPackage] = useState(null);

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

  const TOPUP_PACKAGES = {
    snack: {
      credits: 5,
      usdtSmallestUnit: BigInt(500000), // 0.50 USDT at 6 decimals
      name: 'Quick Task Pack',
      desc: '5 Mini Me Credits — great for one quick proposal',
    },
    pro: {
      credits: 50,
      usdtSmallestUnit: BigInt(5000000), // 5.00 USDT at 6 decimals
      name: 'Pro Marketer Bundle',
      desc: '50 Mini Me Credits — best value, zero interruptions',
    },
  };

  const messagesEndRef                        = useRef(null);
  const messagesContainerRef                  = useRef(null);
  const subscriptionRef                       = useRef(null);


  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    // Get initial session + subscribe to reliable auth state updates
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

        const [history, userProfile, userProofs] = await Promise.all([
          getChatHistory(userAgent.id),
          getProfile(currentUser.id),
          getUserProofs(currentUser.id),
        ]);
        setChatHistory(history);
        setProfile(userProfile);
        setProofs(userProofs);

        // Fetch domain questions responses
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

  useEffect(() => {
    if (!agent) return;
    subscriptionRef.current = subscribeToChatUpdates(agent.id, (newMessage) => {
      setChatHistory(prev => {
        const exists = prev.some(msg => msg.id === newMessage.id);
        if (exists) return prev;
        return [...prev, newMessage];
      });
    });
    return () => { if (subscriptionRef.current) subscriptionRef.current.unsubscribe(); };
  }, [agent]);

  useEffect(() => {
    if (!messagesContainerRef.current) return;

    // Always scroll after render settles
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

  const handleSendMessage = async (text = chatMessage) => {
    // We added `text = chatMessage` so the main input bar works alongside the suggestion pills!
    if (!text || !text.trim() || sendingMessage || !agent) return;
    
    if (authLoading) return;
    if (!authUser) {
      router.push('/login');
      return;
    }

    setChatMessage('');
    setSendingMessage(true);

    try {
      const resolvedUserId = localStorage.getItem('user_id') || authUser?.id;
      if (!resolvedUserId) {
        console.error('[mini-me] Missing resolved user_id');
        setSendingMessage(false);
        return;
      }

      // 1) Lazy credit reset BEFORE any credit check/deduction
      // We rely on `user_type` + hirer created_at when available from profile row.
      // Notes:
      // - professionals/talents reset to 15 daily at 00:00 UTC when last_credit_reset is before today 00:00 UTC
      // - hirers get: if account < 2 months old and last_credit_reset is from a previous calendar month => reset to 20
      // - hirers account >= 2 months => no reset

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

      // 2) Now fetch credits (post-reset) using the same user_id column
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

      // 3) The Paywall Gate
      if (currentCredits <= 0) {
        setPaywallResetMeta(resetResultForPaywallMeta);
        setShowPaywall(true);
        setSendingMessage(false);
        return;
      }

      // 4) Send the Message (This now bypasses the Edge Function paywall)
      const chatResult = await chatWithAgent(
  agent.id,
  text,
  { profile, proofs, agent, domainQuestions },
  walletContext,
  sessionToken
);

if (chatResult?.premiumAction) {
  console.log('[mini-me] Premium action detected:', chatResult.premiumAction);
  // Canvas implementation in next step
}

      // 5) Deduct 1 credit (same resolvedUserId)
      const { error: deductErr } = await supabase
        .from('profiles')
        .update({ credits: currentCredits - 1 })
        .eq('user_id', resolvedUserId);

      if (deductErr) {
        console.warn('[mini-me] Credit deduction failed but message was sent:', deductErr);
      }

    } catch (error) {
      console.error('Send message error:', error);
      // Handle wallet-not-connected failure here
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
          {/* Mobile drawer backdrop */}
          <div
            className={`fixed inset-0 z-[60] lg:hidden transition-opacity ${sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
            onClick={() => setSidebarOpen(false)}
          />

          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:w-[330px] xl:w-[360px] shrink-0">
            <div className="relative p-[2px] rounded-2xl bg-gradient-to-br from-[#C19A4A] via-[#d9b563] to-blue-500 w-full">
              <div className="bg-[#111625] rounded-2xl border border-white/10 h-[100dvh] overflow-hidden flex flex-col">
                <div className="p-4 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#C19A4A]/15 border border-[#C19A4A]/30 flex items-center justify-center shrink-0">
                      <Sparkles size={16} className="text-[#C19A4A]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">Mini Me</div>
                      <div className="text-[11px] text-gray-400 truncate">Resume • Reports • 4-credit work</div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 my-4" />

                <div className="px-4 space-y-3 overflow-y-auto">
                  <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Chats</div>

                  <button
                    className="w-full text-left rounded-xl px-3 py-2 bg-white/5 border border-white/10 hover:border-[#C19A4A]/40 hover:bg-[#C19A4A]/10 transition-all"
                    type="button"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-white font-semibold truncate">Main Conversation</span>
                      <span className="text-[10px] text-[#C19A4A] font-bold">Live</span>
                    </div>
                    <div className="text-[11px] text-gray-400 mt-1 truncate">Draft & improve using proofs</div>
                  </button>

                  <div className="rounded-xl px-3 py-2 bg-[#0B0F1B] border border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-gray-400">Premium generation</span>
                      <span className="text-[11px] text-[#C19A4A] font-semibold">4 credits</span>
                    </div>
                    <div className="mt-3 text-[11px] text-gray-400 leading-relaxed">
                      Resume, report & document refinement actions.
                    </div>
                  </div>
                </div>

                <div className="mt-auto p-4 border-t border-white/10 text-[11px] text-gray-400">
                  Tip: use suggestions for faster prompts.
                </div>
              </div>
            </div>
          </aside>

          {/* Mobile Drawer */}
          <aside
            className={`lg:hidden fixed left-0 top-0 z-[80] h-[100dvh] w-[86%] max-w-[340px] transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative p-[2px] rounded-2xl bg-gradient-to-br from-[#C19A4A] via-[#d9b563] to-blue-500 h-full">
              <div className="bg-[#111625] rounded-2xl border border-white/10 h-full overflow-hidden flex flex-col">
                <div className="p-4 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#C19A4A]/15 border border-[#C19A4A]/30 flex items-center justify-center shrink-0">
                      <Sparkles size={16} className="text-[#C19A4A]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">Mini Me</div>
                      <div className="text-[11px] text-gray-400 truncate">Chats</div>
                    </div>
                  </div>

                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300 hover:bg-white/10 transition-colors"
                    aria-label="Close sidebar"
                    type="button"
                  >
                    <ChevronRight size={16} className="rotate-180" />
                  </button>
                </div>

                <div className="border-t border-white/10 my-4" />

                <div className="px-4 space-y-3 overflow-y-auto">
                  <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Conversations</div>

                  <button
                    className="w-full text-left rounded-xl px-3 py-2 bg-white/5 border border-white/10 hover:border-[#C19A4A]/40 hover:bg-[#C19A4A]/10 transition-all"
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-white font-semibold truncate">Main Conversation</span>
                      <span className="text-[10px] text-[#C19A4A] font-bold">Live</span>
                    </div>
                    <div className="text-[11px] text-gray-400 mt-1 truncate">Resume • Reports • 4-credit work</div>
                  </button>

                  <div className="rounded-xl px-3 py-2 bg-[#0B0F1B] border border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-gray-400">Premium generation</span>
                      <span className="text-[11px] text-[#C19A4A] font-semibold">4 credits</span>
                    </div>
                  </div>
                </div>

                <div className="mt-auto p-4 border-t border-white/10 text-[11px] text-gray-400">
                  Tap outside to close.
                </div>
              </div>
            </div>
          </aside>

          {/* Chat Column */}
          <div className="flex-1 min-h-0 flex flex-col lg:pl-0">
            {/* Top row */}
            <div className="py-3 shrink-0 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors shrink-0"
                  aria-label="Open sidebar"
                  type="button"
                >
                  <PanelLeft size={15} />
                </button>

                <button
                  onClick={() => router.push('/professionals/mini-me-control')}
                  className="inline-flex items-center text-[#C19A4A] text-sm hover:underline gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Control Panel
                </button>
              </div>

              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden inline-flex items-center gap-2 text-sm text-[#C19A4A] hover:underline px-2 py-1"
                type="button"
              >
                <ChevronRight size={16} className="rotate-180" />
                Chats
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

                      {chatHistory.length < 3 && (
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 justify-center">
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
                  <i className="fa-solid fa-lock text-[#C19A4A]"></i>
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

              {/* Replace your single button with this 2-Option Grid */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <button
                  onClick={() => {
                    setSelectedPackage(TOPUP_PACKAGES.snack);
                    setShowPaywall(false);
                    setShowPaymentModal(true);
                  }}
                  className="p-3.5 rounded-xl border border-white/10 bg-[#111625]/80 hover:bg-[#111625] hover:border-[#C19A4A]/50 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 group-hover:text-white transition-colors">Starter</span>
                    <div className="text-white font-bold text-base mt-0.5">5 Credits</div>
                    <div className="text-[#C19A4A] text-xs font-semibold mt-1">0.50 USDT</div>
                  </div>
                  <div className="text-[10px] text-gray-500 mt-3">Perfect for a quick task</div>
                </button>

                <button
                  onClick={() => {
                    setSelectedPackage(TOPUP_PACKAGES.pro);
                    setShowPaywall(false);
                    setShowPaymentModal(true);
                  }}
                  className="relative p-3.5 rounded-xl border border-[#C19A4A] bg-gradient-to-b from-[#C19A4A]/15 to-[#111625] hover:from-[#C19A4A]/25 transition-all text-left flex flex-col justify-between shadow-[0_0_15px_rgba(193,154,74,0.12)] cursor-pointer"
                >
                  <div className="absolute -top-2.5 right-3 bg-[#C19A4A] text-[#0B0F1B] text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide">
                    Best Value
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-[#C19A4A]">Power User</span>
                    <div className="text-white font-bold text-base mt-0.5">50 Credits</div>
                    <div className="text-[#C19A4A] text-xs font-semibold mt-1">5.00 USDT</div>
                  </div>
                  <div className="text-[10px] text-gray-300 mt-3 font-medium">Zero interruptions</div>
                </button>
              </div>

              <button
                onClick={() => {
                  setShowPaywall(false);
                  setSelectedPackage(null);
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
