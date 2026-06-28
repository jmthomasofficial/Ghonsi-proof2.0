'use client';
import React, { useState, useEffect, useRef } from 'react';
import { X, Copy, Download, CheckCircle, FileText, Sparkles } from 'lucide-react';
import { generateCanvasDocument } from '@/utils/canvasApi';

const PremiumCanvas = ({ isOpen, onClose, onSuccess, actionType, profile, proofs, domainQuestions, chatHistory, sessionToken, marketContext = '' }) => {
  const [generating, setGenerating] = useState(false);
  const [content, setContent] = useState('');
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const contentRef = useRef(null);
  const hasGenerated = useRef(false);

  const typeLabels = { RESUME: 'Resume', PROPOSAL: 'Proposal', REPORT: 'Report' };
  const label = typeLabels[actionType] || 'Document';

  useEffect(() => {
    if (!isOpen || hasGenerated.current) return;
    hasGenerated.current = true;
    generate();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      hasGenerated.current = false;
      setContent('');
      setError(null);
      setCopied(false);
    }
  }, [isOpen]);

  const generate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const text = await generateCanvasDocument(actionType, profile, proofs, domainQuestions, chatHistory, sessionToken, marketContext);
      setContent(text);
      onSuccess?.();
    } catch (err) {
      console.error('[canvas] Generation failed:', err);
      setError(err.message || 'Generation failed. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.createElement('textarea');
      el.value = content;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghonsi-${label.toLowerCase()}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

const renderContent = (text) => {
  if (!text) return null;
  const lines = text.split('\n');
  let firstTitleDone = false;

  return lines.map((raw, i) => {
    // Strip markdown characters Claude may output despite instructions
    const trimmed = raw
      .replace(/^#{1,6}\s+/, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .trim();

    if (!trimmed) return <div key={i} className="h-3" />;

    // Section headers — ALL CAPS followed by colon
    if (/^[A-Z][A-Z\s&\/\-]{2,}:/.test(trimmed)) {
      return (
        <div key={i} className="mt-7 mb-3 flex items-center gap-3">
          <span className="w-1 h-4 bg-gradient-to-b from-[#C19A4A] to-[#d9b563] rounded-full shrink-0" />
          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#C19A4A]">
            {trimmed.replace(/:$/, '')}
          </span>
          <div className="flex-1 h-px bg-gradient-to-r from-[#C19A4A]/30 to-transparent" />
        </div>
      );
    }

    // First short line = document title
    if (!firstTitleDone && trimmed.length < 70 && !trimmed.endsWith(':') && i < 8) {
      firstTitleDone = true;
      return (
        <h1 key={i} className="text-3xl font-black text-white tracking-tight mb-1 leading-tight">
          {trimmed}
        </h1>
      );
    }

    // Subtitle line right after title
    if (firstTitleDone && i < 12 && trimmed.length < 100 && !trimmed.endsWith(':') && !trimmed.startsWith('-')) {
      return (
        <p key={i} className="text-sm text-[#C19A4A] font-medium mb-4">{trimmed}</p>
      );
    }

    // Bullet points
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      return (
        <div key={i} className="flex gap-3 my-1.5 ml-1">
          <span className="text-[#C19A4A] text-xs mt-1.5 shrink-0">▸</span>
          <p className="text-[#D8D8D8] text-sm leading-[1.75]">{trimmed.slice(2)}</p>
        </div>
      );
    }

    // Numbered list
    if (/^\d+\.\s/.test(trimmed)) {
      const num = trimmed.match(/^(\d+)\./)?.[1];
      return (
        <div key={i} className="flex gap-3 my-1.5 ml-1">
          <span className="text-[#C19A4A] text-xs font-bold mt-0.5 shrink-0 w-4">{num}.</span>
          <p className="text-[#D8D8D8] text-sm leading-[1.75]">{trimmed.replace(/^\d+\.\s/, '')}</p>
        </div>
      );
    }

    // Regular paragraph
    return (
      <p key={i} className="text-[#CECECE] text-sm leading-[1.8] my-1.5">{trimmed}</p>
    );
  });
};

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-[200] flex pointer-events-none">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm pointer-events-auto lg:hidden" onClick={onClose} />
        <div className="pointer-events-auto absolute inset-0 lg:inset-auto lg:right-0 lg:top-0 lg:bottom-0 lg:w-[48%] xl:w-[45%] flex flex-col bg-[#0A0D18] border-l border-[#C19A4A]/20 shadow-[-20px_0_60px_rgba(0,0,0,0.5)] transition-transform duration-300">
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative p-[1.5px] rounded-lg bg-gradient-to-br from-[#C19A4A] to-[#d9b563]">
                <div className="bg-[#0d1020] rounded-[5px] w-7 h-7 flex items-center justify-center">
                  <FileText size={13} className="text-[#C19A4A]" />
                </div>
              </div>
              <div>
                <h2 className="text-white font-bold text-sm">Premium {label}</h2>
                <p className="text-gray-500 text-xs">Generated by Mini Me · Ghonsi Proof</p>
              </div>
            </div>
              <div className="flex items-center gap-1.5">
              {content && (
                <>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C19A4A]/10 border border-[#C19A4A]/20 text-[#C19A4A] text-[11px] font-semibold hover:bg-[#C19A4A]/20 transition-colors"
                  >
                    {copied
                      ? <><CheckCircle size={11} className="text-green-400" /> Copied</>
                      : <><Copy size={11} /> Copy</>}
                  </button>
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 text-[11px] font-semibold hover:bg-white/10 transition-colors"
                  >
                    <Download size={11} /> Download
                  </button>
                </>
              )}
              <button
                onClick={onClose}
                className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-colors ml-1"
              >
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto" ref={contentRef}>
            {generating && (
              <div className="flex flex-col items-center justify-center h-full gap-4 px-8 text-center">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#C19A4A]/20 to-[#d9b563]/20 border border-[#C19A4A]/30 flex items-center justify-center">
                    <Sparkles size={28} className="text-[#C19A4A] animate-pulse" />
                  </div>
                  <div className="absolute -inset-2 rounded-full border border-[#C19A4A]/20 animate-ping" />
                </div>
                <div>
                  <p className="text-white font-semibold text-base">Crafting your {label}</p>
                  <p className="text-gray-400 text-sm mt-1">Pulling from your verified proofs...</p>
                </div>
                <div className="flex gap-1.5 mt-2">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#C19A4A] animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            )}
            {error && (
              <div className="flex flex-col items-center justify-center h-full gap-4 px-8 text-center">
                <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
                  <X className="text-red-400" size={20} />
                </div>
                <div>
                  <p className="text-white font-semibold">Generation failed</p>
                  <p className="text-gray-400 text-sm mt-1">{error}</p>
                </div>
                <p className="text-gray-500 text-xs">No credits were deducted.</p>
              </div>
            )}
            {content && !generating && (
            <div className="px-6 py-6">
                <div className="relative p-[1.5px] rounded-2xl bg-gradient-to-br from-[#C19A4A] via-[#d9b563] to-blue-500">
                  <div className="bg-[#111625] rounded-[14px] p-7 min-h-[600px]">
                    {/* Watermark header */}
                    <div className="flex items-center justify-between mb-7 pb-4 border-b border-[#C19A4A]/15">
                      <div className="flex items-center gap-2">
                        <span className="w-1 h-4 bg-gradient-to-b from-[#C19A4A] to-[#d9b563] rounded-full" />
                        <span className="text-[9px] text-gray-600 uppercase tracking-[0.2em] font-semibold">
                          Ghonsi Proof · Generated by Mini Me
                        </span>
                      </div>
                      <span className="text-[9px] text-gray-600 uppercase tracking-wider">
                        {new Date().toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="space-y-0.5">
                      {renderContent(content)}
                    </div>

                    {/* Footer */}
                    <div className="mt-10 pt-5 border-t border-[#C19A4A]/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-1 h-3 bg-gradient-to-b from-[#C19A4A] to-[#d9b563] rounded-full" />
                        <span className="text-[9px] text-gray-600 uppercase tracking-widest">Ghonsi Proof Platform</span>
                      </div>
                      <span className="text-[9px] text-gray-600 uppercase tracking-wider">Mini Me · AI Generated</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default PremiumCanvas;
