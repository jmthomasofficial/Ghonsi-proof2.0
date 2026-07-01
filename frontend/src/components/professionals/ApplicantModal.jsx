'use client';
import React, { useEffect, useState, useRef } from 'react';
import { applyToJob, getApplicants, updateApplicantStatus, aiMatch } from '../../utils/jobService';
import { getCurrentUser } from '../../utils/supabaseAuth';
import { getProfile } from '../../utils/profileApi';
import { supabase } from '../../lib/supabaseClient';

const ApplicantModal = ({ job, manageMode = false, onClose }) => {
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [resume, setResume] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeUploading, setResumeUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [coverLetterFile, setCoverLetterFile] = useState(null);
  const [coverLetterUploading, setCoverLetterUploading] = useState(false);
  const coverLetterInputRef = useRef(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [proposal, setProposal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [applicants, setApplicants] = useState([]);
  const [aiResults, setAiResults] = useState(null);

  useEffect(() => {
    if (manageMode) loadApplicants();
    else loadUserInfo();
  }, [manageMode]);

  // Lock background scroll while the modal is open (prevents the page
  // behind from scrolling/peeking through on mobile browsers).
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const loadUserInfo = async () => {
    try {
      const user = await getCurrentUser();
      if (user) {
        setUserEmail(user.email || '');
        const profile = await getProfile(user.id);
        setUserName(profile?.display_name || user.email?.split('@')[0] || 'User');
      }
    } catch (error) {
      console.error('Error loading user info:', error);
    }
  };

  const loadApplicants = async () => {
    const list = await getApplicants(job.id, job.is_ghonsi_job);
    setApplicants(Array.isArray(list) ? list : []);
  };

  const uploadFile = async (file, setter, urlSetter, uploadingSetter) => {
    const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowed.includes(file.type)) {
      alert('Only PDF, DOC, or DOCX files are allowed.');
      return false;
    }
    setter(file);
    uploadingSetter(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const path = `resumes/${user?.id || 'anon'}-${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('proof-files').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from('proof-files').getPublicUrl(path);
      urlSetter(urlData.publicUrl);
      return true;
    } catch (err) {
      console.error('File upload error:', err);
      alert('Failed to upload file. Please try again.');
      setter(null);
      return false;
    } finally {
      uploadingSetter(false);
    }
  };

  const handleResumeFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowed.includes(file.type)) {
      alert('Only PDF, DOC, or DOCX files are allowed.');
      e.target.value = '';
      return;
    }
    await uploadFile(file, setResumeFile, setResume, setResumeUploading);
  };

  const handleCoverLetterFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadFile(file, setCoverLetterFile, setCoverLetter, setCoverLetterUploading);
  };

  const handleApply = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await applyToJob(job.id, { resume, coverLetter, proposal }, job.is_ghonsi_job);
      console.log('✅ Job application successful!', {
        jobId: job.id,
        jobTitle: job.title,
        isGhonsiJob: job.is_ghonsi_job,
        applicantName: userName,
        applicantEmail: userEmail,
        applicationData: result,
        timestamp: new Date().toISOString()
      });
      setSubmitting(false);
      onClose();
    } catch (err) {
      console.error('❌ Job application failed:', err);
      setSubmitting(false);
      alert('Failed to apply');
    }
  };

  const handleStatus = async (applicantId, status) => {
    try {
      await updateApplicantStatus(job.id, applicantId, status);
      await loadApplicants();
    } catch (err) { console.error(err); }
  };

  const handleAi = async () => {
    const res = await aiMatch(job.id);
    setAiResults(res);
  };

  const handleApplyWithPortfolio = async () => {
    setSubmitting(true);
    try {
      const userPortfolio = localStorage.getItem('userPortfolio') || '';
      const result = await applyToJob(job.id, { profile: userPortfolio, coverLetter: 'Applied with portfolio' }, job.is_ghonsi_job);
      console.log('✅ Job application with portfolio successful!', {
        jobId: job.id,
        jobTitle: job.title,
        isGhonsiJob: job.is_ghonsi_job,
        applicantName: userName,
        applicantEmail: userEmail,
        applicationData: result,
        portfolioUsed: true,
        timestamp: new Date().toISOString()
      });
      setSubmitting(false);
      onClose();
    } catch (err) {
      console.error('❌ Job application with portfolio failed:', err);
      setSubmitting(false);
      alert('Failed to apply with portfolio');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 flex items-end sm:items-center justify-center sm:p-4"
      style={{ height: '100dvh' }}
      onClick={onClose}
    >
      <div
        className="bg-[#0B0F1B] w-full sm:max-w-3xl h-[100dvh] sm:h-auto sm:max-h-[85vh] rounded-t-2xl sm:rounded-2xl border-t sm:border border-[#C19A4A]/30 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <div className="flex items-start justify-between gap-3 p-4 sm:p-6 border-b border-white/10 flex-shrink-0">
          <h3 className="text-lg sm:text-xl font-bold leading-snug pr-2">
            {manageMode ? `Applicants for ${job.title}` : `Apply: ${job.title}`}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white flex-shrink-0 text-sm sm:text-base">
            Close
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!manageMode && !job.is_ghonsi_job && (
            <div className="flex flex-col items-center justify-center gap-4 py-6 text-center">
              <p className="text-gray-400 text-sm">This is an external job. Click the link below to apply on the original job board.</p>
              {job.link ? (
                <a
                  href={job.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#C19A4A] text-[#0B0F1B] px-6 py-3 rounded-lg font-bold hover:bg-[#d4af37] transition-colors"
                >
                  Apply on Original Site →
                </a>
              ) : (
                <p className="text-gray-500 text-sm">No application link available for this job.</p>
              )}
            </div>
          )}

          {!manageMode && job.is_ghonsi_job && (
            <form id="apply-form" onSubmit={handleApply} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input value={userName} readOnly className="w-full bg-[#0d1117] border border-[#2A2E3D] rounded px-3 py-2 text-gray-400 cursor-not-allowed" placeholder="Loading name..." />
                <input value={userEmail} readOnly className="w-full bg-[#0d1117] border border-[#2A2E3D] rounded px-3 py-2 text-gray-400 cursor-not-allowed" placeholder="Loading email..." />
              </div>

              <div className="w-full">
                <div
                  onClick={() => !resumeUploading && fileInputRef.current?.click()}
                  className={`w-full bg-[#151925] border border-[#2A2E3D] rounded px-3 py-2 text-sm cursor-pointer flex items-center justify-between gap-2 ${
                    resumeUploading ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#C19A4A]/50'
                  }`}
                >
                  <span className={resumeFile ? 'text-white' : 'text-gray-500'}>
                    {resumeUploading ? 'Uploading...' : resumeFile ? resumeFile.name : 'Resume (optional) — upload PDF, DOC, or DOCX'}
                  </span>
                  {resume && !resumeUploading && (
                    <span className="text-[#C19A4A] text-xs whitespace-nowrap">✓ Uploaded</span>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleResumeFileChange}
                  className="hidden"
                />
              </div>
              <textarea value={proposal} onChange={e=>setProposal(e.target.value)} placeholder="Proposal (optional)" rows={3} className="w-full bg-[#151925] border border-[#2A2E3D] rounded px-3 py-2 text-white" />
              <div className="w-full">
                <div
                  onClick={() => !coverLetterUploading && coverLetterInputRef.current?.click()}
                  className={`w-full bg-[#151925] border border-[#2A2E3D] rounded px-3 py-2 text-sm cursor-pointer flex items-center justify-between gap-2 ${
                    coverLetterUploading ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#C19A4A]/50'
                  }`}
                >
                  <span className={coverLetterFile ? 'text-white' : 'text-gray-500'}>
                    {coverLetterUploading ? 'Uploading...' : coverLetterFile ? coverLetterFile.name : 'Cover letter (optional) — upload PDF, DOC, or DOCX'}
                  </span>
                  {coverLetter && !coverLetterUploading && (
                    <span className="text-[#C19A4A] text-xs whitespace-nowrap">✓ Uploaded</span>
                  )}
                </div>
                <input
                  ref={coverLetterInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleCoverLetterFileChange}
                  className="hidden"
                />
              </div>
            </form>
          )}

          {manageMode && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <button onClick={handleAi} className="bg-[#C19A4A] text-[#0B0F1B] px-3 py-2 rounded">Run AI Match</button>
                <div className="text-sm text-gray-400">{applicants.length} applicants</div>
              </div>

              {aiResults && (
                <div className="bg-[#151925] p-3 rounded">AI Results:
                  <pre className="text-xs text-gray-300 overflow-auto p-2">{JSON.stringify(aiResults, null, 2)}</pre>
                </div>
              )}

              <div className="space-y-3">
                {applicants.map(a => (
                  <div key={a.id} className="bg-[#151925] p-3 rounded flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-bold break-words">{a.profiles?.display_name || 'Applicant'} <span className="text-xs text-gray-400">{a.profiles?.profession || ''}</span></div>
                      {a.proposal && <div className="text-sm text-gray-300 mt-2 break-words"><strong>Proposal:</strong> {a.proposal}</div>}
                      {a.cover_letter && <div className="text-sm text-gray-300 mt-2 break-words"><strong>Cover Letter:</strong> {a.cover_letter}</div>}
                      {a.resume && <div className="text-sm text-gray-300 mt-2 break-words"><strong>Resume:</strong> {a.resume}</div>}
                      {a.profile && <div className="text-sm text-gray-300 mt-2 break-words"><strong>Portfolio:</strong> {a.profile}</div>}
                      <div className="text-xs text-gray-400 mt-2">Status: {a.status || 'pending'}</div>
                    </div>
                    <div className="flex flex-row sm:flex-col flex-wrap gap-2 flex-shrink-0">
                      <button onClick={() => handleStatus(a.id, 'reviewed')} className="text-sm text-gray-300 whitespace-nowrap">Mark Reviewed</button>
                      <button onClick={() => handleStatus(a.id, 'interview')} className="text-sm text-gray-300 whitespace-nowrap">Interview</button>
                      <button onClick={() => handleStatus(a.id, 'hired')} className="text-sm text-green-400 whitespace-nowrap">Hire</button>
                      <button onClick={() => handleStatus(a.id, 'rejected')} className="text-sm text-red-400 whitespace-nowrap">Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky footer with actions (apply mode only) */}
        {!manageMode && job.is_ghonsi_job && (
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 p-4 sm:p-6 border-t border-white/10 flex-shrink-0">
            <button
              type="button"
              onClick={handleApplyWithPortfolio}
              disabled={submitting}
              className="bg-[#151925] border border-[#C19A4A] text-[#C19A4A] px-4 py-2 rounded-lg font-bold hover:bg-[#C19A4A] hover:text-[#0B0F1B] transition whitespace-nowrap"
            >
              {submitting ? 'Sending...' : 'Apply with Portfolio'}
            </button>
            <button
              type="submit"
              form="apply-form"
              disabled={submitting}
              className="bg-[#C19A4A] text-[#0B0F1B] px-4 py-2 rounded-lg font-bold whitespace-nowrap"
            >
              {submitting ? 'Applying...' : 'Apply'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApplicantModal;
