'use client';
import React, { useState, useEffect } from 'react';
import { X, ChevronRight } from 'lucide-react';

const OnboardingTour = ({ steps, onComplete, storageKey = 'tour_completed' }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [targetElement, setTargetElement] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    const tourCompleted = localStorage.getItem(storageKey);
    if (!tourCompleted) {
      setTimeout(() => setIsVisible(true), 500);
    }
  }, [storageKey]);

  useEffect(() => {
    if (isVisible && steps[currentStep]) {
      const element = document.querySelector(steps[currentStep].selector);
      if (element) {
        setTargetElement(element);
        updateTooltipPosition(element);
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentStep, isVisible, steps]);

  const updateTooltipPosition = (element) => {
    const rect = element.getBoundingClientRect();
    const tooltipWidth = 320;
    const padding = 16;
    
    let top = rect.bottom + padding;
    let left = rect.left + (rect.width / 2) - (tooltipWidth / 2);

    if (left + tooltipWidth > window.innerWidth - padding) {
      left = window.innerWidth - tooltipWidth - padding;
    }
    if (left < padding) {
      left = padding;
    }

    if (top + 200 > window.innerHeight) {
      top = rect.top - 200 - padding;
    }

    setTooltipPosition({ top, left });
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleSkip = () => {
    handleComplete();
  };

  const handleComplete = () => {
    localStorage.setItem(storageKey, 'true');
    setIsVisible(false);
    if (onComplete) onComplete();
  };

  if (!isVisible || !steps[currentStep]) return null;

  const step = steps[currentStep];

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/60 z-[9998]" onClick={handleSkip} />

      {/* Highlight spotlight */}
      {targetElement && (
        <div
          className="fixed z-[9999] pointer-events-none"
          style={{
            top: `${targetElement.getBoundingClientRect().top - 8}px`,
            left: `${targetElement.getBoundingClientRect().left - 8}px`,
            width: `${targetElement.getBoundingClientRect().width + 16}px`,
            height: `${targetElement.getBoundingClientRect().height + 16}px`,
            boxShadow: '0 0 0 4px rgba(193, 154, 74, 0.5), 0 0 0 9999px rgba(0, 0, 0, 0.6)',
            borderRadius: '12px',
            transition: 'all 0.3s ease'
          }}
        />
      )}

      {/* Tooltip */}
      <div
        className="fixed z-[10000] bg-[#0B0F1B] border-2 border-[#C19A4A] rounded-xl shadow-2xl animate-[fadeIn_0.3s_ease-in-out]"
        style={{
          top: `${tooltipPosition.top}px`,
          left: `${tooltipPosition.left}px`,
          width: '320px',
          maxWidth: 'calc(100vw - 32px)'
        }}
      >
        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[#C19A4A] font-bold text-sm">
                {currentStep + 1}/{steps.length}
              </span>
              <h3 className="text-white font-bold text-base">{step.title}</h3>
            </div>
            <button
              onClick={handleSkip}
              className="text-white/60 hover:text-white transition-colors p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <p className="text-white/80 text-sm leading-relaxed mb-5">
            {step.content}
          </p>

          {/* Actions */}
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={handleSkip}
              className="text-white/60 hover:text-white text-sm font-medium transition-colors"
            >
              Skip Tour
            </button>
            <button
              onClick={handleNext}
              className="bg-[#C19A4A] hover:bg-[#d4af37] text-[#0B0F1B] px-5 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-2"
            >
              {currentStep < steps.length - 1 ? 'Next' : 'Got it!'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Arrow pointer */}
        <div
          className="absolute w-4 h-4 bg-[#0B0F1B] border-t-2 border-l-2 border-[#C19A4A] transform rotate-45"
          style={{
            top: '-10px',
            left: '50%',
            marginLeft: '-8px'
          }}
        />
      </div>
    </>
  );
};

export default OnboardingTour;
