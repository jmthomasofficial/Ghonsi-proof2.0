'use client';
import React, { useEffect, useState } from 'react';
import { applyToJob, getApplicants, updateApplicantStatus, aiMatch } from '../../utils/jobService';
import { getCurrentUser } from '../../utils/supabaseAuth';
import { getProfile } from '../../utils/profileApi';

const ApplicantModal = ({ job, manageMode = false, onClose }) => {
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [resume, setResume] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [proposal, setProposal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [applicants, setApplicants] = useState([]);
  const [aiResults, setAiResults] = useState(null);

  useEffect(() => {
    if (manageMode) loadApplicants();
    else loadUserInfo();
  }, [manageMode]);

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
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-[#0B0F1B] rounded-2xl w-full max-w-3xl p-6 border border-[#C19A4A]/30 overflow-y-auto max-h-[85vh]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold">{manageMode ? `Applicants for ${job.title}` : `Apply: ${job.title}`}</h3>
          <button onClick={onClose} className="text-gray-400">Close</button>
        </div>

        {!manageMode && (
          <form onSubmit={handleApply} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input value={userName} readOnly className="bg-[#0d1117] border border-[#2A2E3D] rounded px-3 py-2 text-gray-400 cursor-not-allowed" placeholder="Loading name..." />
              <input value={userEmail} readOnly className="bg-[#0d1117] border border-[#2A2E3D] rounded px-3 py-2 text-gray-400 cursor-not-allowed" placeholder="Loading email..." />
            </div>

            <input value={resume} onChange={e=>setResume(e.target.value)} placeholder="Resume link or text (optional)" className="w-full bg-[#151925] border border-[#2A2E3D] rounded px-3 py-2 text-white" />
            <textarea value={proposal} onChange={e=>setProposal(e.target.value)} placeholder="Proposal (optional)" rows={3} className="w-full bg-[#151925] border border-[#2A2E3D] rounded px-3 py-2 text-white" />
            <textarea value={coverLetter} onChange={e=>setCoverLetter(e.target.value)} placeholder="Cover letter (optional)" rows={5} className="w-full bg-[#151925] border border-[#2A2E3D] rounded px-3 py-2 text-white" />

            <div className="flex items-center justify-end gap-3">
              <button type="button" onClick={handleApplyWithPortfolio} disabled={submitting} className="bg-[#151925] border border-[#C19A4A] text-[#C19A4A] px-4 py-2 rounded-lg font-bold hover:bg-[#C19A4A] hover:text-[#0B0F1B] transition">{submitting ? 'Sending...' : 'Apply with Portfolio'}</button>
              <button type="submit" disabled={submitting} className="bg-[#C19A4A] text-[#0B0F1B] px-4 py-2 rounded-lg font-bold">{submitting ? 'Applying...' : 'Apply'}</button>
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
                <div key={a.id} className="bg-[#151925] p-3 rounded flex items-start justify-between gap-4">
                  <div>
                    <div className="font-bold">{a.profiles?.display_name || 'Applicant'} <span className="text-xs text-gray-400">{a.profiles?.profession || ''}</span></div>
                    {a.proposal && <div className="text-sm text-gray-300 mt-2"><strong>Proposal:</strong> {a.proposal}</div>}
                    {a.cover_letter && <div className="text-sm text-gray-300 mt-2"><strong>Cover Letter:</strong> {a.cover_letter}</div>}
                    {a.resume && <div className="text-sm text-gray-300 mt-2"><strong>Resume:</strong> {a.resume}</div>}
                    {a.profile && <div className="text-sm text-gray-300 mt-2"><strong>Portfolio:</strong> {a.profile}</div>}
                    <div className="text-xs text-gray-400 mt-2">Status: {a.status || 'pending'}</div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button onClick={() => handleStatus(a.id, 'reviewed')} className="text-sm text-gray-300">Mark Reviewed</button>
                    <button onClick={() => handleStatus(a.id, 'interview')} className="text-sm text-gray-300">Interview</button>
                    <button onClick={() => handleStatus(a.id, 'hired')} className="text-sm text-green-400">Hire</button>
                    <button onClick={() => handleStatus(a.id, 'rejected')} className="text-sm text-red-400">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApplicantModal;
