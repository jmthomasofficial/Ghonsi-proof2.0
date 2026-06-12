'use client';
import React from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, ArrowRight } from 'lucide-react';

export default function MiniThemActivation() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#0B0F1B] text-white [background-image:radial-gradient(ellipse_80%_40%_at_50%_0%,#C19A4A1A_0%,transparent_100%),radial-gradient(ellipse_60%_30%_at_90%_100%,#C19A4A12_0%,transparent_100%)]">
      <main className="flex-grow max-w-3xl mx-auto px-6 py-8">
        <div className="mt-[75px] flex flex-col items-center text-center">
          <div className="w-24 h-24 bg-[#C19A4A]/10 rounded-full flex items-center justify-center mb-8 ring-1 ring-[#C19A4A]/30 shadow-[0_0_30px_-10px_rgba(193,154,74,0.3)]">
            <Sparkles className="w-12 h-12 text-[#C19A4A]" />
          </div>

          <h1 className="text-3xl font-semibold text-white mb-4">Mini-Me activation complete</h1>
          <p className="text-white/60 text-base mb-10 max-w-xl leading-relaxed">
            Your AI co-pilot is now ready. Next, open chat to receive your first AI response.
          </p>

          <button
            onClick={() => router.push('/professionals/mini-them-chat')}
            className="bg-[#C19A4A] hover:bg-[#A8863D] text-black text-sm font-bold px-8 py-3.5 rounded-lg shadow-lg shadow-[#C19A4A]/20 transition-all transform hover:scale-105 active:scale-95 w-full max-w-xs flex items-center justify-center gap-2"
          >
            Continue to Mini-Me Chat <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </main>
    </div>
  );
}
