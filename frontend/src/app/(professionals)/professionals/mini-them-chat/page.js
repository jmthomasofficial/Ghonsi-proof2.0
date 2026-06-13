'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Upload, User, Loader2 } from 'lucide-react';

export default function MiniMeChat() {
  const router = useRouter();
  const [firstAiResponseReceived, setFirstAiResponseReceived] = useState(false);
  const [loading, setLoading] = useState(true);

  // Placeholder behavior:
  // Simulate “after first AI response is received” => reveal two required buttons.
  useEffect(() => {
    const t = setTimeout(() => {
      setFirstAiResponseReceived(true);
      setLoading(false);
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0F1B] text-white [background-image:radial-gradient(ellipse_80%_40%_at_50%_0%,#C19A4A1A_0%,transparent_100%),radial-gradient(ellipse_60%_30%_at_90%_100%,#C19A4A12_0%,transparent_100%)]">
      <main className="flex-grow max-w-3xl mx-auto px-6 py-8">
        <div className="mt-[75px] flex flex-col items-center text-center">
          <div className="relative w-20 h-20 rounded-full bg-[#C19A4A]/10 flex items-center justify-center ring-1 ring-[#C19A4A]/30 mb-6">
            <Bot className="w-10 h-10 text-[#C19A4A]" />
          </div>

          <h1 className="text-3xl font-semibold mb-3">Mini-Me Chat</h1>
          <p className="text-white/60 text-base mb-8 max-w-xl leading-relaxed">
            I am your personal AI co-pilot. I've analyzed your market and am ready to assist you. What would you like to build first?
          </p>

          {loading ? (
            <div className="flex items-center gap-3 text-white/70 bg-white/5 px-6 py-4 rounded-xl border border-white/10">
              <Loader2 className="animate-spin text-[#C19A4A]" />
              Waiting for first AI response...
            </div>
          ) : (
            <>
              {firstAiResponseReceived && (
                <div className="w-full max-w-lg space-y-4 animate-[fadeIn_0.5s_ease-in-out]">
                  <div className="bg-[#0B0F1B]/50 border border-white/10 rounded-xl p-6 mb-8 text-left relative">
                    <p className="text-white/80 text-sm leading-relaxed">
                      "Hello! I am ready to help you optimize your marketing portfolio. To get the most out of my capabilities, please complete your profile or upload your first piece of proof so I can start learning your specific style."
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 mt-4">
                    <button
                      onClick={() => router.push('/professionals/create-profile')}
                      className="flex-1 py-3 rounded-xl border border-[#C19A4A] text-[#C19A4A] font-semibold hover:bg-[#C19A4A]/10 transition-colors flex items-center justify-center gap-2"
                    >
                      <User className="w-4 h-4" />
                      Complete Profile
                    </button>
                    <button
                      onClick={() => router.push('/professionals/upload')}
                      className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#C19A4A] to-[#d9b563] text-[#0B0F1B] font-bold hover:shadow-[0_0_20px_rgba(193,154,74,0.4)] transition-colors flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4" />
                      Upload Proof
                    </button>
                  </div>

                  <div className="text-white/50 text-xs pt-4">
                    After either action, you will be taken to your dashboard to manage your full portfolio.
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}