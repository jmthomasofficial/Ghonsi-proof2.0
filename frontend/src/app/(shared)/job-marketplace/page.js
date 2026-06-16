'use client';
import React, { useRef, useState, useEffect } from 'react';
import { Briefcase, TrendingUp, Users, Building2 } from 'lucide-react';
import JobBoard from '@/components/professionals/JobBoard';
import { supabase } from '@/lib/supabaseClient';

const JobMarketplace = () => {
  const jobBoardRef = useRef(null);
  const [stats, setStats] = useState([
    { icon: Briefcase, label: 'Active Jobs', value: '0', color: 'text-blue-400' },
    { icon: Users, label: 'Job Seekers', value: '0', color: 'text-green-400' },
    { icon: Building2, label: 'Companies', value: '0', color: 'text-purple-400' },
    { icon: TrendingUp, label: 'Hired This Week', value: '0', color: 'text-[#C19A4A]' }
  ]);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      // Get active jobs count
      const { count: activeJobsCount } = await supabase
        .from('jobs')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active');

      // Get job seekers (professionals) count
      const { count: jobSeekersCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('user_type', 'professional');

      // Get companies count
      const { count: companiesCount } = await supabase
        .from('hirer_profiles')
        .select('*', { count: 'exact', head: true });

      // Get hired this week count
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const { count: hiredThisWeekCount } = await supabase
        .from('job_applications')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'hired')
        .gte('updated_at', oneWeekAgo.toISOString());

      // Format numbers
      const formatNumber = (num) => {
        if (num >= 1000) {
          return (num / 1000).toFixed(1).replace('.0', '') + 'k';
        }
        return num.toString();
      };

      setStats([
        { icon: Briefcase, label: 'Active Jobs', value: formatNumber(activeJobsCount || 0), color: 'text-blue-400' },
        { icon: Users, label: 'Job Seekers', value: formatNumber(jobSeekersCount || 0), color: 'text-green-400' },
        { icon: Building2, label: 'Companies', value: formatNumber(companiesCount || 0), color: 'text-purple-400' },
        { icon: TrendingUp, label: 'Hired This Week', value: formatNumber(hiredThisWeekCount || 0), color: 'text-[#C19A4A]' }
      ]);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handlePostJobClick = () => {
    if (jobBoardRef.current) {
      jobBoardRef.current.openPostModal();
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F1B] text-white">
      
      <main className="max-w-7xl mx-auto px-4 sm:px-5 pt-24 sm:pt-32 pb-12 sm:pb-20">
        {/* Hero Section */}
        <div className="text-center mb-8 sm:mb-12">
          <div className="inline-flex items-center gap-2 bg-[#C19A4A]/10 border border-[#C19A4A]/30 rounded-full px-3 sm:px-4 py-1.5 sm:py-2 mb-3 sm:mb-4">
            <Briefcase className="text-[#C19A4A]" size={16} />
            <span className="text-[#C19A4A] text-xs sm:text-sm font-medium">Job Marketplace</span>
          </div>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-3 sm:mb-4 px-4 font-[Inter]">
            Find Your Next Marketing Opportunity
          </h1>
          <p className="text-gray-400 text-base sm:text-lg max-w-2xl mx-auto px-4">
            Connect with verified companies and marketers. Post jobs, discover talent, and build teams that can 10x your marketing efforts.
          </p>
        </div>

        {/* Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-8 sm:mb-12">
          {stats.map((stat, idx) => (
            <div key={idx} className="bg-[#151925] rounded-lg sm:rounded-xl p-3 sm:p-5 border border-[#C19A4A]/20 hover:border-[#C19A4A]/40 transition-all">
              <stat.icon className={`${stat.color} mb-2 sm:mb-3`} size={24} />
              <p className="text-xl sm:text-3xl font-bold mb-0.5 sm:mb-1">{stat.value}</p>
              <p className="text-gray-400 text-xs sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Job Board Component */}
        <JobBoard ref={jobBoardRef} />

        {/* Bottom CTA */}
        <div className="mt-12 sm:mt-16 text-center bg-[#151925] rounded-xl sm:rounded-2xl p-6 sm:p-8 border border-[#C19A4A]/20">
          <h2 className="text-xl sm:text-2xl font-bold mb-2 sm:mb-3">Ready to Build the Future?</h2>
          <p className="text-gray-400 text-sm sm:text-base mb-4 sm:mb-6 max-w-xl mx-auto px-2">
            Join thousands of Web3 professionals finding their dream jobs and building the decentralized future.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4 justify-center">
            <button 
              onClick={handlePostJobClick}
              className="w-full sm:w-auto bg-[#C19A4A] text-[#0B0F1B] px-6 py-3 rounded-xl font-bold hover:bg-[#d4af37] transition-colors"
            >
              Post a Job
            </button>
            <button className="w-full sm:w-auto bg-transparent border border-[#C19A4A] text-[#C19A4A] px-6 py-3 rounded-xl font-bold hover:bg-[#C19A4A]/10 transition-colors">
              Browse All Jobs
            </button>
          </div>
        </div>
      </main>

    </div>
  );
};

export default JobMarketplace;
