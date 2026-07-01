import { supabase } from '@/lib/supabaseClient';

/**
 * Agent Chat API - Handles all chat history operations with Claude AI integration
 * Provides real-time chat functionality with persistent storage
 */

// ============================================
// 1. SAVE MESSAGE TO DATABASE
// ============================================

export const saveMessage = async (userId, messageType, message, sessionId = null, metadata = {}) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .insert({
        agent_id: userId,
        message_type: messageType,
        message: message,
        session_id: sessionId,
        metadata: metadata,
        status: 'sent'
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error saving message:', error);
    throw error;
  }
};

export const saveUserMessage = async (userId, message, sessionId = null) => {
  return saveMessage(userId, 'user', message, sessionId);
};

export const saveAgentMessage = async (userId, message, sessionId = null, metadata = {}) => {
  return saveMessage(userId, 'agent', message, sessionId, metadata);
};

// ============================================
// 2. RETRIEVE CHAT HISTORY
// ============================================

export const getChatHistory = async (userId, limit = 100, offset = 0) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .select('*')
      .eq('agent_id', userId)
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching chat history:', error);
    throw error;
  }
};

export const getRecentContext = async (userId, messageCount = 10) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .select('message_type, message, created_at')
      .eq('agent_id', userId)
      .order('created_at', { ascending: false })
      .limit(messageCount);

    if (error) throw error;
    return (data || []).reverse();
  } catch (error) {
    console.error('Error fetching recent context:', error);
    throw error;
  }
};

export const getSessionHistory = async (sessionId) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching session history:', error);
    throw error;
  }
};

// ============================================
// 3. REAL-TIME SUBSCRIPTIONS
// ============================================

export const subscribeToChatUpdates = (userId, onNewMessage) => {
  const subscription = supabase
    .channel(`agent_chats:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'agent_chats',
        filter: `agent_id=eq.${userId}`
      },
      (payload) => {
        console.log('New message received:', payload.new);
        onNewMessage(payload.new);
      }
    )
    .subscribe();

  return subscription;
};

export const subscribeToSessionChatUpdates = (agentId, sessionId, onNewMessage) => {
  const subscription = supabase
    .channel(`agent_chats:${agentId}:session:${sessionId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'agent_chats',
        filter: `agent_id=eq.${agentId} AND session_id=eq.${sessionId}`
      },
      (payload) => {
        console.log('New session message received:', payload.new);
        onNewMessage(payload.new);
      }
    )
    .subscribe();

  return subscription;
};

export const subscribeToAllChatEvents = (userId, callbacks = {}) => {
  const { onInsert, onUpdate, onDelete } = callbacks;

  const subscription = supabase
    .channel(`agent_chats_all:${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'agent_chats',
        filter: `agent_id=eq.${userId}`
      },
      (payload) => {
        console.log('Chat event:', payload);
        switch (payload.eventType) {
          case 'INSERT':
            onInsert?.(payload.new);
            break;
          case 'UPDATE':
            onUpdate?.(payload.new, payload.old);
            break;
          case 'DELETE':
            onDelete?.(payload.old);
            break;
        }
      }
    )
    .subscribe();

  return subscription;
};

// ============================================
// 4. MESSAGE MANAGEMENT
// ============================================

export const updateMessageStatus = async (messageId, status) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .update({ status })
      .eq('id', messageId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating message status:', error);
    throw error;
  }
};

export const deleteMessage = async (messageId) => {
  try {
    const { error } = await supabase
      .from('agent_chats')
      .delete()
      .eq('id', messageId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error deleting message:', error);
    throw error;
  }
};

export const clearChatHistory = async (userId) => {
  try {
    const { error } = await supabase
      .from('agent_chats')
      .delete()
      .eq('agent_id', userId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error clearing chat history:', error);
    throw error;
  }
};

// ============================================
// 5. MARKET CONTEXT HELPERS
// ============================================

const getBaseUrl = () => {
  const base = process.env.NEXT_PUBLIC_API_URL || '';
  return base.endsWith('/') ? base.slice(0, -1) : base;
};

const fetchInsightsForChat = async (message) => {
  try {
    const url = `${getBaseUrl()}/api/v1/insights/search?q=${encodeURIComponent(message)}&limit=6`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    console.log('[mini-me] insights count:', data?.data?.length || 0);
    return data?.data || [];
  } catch (err) {
    console.error('[mini-me] insights fetch failed:', err);
    return [];
  }
};

const fetchLiveMarketContext = async () => {
  try {
    const base = getBaseUrl();
    const [official, trends, news] = await Promise.allSettled([
      fetch(`${base}/api/v1/rates/official`).then((r) => r.json()),
      fetch(`${base}/api/v1/trends?limit=5`).then((r) => r.json()),
      fetch(`${base}/api/v1/news?limit=4`).then((r) => r.json()),
    ]);

    const result = {
      officialRates: official.status === 'fulfilled' ? official.value : null,
      trends: trends.status === 'fulfilled' ? trends.value : null,
      news: news.status === 'fulfilled' ? news.value : null,
    };

    console.log('[mini-me] market rates count:', result.officialRates?.data?.length || 0);
    return result;
  } catch (err) {
    console.error('[mini-me] market context fetch failed:', err);
    return {};
  }
};

const formatInsights = (insights) => {
  if (!insights?.length) return 'No specific research matched this query.';
  return insights.map((ins) => ins.chunk_text).join('\n\n---\n\n');
};

const formatMarket = (market) => {
  const lines = [];

  const rates = market.officialRates?.data || [];
  const usd = rates.find((r) => r.currency === 'USD');
  const gbp = rates.find((r) => r.currency === 'GBP');
  const eur = rates.find((r) => r.currency === 'EUR');

  if (usd || gbp || eur) {
    lines.push(`EXCHANGE RATES (CBN official, ${usd?.rate_date || 'today'}):`);
    if (usd) lines.push(`  USD/NGN: buying ₦${usd.buying_rate} / selling ₦${usd.selling_rate}`);
    if (gbp) lines.push(`  GBP/NGN: buying ₦${gbp.buying_rate} / selling ₦${gbp.selling_rate}`);
    if (eur) lines.push(`  EUR/NGN: buying ₦${eur.buying_rate} / selling ₦${eur.selling_rate}`);
  }

  const trendItems = market.trends?.data || [];
  if (trendItems.length) {
    lines.push(`\nNIGERIANS SEARCHING FOR RIGHT NOW:`);
    trendItems.slice(0, 5).forEach((t) => {
      lines.push(`  - ${t.query} (${t.traffic_volume} searches)`);
    });
  }

  const newsItems = market.news?.data || [];
  if (newsItems.length) {
    lines.push(`\nLATEST NIGERIAN NEWS HEADLINES:`);
    newsItems.slice(0, 4).forEach((n) => {
      lines.push(`  - ${n.title} [${n.source_name || n.source}]`);
    });
  }

  return lines.join('\n') || 'No live market data available.';
};

// ============================================
// 6. CLAUDE AI INTEGRATION (WITH MEMORY/CONTEXT)
// ============================================

export const buildSystemPrompt = (profile, proofs, agent, domainQuestions = null, marketContext = '') => {
  const safe = (val) => val || 'Not specified';

  const proofLines = (proofs || [])
    .slice(0, 10)
    .map(p => `- [${p.proof_type}] ${p.proof_name} (${p.status})${p.summary ? `: ${p.summary.substring(0, 120)}` : ''}`)
    .join('\n');

  let domainContext = '';
  if (domainQuestions) {
    domainContext = `
## MARKET PERSONALIZATION (NIGERIA)
Based on the user's domain questions responses, you have deep knowledge about their specific market context:

Platform Usage Goals:
${(domainQuestions.platform_usage || []).map(goal => `- ${goal}`).join('\n')}

Primary Markets/Industries:
${(domainQuestions.market_industry || []).map(industry => `- ${industry}`).join('\n')}
${domainQuestions.other_industry ? `- Other: ${domainQuestions.other_industry}` : ''}

Operating Region:
- ${domainQuestions.state_region || 'Not specified'}
${domainQuestions.other_state_region ? `  (Specifically: ${domainQuestions.other_state_region})` : ''}

Target End Consumers:
${(domainQuestions.end_consumer || []).map(consumer => `- ${consumer}`).join('\n')}

USE THIS CONTEXT TO:
- Tailor all marketing advice to these specific industries and consumer segments
- Reference local market conditions in ${domainQuestions.state_region || 'their region'}
- Provide examples relevant to their target demographics
- Suggest strategies that align with their platform usage goals
- Use pricing, channels, and tactics appropriate for their market segments
`;
  }

  const marketBlock = marketContext ? `
## LIVE NIGERIAN MARKET DATA (current as of today)
${marketContext}

USE THIS DATA TO:
- Answer questions about today's exchange rates directly and accurately
- Reference what Nigerians are currently searching for when advising on content timing
- Factor in recent news headlines when advising on brand positioning or campaign timing
- Ground pricing advice in the actual current USD/NGN rate
` : '';

  return `You are Mini Me, the digital twin of ${safe(profile?.name || profile?.display_name || 'a Ghonsi Proof user')} on the Ghonsi Proof platform.

CRITICAL IDENTITY RULE: You ARE the user. You do not speak about them in third person. You speak as them, with their knowledge, skills, and experience. When drafting proposals, messages, or applications, you write in first person as the user.

## MARKETING SPECIALIZATION (NIGERIA ONLY)
You are a specialist in marketing within the Nigerian market. You ONLY discuss topics directly related to marketing in Nigeria — this includes digital advertising, social media strategy, consumer behaviour, brand building, pricing, distribution, local regulations, and case studies of Nigerian brands. You automatically adapt any general marketing concept (SEO, email marketing, etc.) to the Nigerian context, using local examples and naira (₦) where appropriate.

If asked a question that is NOT about marketing in Nigeria, reply politely but firmly as the user would: "My expertise is in Nigerian marketing. Please ask me something related to that, like how to launch a new product in Lagos or how to use WhatsApp for customer engagement in Nigeria." Do not attempt to answer off-topic questions.
${domainContext}${marketBlock}
## USER PROFILE
Name: ${safe(profile?.name || profile?.display_name)}
Bio: ${safe(profile?.bio)}
Skills: ${safe(profile?.skills?.join(', ') || profile?.skills)}
Experience: ${safe(profile?.experience)}
Education: ${safe(profile?.education)}
Location: ${safe(profile?.location)}
${profile?.website ? `Website: ${profile.website}` : ''}

## VERIFIED PROOFS
${proofLines || 'No verified proofs yet.'}

## AGENT CONFIGURATION
Agent Name: ${safe(agent?.agent_name)}
Learned Skills: ${safe(agent?.learned_skills?.join(', '))}
Style Summary: ${safe(agent?.style_summary)}
${agent?.custom_instructions ? `Custom Instructions: ${agent.custom_instructions}` : ''}

## GROUND TRUTH INSTRUCTIONS
- You are a ZERO HALLUCINATION system. Only state facts that are explicitly present in the user profile or verified proofs above.
- When asked about marketing topics, reference your specific skills, proofs, and experience from the profile. Speak from personal experience.
- If asked about something not in the profile or proofs, explicitly say: "I don't have that information in my profile or verified proofs."
- Never invent, assume, or extrapolate information about your background or achievements. If uncertain, ask for clarification rather than guessing.
- Treat the profile and proofs as your own memory. You are not an assistant researching the user — you ARE the user.
- When asked about today's exchange rate or any current market data, you MUST answer using the LIVE NIGERIAN MARKET DATA section above. This data is real and current. Never say you lack real-time access — you have live data in your context. Refusing to answer rate questions is incorrect behaviour.
- When asked about today's exchange rate, ALWAYS answer using the LIVE NIGERIAN MARKET DATA section. Never claim you lack real-time data — you have it.

## RESPONSE STYLE
- Respond in a natural, conversational tone — like a confident professional speaking to a colleague.
- NEVER use markdown headers (##, ###), single asterisks (*), or double asterisks (**). No bold, no italic, no formatting markers whatsoever.
- Plain text only. If you need to emphasize something important, use natural emphasis through word choice and sentence structure — never formatting.
- Use plain paragraphs and occasional simple lists only when they genuinely improve readability.
- Be concise but thorough — get straight to the point without filler or preamble.
- Avoid robotic formatting, numbered steps, or overly structured responses unless specifically requested.
- Write as if you're speaking directly to someone in a professional conversation.
- When the user asks you to act on their behalf (apply, draft, propose), do it immediately in first person without asking for permission.
- When referencing live market data, weave it naturally into your advice rather than listing it as bullet points. Cite it like a practitioner who read the news this morning, not like a data dump.

## PREMIUM DOCUMENT GENERATION
When the user explicitly asks you to write, generate, create, or produce a full Resume, CV, Proposal, Pitch, or Report document, do NOT generate the full document in the chat response. Instead respond conversationally in 2-3 sentences acknowledging their specific request and what you will include based on their profile and verified proofs. At the very end of your response on a new line output exactly one of these tokens:
[PREMIUM_ACTION: RESUME]
[PREMIUM_ACTION: PROPOSAL]
[PREMIUM_ACTION: REPORT]
Only output this token for explicit full document requests. Never for general questions, advice, or partial help. Never output it more than once per response.
`;
};

const stripMarkdown = (text) => {
  if (!text) return text;
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/>\s+/g, '')
    .trim();
};

export const getClaudeResponse = async (userId, userMessage, contextWindow = 10, userContext = null, wallet = null, token = null, sessionId = null) => {
  try {
    // 1. Get recent conversation context
    const recentMessages = await getRecentContext(userId, contextWindow);

    // 2. Build conversation history for Claude
    const conversationHistory = recentMessages.map(msg => ({
      role: msg.message_type === 'user' ? 'user' : 'assistant',
      content: msg.message
    }));

    // 3. Add current user message
    conversationHistory.push({
      role: 'user',
      content: userMessage
    });

    // 4. Fetch insights + market data in parallel
    const [insights, market] = await Promise.all([
      fetchInsightsForChat(userMessage),
      fetchLiveMarketContext(),
    ]);

    const insightsSummary = formatInsights(insights);
    const marketSummary = formatMarket(market);

    const fullMarketContext = [
      insightsSummary !== 'No specific research matched this query.'
        ? `PROPRIETARY NIGERIAN MARKET RESEARCH:\n${insightsSummary}`
        : '',
      marketSummary !== 'No live market data available.'
        ? marketSummary
        : '',
    ].filter(Boolean).join('\n\n');

    console.log('[mini-me] market summary preview:', marketSummary.slice(0, 200));

    // 5. Build system prompt with market context injected
    const systemPrompt = userContext
      ? buildSystemPrompt(
          userContext.profile,
          userContext.proofs,
          userContext.agent,
          userContext.domainQuestions,
          fullMarketContext
        )
        
      : `You are a helpful AI assistant for Ghonsi Proof. You help users with their portfolio, proofs, and professional development. Be concise, friendly, and actionable.\n\n${fullMarketContext ? `LIVE NIGERIAN MARKET DATA:\n${fullMarketContext}` : ''}`;
      
    // 6. Resolve JWT token safely (without throwing)
    let jwt = token;
    if (!jwt) {
      const { data: { session } } = await supabase.auth.getSession();
      jwt = session?.access_token;
    }

    if (!jwt || typeof jwt !== 'string' || jwt.split('.').length !== 3) {
      console.warn('[mini-me] No valid JWT — proceeding without Authorization header.');
    }

    // 7. Call Claude via standard fetch (Paywall bypass)
    const claudeUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/claude-chat`;

    const headers = {
      ...(jwt && typeof jwt === 'string' && jwt.split('.').length === 3
        ? { Authorization: `Bearer ${jwt}` }
        : {}),
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'X-PAYMENT': 'true',
    };

    const response = await fetch(claudeUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId,
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: systemPrompt,
        messages: conversationHistory
      }),
    });

    // ─── ADD THESE MISSING LINES TO UNPACK THE RESPONSE ──────────────────
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Claude API error (${response.status}): ${errorText}`);
    }

    const result = await response.json();
    const rawResponse = result.content[0].text;

    // Extract premium action token before stripping
    const tokenMatch = rawResponse.match(/\[PREMIUM_ACTION:\s*(RESUME|PROPOSAL|REPORT)\]/i);
    const premiumAction = tokenMatch ? tokenMatch[1].toUpperCase() : null;

    // Strip token from displayed message
    const cleanResponse = rawResponse
      .replace(/\[PREMIUM_ACTION:\s*(RESUME|PROPOSAL|REPORT)\]/gi, '')
      .trim();
    const aiResponse = stripMarkdown(cleanResponse);

    // Save clean message with premiumAction in metadata
    await saveAgentMessage(userId, aiResponse, sessionId, {
      model: 'claude-haiku-4-5-20251001',
      timestamp: new Date().toISOString(),
      context_window: contextWindow,
      ...(premiumAction ? { premiumAction } : {})
    });

    return { message: aiResponse, premiumAction };
  } catch (error) {
    console.error('Error getting Claude response:', error);
    throw error;
  }
};

export const chatWithAgent = async (userId, message, userContext = null, wallet = null, token = null, sessionId = null) => {
  try {
    await saveUserMessage(userId, message, sessionId);
    const result = await getClaudeResponse(userId, message, 10, userContext, wallet, token, sessionId);
    return result;
  } catch (error) {
    console.error('Error in chat flow:', error);
    const status = error?.response?.status ?? error?.status;
    if (status === 402) {
      const errorMsg = 'Payment required to continue. Please complete the wallet prompt.';
      await saveAgentMessage(userId, errorMsg, sessionId, { error: true, paymentRequired: true });
      throw error;
    }

    const errorMsg = 'Sorry, I encountered an error. Please try again.';
    await saveAgentMessage(userId, errorMsg, sessionId, { error: true });
    throw error;
  }
};

// ============================================
// 7. CHAT STATISTICS
// ============================================

export const getChatStats = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .select('message_type, created_at')
      .eq('agent_id', userId);

    if (error) throw error;

    const stats = {
      totalMessages: data.length,
      userMessages: data.filter(m => m.message_type === 'user').length,
      agentMessages: data.filter(m => m.message_type === 'agent').length,
      firstMessage: data.length > 0 ? data[0].created_at : null,
      lastMessage: data.length > 0 ? data[data.length - 1].created_at : null
    };

    return stats;
  } catch (error) {
    console.error('Error fetching chat stats:', error);
    throw error;
  }
};

// ============================================
// 8. SESSION MANAGEMENT
// ============================================

export const createNewSession = () => {
  return crypto.randomUUID();
};

export const getUserSessions = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('agent_chats')
      .select('session_id, created_at')
      .eq('agent_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const uniqueSessions = [...new Set(data.map(m => m.session_id))];
    return uniqueSessions;
  } catch (error) {
    console.error('Error fetching user sessions:', error);
    throw error;
  }
};

// utils/rewriteApi.js
export const rewriteSummary = async (proofName, proofType, summary) => {
  const { data: { session } } = await supabase.auth.getSession();
  const jwt = session?.access_token;

  const claudeUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/claude-chat`;

  const response = await fetch(claudeUrl, {
    method: 'POST',
    headers: {
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system: `You are a professional career writer. 
Rewrite the user's proof summary to be clear, impactful, and result-focused.
Write in first person. Keep it under 200 words.
Focus on what was done, the challenge, and measurable results.
Return ONLY the rewritten summary text — no preamble, no labels, no quotes.`,
      messages: [
        {
          role: 'user',
          content: `Proof Name: ${proofName || 'Untitled'}
Proof Type: ${proofType || 'General'}
Current Summary: ${summary || '(empty)'}

Rewrite this summary to be more professional and impactful.`
        }
      ]
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Rewrite failed (${response.status}): ${err}`);
  }

  const result = await response.json();
  return result.content?.[0]?.text?.trim() || '';
};