'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Upload, User, CheckCircle2, Loader2 } from 'lucide-react';

export default function MiniThemChatPlaceholder() {
  const router = useRouter();
  const [firstAiResponseReceived, setFirstAiResponseReceived] = useState(false);
  const [loading, setLoading] = useState(true);

  // Placeholder behavior:
  // Simulate “after first AI response is received” => reveal two required buttons.
  useEffect(() => {
    const t = setTimeout(() => {
      setFirstAiResponseReceived(true);
      setLoading(false);
    }, 1200);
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
            This is the placeholder step for the routing chain. After the first AI response,
            you’ll see the required actions below.
          </p>

          {loading ? (
            <div className="flex items-center gap-3 text-white/70">
              <Loader2 className="animate-spin" />
              Waiting for first AI response...
            </div>
          ) : (
            <>
              {firstAiResponseReceived && (
                <div className="w-full space-y-3">
                  <button
                    onClick={() => router.push('/professionals/create-profile')}
                    className="w-full bg-[#C19A4A] hover:bg-[#A8863D] text-black text-sm font-bold px-8 py-3.5 rounded-lg shadow-lg shadow-[#C19A4A]/20 transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
                  >
                    <User className="w-4 h-4" />
                    Complete Profile
                  </button>

                  <button
                    onClick={() => router.push('/professionals/upload')}
                    className="w-full bg-white/5 border border-white/20 hover:border-[#C19A4A]/50 text-white text-sm font-bold px-8 py-3.5 rounded-lg transition-all transform hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Proof
                  </button>

                  <div className="text-white/50 text-xs pt-2">
                    After either action, return to the dashboard to continue the flow.
                    (Those pages should already navigate to <span className="text-[#C19A4A]">/professionals/dashboard</span>.)
                  </div>
                </div>
              )}

              <div className="mt-8 text-white/40 text-xs">
                If you already have chat implemented, replace this placeholder with the real chat UI—keep the two button redirect targets unchanged.
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
