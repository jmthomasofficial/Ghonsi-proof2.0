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
  const [authTitle, setAuthTitle] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active Jobs');
  const [sourceFilter, setSourceFilter] = useState('All Jobs');
  const [locationFilter, setLocationFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  useEffect(() => { load(); }, []);

  useImperativeHandle(ref, () => ({
    openPostModal: () => setShowPost(true)
  }));

  // Lock background scroll while the Post Job modal is open (prevents the
  // page behind from scrolling/peeking through on mobile browsers), same
  // pattern used by ApplicantModal.
  useEffect(() => {
    if (!showPost) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showPost]);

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

  const handlePostJobClick = async () => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        setAuthTitle('Hirer Account Required');
        setAuthMessage('Create an account as a hirer to post jobs');
        setShowAuthMessage(true);
        return;
      }
      const { data: profileData } = await supabase
        .from('profiles')
        .select('user_type')
        .eq('user_id', user.id)
        .maybeSingle();
      if (profileData?.user_type === 'professional') {
        setAuthTitle('Hirer Account Required');
        setAuthMessage('Create an account as a hirer to post jobs');
        setShowAuthMessage(true);
        return;
      }
      setShowPost(true);
    } catch (error) {
      console.error('Error checking user:', error);
      setShowPost(true);
    }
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
        setAuthTitle('Job Closed');
        setAuthMessage('This job is closed and is no longer accepting applications');
        setShowAuthMessage(true);
        return;
      }

      const user = await getCurrentUser();
      
      if (!user) {
        setAuthTitle('Professional Account Required');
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
        setAuthTitle('Professional Account Required');
        setAuthMessage('Create an account as a professional to apply for jobs');
        setShowAuthMessage(true);
        return;
      }

      // User is a professional, proceed with apply
      setSelectedJob(job);
    } catch (error) {
      console.error('Error checking user:', error);
      setAuthTitle('Professional Account Required');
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
            onClick={handlePostJobClick}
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

      {/* Post Job Modal — mobile bottom-sheet, desktop centered dialog.
          Sticky header + scrollable body so the form never gets clipped
          on small screens (same pattern as ApplicantModal). */}
      {showPost && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowPost(false)}
        >
          <div
            className="bg-[#0B0F1B] w-full sm:max-w-2xl h-[calc(100dvh-90px)] sm:h-auto sm:max-h-[85vh] rounded-t-2xl sm:rounded-2xl border-t sm:border border-[#C19A4A]/30 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky header */}
            <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-b border-white/10 flex-shrink-0">
              <h3 className="text-lg sm:text-xl font-bold">Post a Job</h3>
              <button
                onClick={() => setShowPost(false)}
                className="text-gray-400 hover:text-white flex-shrink-0 text-sm sm:text-base"
              >
                Close
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <JobForm onCreate={handleCreate} />
            </div>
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
        <div className="fixed inset-0 bg-black/80 z-[110] flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-[#0B0F1B] border-t sm:border border-[#C19A4A]/30 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-3xl h-[calc(100dvh-90px)] sm:h-auto sm:max-h-[85vh] flex flex-col">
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
              {/* Badges row */}
              <div className="flex flex-wrap gap-2 sm:gap-3">
                {viewJobDetails.type && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-white">{viewJobDetails.type}</span>
                )}
                {viewJobDetails.experience_level && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-white">{viewJobDetails.experience_level}</span>
                )}
                {viewJobDetails.remote && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-white">Remote</span>
                )}
                {viewJobDetails.domain && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-white">{viewJobDetails.domain}</span>
                )}
                {viewJobDetails.industry && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-white">{viewJobDetails.industry}</span>
                )}
                {(viewJobDetails.budget_min || viewJobDetails.budget_max) && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-[#C19A4A]">
                    {viewJobDetails.budget_min || '0'} – {viewJobDetails.budget_max || '0'}
                  </span>
                )}
                {viewJobDetails.salary && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-[#C19A4A]">{viewJobDetails.salary}</span>
                )}
                {viewJobDetails.openings > 1 && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-gray-400">{viewJobDetails.openings} openings</span>
                )}
                {viewJobDetails.company_size && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-gray-400">{viewJobDetails.company_size} employees</span>
                )}
                {viewJobDetails.deadline && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-gray-400">
                    Deadline: {new Date(viewJobDetails.deadline).toLocaleDateString()}
                  </span>
                )}
                {(viewJobDetails.created_at || viewJobDetails.posted_at) && (
                  <span className="px-3 py-1.5 bg-[#151925] border border-[#C19A4A]/20 rounded-lg text-xs font-medium text-gray-400">
                    Posted: {new Date(viewJobDetails.created_at || viewJobDetails.posted_at).toLocaleDateString()}
                  </span>
                )}
              </div>

              {/* Description */}
              {viewJobDetails.description && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">Description</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.description}</p>
                  </div>
                </div>
              )}

              {/* About the Role */}
              {viewJobDetails.about_role && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">About the Role</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.about_role}</p>
                  </div>
                </div>
              )}

              {/* Requirements */}
              {viewJobDetails.requirements && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">Requirements</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.requirements}</p>
                  </div>
                </div>
              )}

              {/* Benefits */}
              {viewJobDetails.benefits && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">Benefits / Perks</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.benefits}</p>
                  </div>
                </div>
              )}

              {/* Ideal Candidate */}
              {viewJobDetails.ideal_candidate && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">Ideal Candidate</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.ideal_candidate}</p>
                  </div>
                </div>
              )}

              {/* Success Metrics */}
              {viewJobDetails.success_metrics && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">What Success Looks Like</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.success_metrics}</p>
                  </div>
                </div>
              )}

              {/* Company Culture */}
              {viewJobDetails.company_culture && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">Why Join Us</h3>
                  <div className="bg-[#151925] rounded-xl p-3 sm:p-4 border border-white/10">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{viewJobDetails.company_culture}</p>
                  </div>
                </div>
              )}

              {/* Skills / Tags */}
              {viewJobDetails.tags && viewJobDetails.tags.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-white mb-2">Skills</h3>
                  <div className="flex flex-wrap gap-2">
                    {viewJobDetails.tags.map((tag, idx) => (
                      <span key={idx} className="px-2.5 py-1 bg-[#C19A4A]/10 border border-[#C19A4A]/30 rounded-lg text-xs text-[#C19A4A]">{tag}</span>
                    ))}
                  </div>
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
            <h3 className="text-xl font-bold text-white mb-3">{authTitle}</h3>
            <p className="text-gray-400 mb-6">{authMessage}</p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setShowAuthMessage(false);
                  window.location.href = '/login';
                }}
                className="w-full bg-[#C19A4A] hover:bg-[#d4af37] text-[#0B0F1B] px-6 py-3 rounded-lg font-bold transition-colors"
              >
                {authTitle.startsWith('Hirer') ? 'Create Hirer Account' : 'Create Professional Account'}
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
