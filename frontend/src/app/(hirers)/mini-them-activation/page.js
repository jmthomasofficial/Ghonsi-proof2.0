'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, ArrowRight, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';

export default function MiniMeActivationHirers() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [aiSummary, setAiSummary] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const generateSummary = async () => {
      try {
        // 1. Get Session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session) throw new Error('No active session found.');

        // 2. Fetch Profile and Domain Questions
        const [profileRes, domainRes] = await Promise.all([
          supabase.from('profiles').select('company_name, display_name').eq('user_id', session.user.id).single(),
          supabase.from('domain_questions_hirers').select('*').eq('user_id', session.user.id).single()
        ]);

        const profile = profileRes.data || {};
        const domainQuestions = domainRes.data || {};

        // 3. Call Claude Edge Function
        const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/claude-chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}` // CRITICAL: Pass JWT
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-6",
            max_tokens: 500,
            system: "You are an AI assistant helping hirers on Ghonsi Proof, a platform for verified work portfolios. Generate a warm, encouraging 3-sentence summary for a new hirer based on their company and hiring needs. Be specific and professional.",
            messages: [{
              role: "user",
              content: `Generate a personalized welcome summary for ${profile.display_name || 'this user'} from ${profile.company_name || 'their company'}. Their hiring requirements: ${JSON.stringify(domainQuestions)}. Keep it to 3 sentences, warm and specific.`
            }]
          })
        });

        if (!response.ok) throw new Error('Failed to generate AI summary.');

        const data = await response.json();
        const summaryText = data.content || data.reply || data.choices?.[0]?.message?.content || "Your company profile is set up. We've configured your search experience to match you with top-tier marketing talent that fits your exact needs. Let's find your next great hire.";
        
        setAiSummary(summaryText);
      } catch (err) {
        console.error('Activation Error:', err);
        setError('We encountered an issue generating your summary, but your profile is saved!');
        setAiSummary("Your company profile is set up. We've configured your search experience to match you with top-tier marketing talent that fits your exact needs. Let's find your next great hire.");
      } finally {
        setLoading(false);
      }
    };

    generateSummary();
  }, []);

  const handleActivate = async () => {
    // Route to search page for hirers
    router.push('/hirers/search');
  };

  return (
    <div className="min-h-screen bg-[#0B0F1B] text-white [background-image:radial-gradient(ellipse_80%_40%_at_50%_0%,#C19A4A1A_0%,transparent_100%),radial-gradient(ellipse_60%_30%_at_90%_100%,#C19A4A12_0%,transparent_100%)] flex items-center justify-center p-6">
      
      {loading ? (
        <div className="flex flex-col items-center justify-center text-center animate-[fadeIn_0.5s_ease-in-out]">
          <div className="w-20 h-20 bg-[#C19A4A]/10 rounded-full flex items-center justify-center mb-6 ring-1 ring-[#C19A4A]/30">
            <Loader2 className="w-10 h-10 text-[#C19A4A] animate-spin" />
          </div>
          <h2 className="text-2xl font-semibold text-white mb-2">Generating your AI summary...</h2>
          <p className="text-white/50 text-sm">Analyzing your hiring requirements...</p>
        </div>
      ) : (
        <div className="max-w-xl w-full bg-[#151925]/80 backdrop-blur-xl border border-[#C19A4A]/50 rounded-2xl p-8 md:p-10 shadow-[0_0_40px_-10px_rgba(193,154,74,0.2)] text-center animate-[scaleIn_0.5s_cubic-bezier(0.175,0.885,0.32,1.275)_forwards]">
          <div className="w-20 h-20 bg-gradient-to-br from-[#C19A4A] to-[#d9b563] rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#C19A4A]/20">
            <Sparkles className="w-10 h-10 text-[#0B0F1B]" />
          </div>
          
          <h2 className="text-3xl font-bold text-white mb-6 font-[Inter]">
            Your Mini Me is Ready ✨
          </h2>
          
          <div className="bg-[#0B0F1B]/50 border border-white/10 rounded-xl p-6 mb-8 relative">
            <p className="text-white/80 text-base leading-relaxed italic">
              "{aiSummary}"
            </p>
          </div>

          <button
            onClick={handleActivate}
            className="bg-[#C19A4A] hover:bg-[#A8863D] text-[#0B0F1B] text-base font-bold px-8 py-4 rounded-xl shadow-lg shadow-[#C19A4A]/20 transition-all transform hover:scale-105 active:scale-95 w-full flex items-center justify-center gap-2"
          >
            Activate & Explore Talent <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      )}

    </div>
  );
}