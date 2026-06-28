import { supabase } from '@/lib/supabaseClient';

const CANVAS_EDGE_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/claude-chat`;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const buildCanvasPrompt = (actionType, profile, proofs, domainQuestions, chatHistory, marketContext = '') => {
  const name = profile?.display_name || profile?.name || 'the user';
  const location = profile?.location || 'Nigeria';
  const bio = profile?.bio || '';
  const skills = Array.isArray(profile?.skills) ? profile.skills.join(', ') : (profile?.skills || '');

  const proofHighlights = (proofs || [])
    .filter(p => p.status === 'verified' || p.status === 'portfolio_only')
    .slice(0, 8)
    .map(p => `- ${p.proof_name} (${p.proof_type}): ${p.summary || 'Verified work'}`)
    .join('\n');

  const recentChat = (chatHistory || [])
    .slice(-6)
    .map(m => `${m.message_type === 'user' ? 'User' : 'Mini Me'}: ${m.message}`)
    .join('\n');

  const domainCtx = domainQuestions ? `
Specializes in: ${(domainQuestions.market_industry || []).join(', ')}
Target consumers: ${(domainQuestions.end_consumer || []).join(', ')}
Operating region: ${domainQuestions.state_region || location}
` : '';

  const marketCtx = marketContext ? `
LIVE NIGERIAN MARKET DATA:
${marketContext}
` : '';

  const typeInstructions = {
    PROPOSAL: {
      title: 'Marketing Proposal',
      sections: `
Structure the proposal with these exact sections, each clearly labeled:
1. EXECUTIVE SUMMARY (2-3 sentences capturing the core value proposition using specific proof metrics)
2. ABOUT ME (3-4 sentences written in first person, anchored to 2-3 verified proofs with real numbers)
3. THE CHALLENGE I'M SOLVING (what specific problem this proposal addresses for the client)
4. MY PROPOSED APPROACH (specific strategy tailored to Nigerian market conditions)
5. RELEVANT EXPERIENCE (pull 3 strongest verified proofs with measurable outcomes)
6. DELIVERABLES (specific, tangible list of what the client receives)
7. INVESTMENT (professional framing of pricing)
8. TIMELINE (realistic milestones)
9. WHY ME (one powerful closing paragraph referencing proof metrics)
10. NEXT STEPS (clear call to action)`,
      tone: 'confident Nigerian marketing professional pitching to a sophisticated client',
    },
    RESUME: {
      title: 'Professional Resume',
      sections: `
Structure the resume with these exact sections:
1. FULL NAME AND TITLE (professional title based on their actual skills and proofs)
2. CONTACT & LINKS (location, any website from profile)
3. PROFESSIONAL SUMMARY (4-5 sentences — this is the hook, make it exceptional, reference 2 real proof metrics)
4. CORE COMPETENCIES (skills grid, 8-12 specific marketing skills extracted from proofs and profile)
5. PROFESSIONAL EXPERIENCE (derived from verified proofs — treat each proof as a work achievement, include metrics)
6. KEY ACHIEVEMENTS (3-5 standout accomplishments with real numbers from proofs)
7. EDUCATION & CERTIFICATIONS
8. TOOLS & PLATFORMS (specific marketing tools mentioned in proofs or profile)`,
      tone: 'accomplished Nigerian marketing professional, CV written for top-tier Nigerian companies and international brands',
    },
    REPORT: {
      title: 'Marketing Report',
      sections: `
Structure the report with these exact sections:
1. REPORT TITLE AND DATE
2. EXECUTIVE SUMMARY (key findings in 3 bullet points)
3. BACKGROUND & OBJECTIVES (context from the recent conversation)
4. METHODOLOGY (approach taken)
5. KEY FINDINGS (data-driven insights referencing Nigerian market data where relevant)
6. ANALYSIS (deeper interpretation, reference live market rates and trends)
7. RECOMMENDATIONS (specific, actionable, Nigeria-market-appropriate)
8. CONCLUSION
9. NEXT STEPS`,
      tone: 'senior marketing strategist presenting to Nigerian business executives',
    },
  };

  const instruction = typeInstructions[actionType] || typeInstructions.PROPOSAL;

  return `You are generating a premium ${instruction.title} for ${name}, a marketing professional based in ${location}.

CRITICAL: This is a PAID PREMIUM document. It must be exceptional quality — better than anything a generic AI would produce. Every claim must be anchored to real verified work below. No filler, no generic statements, no placeholder text.

## ABOUT THIS PERSON
${bio}
Skills: ${skills}
${domainCtx}

## VERIFIED PROOF OF WORK (use these as evidence anchors — these are real, verified achievements)
${proofHighlights || 'No verified proofs yet — write based on profile information only.'}

## RECENT CONVERSATION CONTEXT (understand what they specifically need)
${recentChat}
${marketCtx}

## DOCUMENT STRUCTURE
${instruction.sections}

## QUALITY REQUIREMENTS
- Write in first person as ${name}
- Every achievement section MUST reference at least one specific proof with context
- Use Nigerian market context naturally — naira (₦), local platforms (WhatsApp, Instagram, Twitter), local brands
- Tone: ${instruction.tone}
- Length: comprehensive but not padded — every sentence must earn its place
- CRITICAL FORMATTING RULE: Do NOT use any markdown whatsoever. No #, ##, ###. No *, **, _. No backticks. No > blockquotes. Zero markdown characters of any kind.
- Section labels must be written in PLAIN ALL CAPS followed by a colon and nothing else. Example: PROFESSIONAL SUMMARY: not ## Professional Summary
- The output will be parsed line by line. Any markdown character will break the rendering. Write as if you are typing in a plain text editor with no formatting support.
- This document will be rendered in a premium canvas — write it to impress

Generate the complete ${instruction.title} now:`;
};

export const generateCanvasDocument = async (actionType, profile, proofs, domainQuestions, chatHistory, sessionToken, marketContext = '') => {
  const prompt = buildCanvasPrompt(actionType, profile, proofs, domainQuestions, chatHistory, marketContext);
  const headers = {
    'Content-Type': 'application/json',
    apikey: ANON_KEY,
    ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
  };
  const response = await fetch(CANVAS_EDGE_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Canvas generation failed (${response.status}): ${errorText}`);
  }
  const data = await response.json();
  return data.content?.[0]?.text || '';
};
