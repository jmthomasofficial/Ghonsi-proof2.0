'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { getCurrentUser } from '@/utils/supabaseAuth';
import { saveDomainQuestionsProfessionals } from '@/utils/domainQuestionsApi';
import { supabase } from '@/lib/supabaseClient';

function DomainQuestionsProfessionals() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    platformUsage: [],
    marketIndustry: [],
    otherIndustry: '',
    stateRegion: '',
    otherStateRegion: '',
    endConsumer: []
  });

  const totalSteps = 6;

  // Step 3 options (formerly Step 1)
  const platformUsageOptions = [
    'Using AI to help me work faster and deliver better',
    'Learning and improving my marketing skills',
    'Building and sharing my professional portfolio',
    'Getting discovered by hirers and clients'
  ];

  // Step 4 options (formerly Step 2)
  const marketIndustryOptions = [
    'FMCG / Consumer goods',
    'Fashion and retail',
    'Tech and startups (includes Web3)',
    'Finance and fintech',
    'Entertainment and media',
    'Real estate',
    'Healthcare',
    'Education',
    'Food and beverage',
    'NGO / Non-profit',
    'Other (please specify)'
  ];

  // Step 5 options (formerly Step 3)
  const stateRegionOptions = [
    'Lagos',
    'Abuja',
    'Port Harcourt',
    'Kano',
    'Ibadan',
    'Enugu',
    'Akwa-Ibom',
    'Other Nigerian states',
    'Outside Nigeria (please specify)'
  ];

  // Step 6 options (formerly Step 4)
  const endConsumerOptions = [
    'Age 16 to 24',
    'Age 25 to 34',
    'Age 35 to 44',
    'Age 45 and above',
    'Low income earners',
    'Middle income earners',
    'High income earners',
    'Urban consumers',
    'Rural consumers',
    'Business owners and decision makers'
  ];

  const toggleSelection = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(item => item !== value)
        : [...prev[field], value]
    }));
  };

  const handleNext = async () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
        // Save to Supabase
        setIsSubmitting(true);
        setSubmitError('');
        
        try {
          const user = await getCurrentUser();
          if (!user) {
            throw new Error('You must be logged in to save your responses');
          }

          // 1. Save basic profile data to profiles table
          const { error: profileError } = await supabase
            .from('profiles')
            .update({
              display_name: formData.name,
              location: formData.location
            })
            .eq('user_id', user.id);

          if (profileError) console.error('Profile update error:', profileError);

          // 2. Save domain questions
          await saveDomainQuestionsProfessionals(user.id, {
            platformUsage: formData.platformUsage,
            marketIndustry: formData.marketIndustry,
            otherIndustry: formData.otherIndustry,
            stateRegion: formData.stateRegion,
            otherStateRegion: formData.otherStateRegion,
            endConsumer: formData.endConsumer
          });
        
          window.dispatchEvent(new Event('auth-state-changed'));
        
          // 3. Navigate to new activation page
          router.push('/professionals/mini-them-activation');
        } catch (error) {
          console.error('Error saving domain questions:', error);
          setSubmitError(error.message || 'Failed to save your responses. Please try again.');
        } finally {
          setIsSubmitting(false);
        }
    }
  };

  const canProceed = () => {
    if (currentStep === 1) return formData.name.trim().length > 0;
    if (currentStep === 2) return formData.location.trim().length > 0;
    if (currentStep === 3) return formData.platformUsage.length > 0;
    if (currentStep === 4) return formData.marketIndustry.length > 0;
    if (currentStep === 5) return formData.stateRegion !== '';
    if (currentStep === 6) return formData.endConsumer.length > 0;
    return false;
  };

  return (
    <div className="min-h-screen bg-[#0B0F1B] [background-image:radial-gradient(ellipse_80%_40%_at_50%_0%,#C19A4A1A_0%,transparent_100%),radial-gradient(ellipse_60%_30%_at_90%_100%,#C19A4A12_0%,transparent_100%)] text-white font-sans selection:bg-[#C19A4A] selection:text-black">
      <main className="flex-grow max-w-3xl mx-auto px-6 py-8">
        <div className="mb-10 mt-[75px]">
          <h1 className="text-3xl font-semibold font-[Inter] mb-3 text-white tracking-tight">
            Help us personalize your experience
          </h1>
          <p className="text-white/60 text-sm font-light leading-relaxed">
            Answer a few questions so we can configure your AI co-pilot for your market
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#C19A4A]">
              Step {currentStep} of {totalSteps}
            </span>
            <span className="text-xs text-white/40">
              {Math.round((currentStep / totalSteps) * 100)}% Complete
            </span>
          </div>
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#C19A4A] to-[#d9b563] transition-all duration-500 ease-out"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        <form onSubmit={(e) => e.preventDefault()}>
          {/* Step 1: Name */}
          {currentStep === 1 && (
            <div className="animate-[fadeIn_0.4s_ease-in-out]">
              <h2 className="text-xl font-medium text-white mb-6">
                What's your name?
              </h2>
              <input
                type="text"
                placeholder="Your full name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full bg-transparent border border-white/20 rounded-lg py-4 px-5 text-base text-white placeholder-white/40 focus:border-[#C19A4A] focus:ring-1 focus:ring-[#C19A4A] outline-none transition-all"
                autoFocus
              />
            </div>
          )}

          {/* Step 2: Location */}
          {currentStep === 2 && (
            <div className="animate-[fadeIn_0.4s_ease-in-out]">
              <h2 className="text-xl font-medium text-white mb-6">
                Where are you based?
              </h2>
              <input
                type="text"
                placeholder="City, Country e.g. Lagos, Nigeria"
                value={formData.location}
                onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                className="w-full bg-transparent border border-white/20 rounded-lg py-4 px-5 text-base text-white placeholder-white/40 focus:border-[#C19A4A] focus:ring-1 focus:ring-[#C19A4A] outline-none transition-all"
                autoFocus
              />
            </div>
          )}

          {/* Step 3 (Platform Usage) */}
          {currentStep === 3 && (
            <div className="animate-[fadeIn_0.4s_ease-in-out]">
              <h2 className="text-xl font-medium text-white mb-3">
                What will you be using this platform for?
              </h2>
              <p className="text-sm text-white/50 mb-6">Select all that apply</p>
              
              <div className="space-y-3">
                {platformUsageOptions.map(option => {
                  const isSelected = formData.platformUsage.includes(option);
                  return (
                    <div
                      key={option}
                      onClick={() => toggleSelection('platformUsage', option)}
                      className={`px-5 py-4 rounded-lg border-2 cursor-pointer transition-all text-sm font-medium ${
                        isSelected
                          ? 'bg-[#C19A4A]/20 border-[#C19A4A] text-white'
                          : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          isSelected ? 'bg-[#C19A4A] border-[#C19A4A]' : 'border-white/30'
                        }`}>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-white" />}
                        </div>
                        <span>{option}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 4 (Market/Industry) */}
          {currentStep === 4 && (
            <div className="animate-[fadeIn_0.4s_ease-in-out]">
              <h2 className="text-xl font-medium text-white mb-3">
                What market or industry do you primarily work in?
              </h2>
              <p className="text-sm text-white/50 mb-6">Select all that apply</p>
              
              <div className="space-y-3">
                {marketIndustryOptions.map(option => {
                  const isSelected = formData.marketIndustry.includes(option);
                  const isOther = option === 'Other (please specify)';
                  
                  return (
                    <div key={option}>
                      <div
                        onClick={() => !isOther && toggleSelection('marketIndustry', option)}
                        className={`px-5 py-4 rounded-lg border-2 cursor-pointer transition-all text-sm font-medium ${
                          isSelected
                            ? 'bg-[#C19A4A]/20 border-[#C19A4A] text-white'
                            : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
                        } ${isOther ? 'cursor-default' : ''}`}
                      >
                        <div className="flex items-center gap-3">
                          {!isOther && (
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                              isSelected ? 'bg-[#C19A4A] border-[#C19A4A]' : 'border-white/30'
                            }`}>
                              {isSelected && <CheckCircle2 className="w-4 h-4 text-white" />}
                            </div>
                          )}
                          <span>{option}</span>
                        </div>
                      </div>
                      
                      {isOther && (
                        <input
                          type="text"
                          placeholder="Please specify other industry..."
                          value={formData.otherIndustry}
                          onChange={(e) => {
                            const value = e.target.value;
                            setFormData(prev => ({ ...prev, otherIndustry: value }));
                            if (value.trim() && !formData.marketIndustry.includes('Other (please specify)')) {
                              setFormData(prev => ({ ...prev, marketIndustry: [...prev.marketIndustry, 'Other (please specify)'] }));
                            } else if (!value.trim() && formData.marketIndustry.includes('Other (please specify)')) {
                              setFormData(prev => ({ ...prev, marketIndustry: prev.marketIndustry.filter(t => t !== 'Other (please specify)') }));
                            }
                          }}
                          className="w-full mt-3 bg-transparent border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder-white/40 focus:border-[#C19A4A] focus:ring-1 focus:ring-[#C19A4A] outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 5 (State/Region) */}
          {currentStep === 5 && (
            <div className="animate-[fadeIn_0.4s_ease-in-out]">
              <h2 className="text-xl font-medium text-white mb-3">
                What state or region do you operate in most?
              </h2>
              <p className="text-sm text-white/50 mb-6">Select one</p>
              
              <div className="space-y-3">
                {stateRegionOptions.map(option => {
                  const isSelected = formData.stateRegion === option;
                  const needsInput = option === 'Outside Nigeria (please specify)';
                  
                  return (
                    <div key={option}>
                      <div
                        onClick={() => setFormData(prev => ({ ...prev, stateRegion: option }))}
                        className={`px-5 py-4 rounded-lg border-2 cursor-pointer transition-all text-sm font-medium ${
                          isSelected
                            ? 'bg-[#C19A4A]/20 border-[#C19A4A] text-white'
                            : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                            isSelected ? 'border-[#C19A4A]' : 'border-white/30'
                          }`}>
                            {isSelected && <div className="w-3 h-3 rounded-full bg-[#C19A4A]" />}
                          </div>
                          <span>{option}</span>
                        </div>
                      </div>
                      
                      {needsInput && isSelected && (
                        <input
                          type="text"
                          placeholder="Please specify location..."
                          value={formData.otherStateRegion}
                          onChange={(e) => {
                            setFormData(prev => ({ ...prev, otherStateRegion: e.target.value }));
                          }}
                          className="w-full mt-3 bg-transparent border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder-white/40 focus:border-[#C19A4A] focus:ring-1 focus:ring-[#C19A4A] outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 6 (End Consumer) */}
          {currentStep === 6 && (
            <div className="animate-[fadeIn_0.4s_ease-in-out]">
              <h2 className="text-xl font-medium text-white mb-3">
                Who is the typical end consumer in your market?
              </h2>
              <p className="text-sm text-white/50 mb-6">Select all that apply</p>
              
              <div className="space-y-3">
                {endConsumerOptions.map(option => {
                  const isSelected = formData.endConsumer.includes(option);
                  return (
                    <div
                      key={option}
                      onClick={() => toggleSelection('endConsumer', option)}
                      className={`px-5 py-4 rounded-lg border-2 cursor-pointer transition-all text-sm font-medium ${
                        isSelected
                          ? 'bg-[#C19A4A]/20 border-[#C19A4A] text-white'
                          : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          isSelected ? 'bg-[#C19A4A] border-[#C19A4A]' : 'border-white/30'
                        }`}>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-white" />}
                        </div>
                        <span>{option}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {submitError && (
            <div className="mb-6 p-4 rounded-lg bg-red-500/20 border border-red-500/30 text-red-400 text-sm">
              {submitError}
            </div>
          )}

          {/* Navigation Button */}
          <div className="flex justify-end mt-12 pt-6 border-t border-white/10">
            <button 
              type="button" 
              onClick={handleNext}
              disabled={!canProceed() || isSubmitting}
              className="bg-[#C19A4A] hover:bg-[#A8863D] text-black text-sm font-semibold px-8 py-3 rounded-lg flex items-center gap-2 transition-all transform hover:scale-105 active:scale-95 shadow-lg shadow-[#C19A4A]/20 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Saving...
                </>
              ) : currentStep === totalSteps ? (
                <>Complete <ArrowRight className="w-4 h-4" /></>
              ) : (
                <>Next <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default DomainQuestionsProfessionals;