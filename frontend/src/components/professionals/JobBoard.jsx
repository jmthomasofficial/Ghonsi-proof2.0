'use client';
import React, { useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import JobForm from './JobForm';
import JobCard from './JobCard';
import ApplicantModal from './ApplicantModal';
import { fetchJobs, createJob, getApplicants } from '@/utils/jobService';
import { getCurrentUser } from '@/utils/supabaseAuth';
import { supabase } from '@/lib/supabaseClient';

const JobBoard = forwardRef((props, ref) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPost, setShowPost] = useState(false);
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [selectedJob, setSelectedJob] = useState(null);
  const [viewApplicantsFor, setViewApplicantsFor] = useState(null);
  const [viewJobDetails, setViewJobDetails] = useState(null);
  const [showAuthMessage, setShowAuthMessage] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active Jobs');
  const [sourceFilter, setSourceFilter] = useState('All Jobs');
  const [locationFilter, setLocationFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  useEffect(() => { load(); }, []);

  useImperativeHandle(ref, () => ({
    openPostModal: () => setShowPost(true)
  }));

  const load = async () => {
    setLoading(true);
    try {
      // Fetch external jobs
      const { data: externalJobs, error: externalError } = await supabase
        .from('external_jobs')
        .select('*')
        .order('created_at', { ascending: false });

      // Fetch ghonsi jobs
      const { data: ghonsiJobs, error: ghonsiError } = await supabase
        .from('ghonsi_jobs')
        .select('*')
        .order('posted_at', { ascending: false });

      if (externalError) console.error('Error fetching external jobs:', externalError);
      if (ghonsiError) console.error('Error fetching ghonsi jobs:', ghonsiError);

      // Combine both job sources and mark their origin
      const allJobs = [
        ...(externalJobs || []).map(job => ({ ...job, is_ghonsi_job: false, created_at: job.created_at })),
        ...(ghonsiJobs || []).map(job => ({ ...job, is_ghonsi_job: true, created_at: job.posted_at || job.created_at }))
      ];

      // Sort by date
      allJobs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      setJobs(allJobs);
    } catch (error) {
      console.error('Error loading jobs:', error);
      setJobs([]);
    }
    setLoading(false);
  };

  const handleCreate = async (job) => {
    const created = await createJob(job);
    setJobs(prev => [created, ...prev]);
    setShowPost(false);
  };

  const handleApplyClick = async (job) => {
    try {
      // Check if job is closed
      if (job.status === 'closed') {
        setAuthMessage('This job is closed and is no longer accepting applications');
        setShowAuthMessage(true);
        return;
      }

      const user = await getCurrentUser();
      
      if (!user) {
        setAuthMessage('Create an account as a professional to apply for jobs');
        setShowAuthMessage(true);
        return;
      }

      // Check if user is a hirer
      const { data: profileData } = await supabase
        .from('profiles')
        .select('user_type')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileData?.user_type === 'hirer') {
        setAuthMessage('Create an account as a professional to apply for jobs');
        setShowAuthMessage(true);
        return;
      }

      // User is a professional, proceed with apply
      setSelectedJob(job);
    } catch (error) {
      console.error('Error checking user:', error);
      setAuthMessage('Create an account as a professional to apply for jobs');
      setShowAuthMessage(true);
    }
  };

  const openManage = (job) => setViewApplicantsFor(job);

  const filtered = jobs.filter(j => {
    const matchesQuery = !query || [j.title, j.company, j.description, j.tags?.join(' ')].join(' ').toLowerCase().includes(query.toLowerCase());
    
    // Status filter: Active Jobs (active or published) or Closed Jobs (closed)
    let matchesStatus = true;
    if (statusFilter === 'Active Jobs') {
      matchesStatus = j.status === 'active' || j.status === 'published';
    } else if (statusFilter === 'Closed Jobs') {
      matchesStatus = j.status === 'closed';
    }
    
    // Source filter: All Jobs, Ghonsi Jobs, or External Jobs
    const matchesSource = sourceFilter === 'All Jobs' || 
                          (sourceFilter === 'Ghonsi Jobs' && j.is_ghonsi_job) || 
                          (sourceFilter === 'External Jobs' && !j.is_ghonsi_job);
    
    const matchesLocation = locationFilter === 'All' || j.location === locationFilter;
    const matchesType = typeFilter === 'All' || j.type === typeFilter;
    
    return matchesQuery && matchesStatus && matchesSource && matchesLocation && matchesType;
  });

  return (
    <section className="bg-transparent">
      {/* Primary Status Filter */}
      <div className="flex items-center gap-3 mb-4">
        {['Active Jobs', 'Closed Jobs'].map(status => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`px-5 py-2.5 rounded-full font-semibold text-sm transition-all ${
              statusFilter === status
                ? 'bg-[#C19A4A] text-[#0B0F1B]'
                : 'bg-[#151925] text-gray-400 hover:text-white border border-[#2A2E3D]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Source Filter */}
      <div className="flex items-center gap-3 mb-4">
        {['All Jobs', 'Ghonsi Jobs', 'External Jobs'].map(source => (
          <button
            key={source}
            onClick={() => setSourceFilter(source)}
            className={`px-4 py-2 rounded-full font-medium text-sm transition-all ${
              sourceFilter === source
                ? 'bg-[#C19A4A]/20 text-[#C19A4A] border border-[#C19A4A]'
                : 'bg-[#151925] text-gray-400 hover:text-white border border-[#2A2E3D]'
            }`}
          >
            {source}
          </button>
        ))}
      </div>

      {/* Location & Type Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-sm font-medium">Location:</span>
          {['All', 'Remote', 'On-site', 'Hybrid'].map(loc => (
            <button
              key={loc}
              onClick={() => setLocationFilter(loc)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                locationFilter === loc
                  ? 'bg-[#C19A4A]/20 text-[#C19A4A] border border-[#C19A4A]'
                  : 'bg-[#151925] text-gray-400 hover:text-white border border-[#2A2E3D]'
              }`}
            >
              {loc}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-sm font-medium">Type:</span>
          {['All', 'Full-time', 'Part-time', 'Contract'].map(type => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                typeFilter === type
                  ? 'bg-[#C19A4A]/20 text-[#C19A4A] border border-[#C19A4A]'
                  : 'bg-[#151925] text-gray-400 hover:text-white border border-[#2A2E3D]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between mb-6 gap-4">
        <div className="flex-1 relative">
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search jobs, companies, skills..."
            className="w-full bg-[#151925] border border-[#2A2E3D] rounded-xl py-3 px-4 text-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowPost(true)}
            className="bg-[#C19A4A] text-[#0B0F1B] px-4 py-2 rounded-lg font-bold hover:bg-[#d4af37]"
          >
            Post Job
          </button>
        </div>
      </div>

      <div>
        {loading && <div className="text-gray-400 py-12 text-center">Loading jobs...</div>}
        {!loading && filtered.length === 0 && (
          <div className="text-gray-400 py-12 text-center">No jobs found. Try posting one!</div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          {filtered.map(job => (
            <JobCard
              key={job.id}
              job={job}
              onApply={() => handleApplyClick(job)}
              onManage={() => openManage(job)}
              onClick={() => setViewJobDetails(job)}
            />
          ))}
        </div>
      </div>

      {showPost && (
        <div className="fixed inset-0 bg-black/60 z-40 flex items-center justify-center p-4">
          <div className="bg-[#0B0F1B] rounded-2xl w-full max-w-2xl p-6 border border-[#C19A4A]/30">
            <button onClick={() => setShowPost(false)} className="text-gray-400 mb-4">Close</button>
            <JobForm onCreate={handleCreate} />
          </div>
        </div>
      )}

      {selectedJob && (
        <ApplicantModal job={selectedJob} onClose={() => { setSelectedJob(null); load(); }} />
      )}

      {viewApplicantsFor && (
        <ApplicantModal job={viewApplicantsFor} manageMode onClose={() => { setViewApplicantsFor(null); load(); }} />
      )}

      {/* Job Details Modal */}
      {viewJobDetails && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0B0F1B] border border-[#C19A4A]/30 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col">
            {/* Header - Fixed */}
            <div className="flex-shrink-0 bg-[#0B0F1B] border-b border-white/10 p-4 sm:p-6 rounded-t-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 flex-shrink-0 rounded-xl bg-[#151925] flex items-center justify-center text-[#C19A4A] font-bold text-xl sm:text-2xl border border-[#C19A4A]/20">
                    {(viewJobDetails.company || 'C').charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2 mb-2">
                      <h2 className="text-lg sm:text-2xl font-bold text-white break-words">{viewJobDetails.title}</h2>
                      {viewJobDetails.status === 'closed' && (
                        <span className="flex-shrink-0 px-2 sm:px-3 py-1 bg-red-500/10 border border-red-500/30 rounded text-xs font-medium text-red-400">
                          CLOSED
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base text-gray-400">
                      <span className="font-medium truncate">{viewJobDetails.company}</span>
                      <span className="hidden sm:inline">•</span>
                      <span className="truncate">{viewJobDetails.location || 'Remote'}</span>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setViewJobDetails(null)}
                  className="flex-shrink-0 text-gray-400 hover:text-white transition-colors p-1"
                >
                  <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-6">
              {/* Job Type, Remote, Salary */}
              <div className="flex flex-wrap gap-2 sm:gap-3">
                <span className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs sm:text-sm font-medium text-white">
                  {viewJobDetails.type || 'Full-time'}
                </span>
                {viewJobDetails.remote && (
                  <span className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs sm:text-sm font-medium text-white">
                    Remote
                  </span>
                )}
                {viewJobDetails.salary && (
                  <span className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs sm:text-sm font-medium text-[#C19A4A]">
                    {viewJobDetails.salary}
                  </span>
                )}
                {(viewJobDetails.created_at || viewJobDetails.posted_at) && (
                  <span className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs sm:text-sm font-medium text-gray-400">
                    Posted: {new Date(viewJobDetails.created_at || viewJobDetails.posted_at).toLocaleDateString()}
                  </span>
                )}
              </div>

              {/* Description */}
              {viewJobDetails.description && (
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2 sm:mb-3">Description</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm sm:text-base text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.description}</p>
                  </div>
                </div>
              )}

              {/* Requirements */}
              {viewJobDetails.requirements && (
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2 sm:mb-3">Requirements</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm sm:text-base text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.requirements}</p>
                  </div>
                </div>
              )}

              {/* Tags */}
              {viewJobDetails.tags && viewJobDetails.tags.length > 0 && (
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2 sm:mb-3">Skills</h3>
                  <div className="flex flex-wrap gap-2">
                    {viewJobDetails.tags.map((tag, idx) => (
                      <span key={idx} className="px-2.5 sm:px-3 py-1 sm:py-1.5 bg-[#C19A4A]/10 border border-[#C19A4A]/30 rounded-lg text-xs sm:text-sm text-[#C19A4A]">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Budget & Deadline (for Ghonsi jobs) */}
              {(viewJobDetails.budget_min || viewJobDetails.budget_max || viewJobDetails.deadline) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  {(viewJobDetails.budget_min || viewJobDetails.budget_max) && (
                    <div>
                      <h3 className="text-xs sm:text-sm font-semibold text-gray-400 mb-2">Budget</h3>
                      <div className="bg-[#151925] rounded-lg p-3 border border-white/10">
                        <p className="text-sm sm:text-base text-white font-medium">
                          ${viewJobDetails.budget_min || '0'} - ${viewJobDetails.budget_max || '0'}
                        </p>
                      </div>
                    </div>
                  )}
                  {viewJobDetails.deadline && (
                    <div>
                      <h3 className="text-xs sm:text-sm font-semibold text-gray-400 mb-2">Deadline</h3>
                      <div className="bg-[#151925] rounded-lg p-3 border border-white/10">
                        <p className="text-sm sm:text-base text-white font-medium">
                          {new Date(viewJobDetails.deadline).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Domain (for Ghonsi jobs) */}
              {viewJobDetails.domain && (
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2 sm:mb-3">Domain</h3>
                  <span className="inline-block px-3 sm:px-4 py-1.5 sm:py-2 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs sm:text-sm text-white">
                    {viewJobDetails.domain}
                  </span>
                </div>
              )}
            </div>

            {/* Footer - Fixed */}
            <div className="flex-shrink-0 bg-[#0B0F1B] border-t border-white/10 p-4 sm:p-6 rounded-b-2xl">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    setViewJobDetails(null);
                    handleApplyClick(viewJobDetails);
                  }}
                  disabled={viewJobDetails.status === 'closed'}
                  className={`flex-1 px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg text-sm sm:text-base font-bold transition-all ${
                    viewJobDetails.status === 'closed'
                      ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                      : 'bg-[#C19A4A] hover:bg-[#d4af37] text-[#0B0F1B]'
                  }`}
                >
                  {viewJobDetails.status === 'closed' ? 'Job Closed' : 'Apply Now'}
                </button>
                <button
                  onClick={() => setViewJobDetails(null)}
                  className="flex-1 sm:flex-initial px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg text-sm sm:text-base font-medium bg-transparent border border-white/20 hover:border-[#C19A4A]/50 text-white transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auth Message Modal */}
      {showAuthMessage && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0B0F1B] border border-[#C19A4A]/30 rounded-2xl max-w-md w-full p-8 text-center">
            <div className="w-16 h-16 bg-[#C19A4A]/10 border border-[#C19A4A]/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-[#C19A4A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Professional Account Required</h3>
            <p className="text-gray-400 mb-6">{authMessage}</p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setShowAuthMessage(false);
                  window.location.href = '/login';
                }}
                className="w-full bg-[#C19A4A] hover:bg-[#d4af37] text-[#0B0F1B] px-6 py-3 rounded-lg font-bold transition-colors"
              >
                Create Professional Account
              </button>
              <button
                onClick={() => setShowAuthMessage(false)}
                className="w-full bg-transparent border border-white/20 hover:border-[#C19A4A]/50 text-white px-6 py-3 rounded-lg font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
});

export default JobBoard;
