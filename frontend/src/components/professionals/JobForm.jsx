'use client';
import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const JobForm = ({ onCreate }) => {
  const [form, setForm] = useState({
    title: '', description: '', requirements: '', benefits: '',
    experience_level: '', type: '', location: '', specific_location: '', domain: '',
    budget_min: '', budget_max: '', deadline: '', status: 'published',
    pinned: false, openings: 1, industry: '', company_size: '',
    about_role: '', success_metrics: '', ideal_candidate: '', company_culture: '',
    skills: ''
  });
  const [currency, setCurrency] = useState('$');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const set = (field, value) => setForm(p => ({ ...p, [field]: value }));

  const formatBudget = (value) => {
    const num = value.replace(/[^0-9]/g, '');
    if (!num) return '';
    return num.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onCreate({
      ...form,
      budget_min: form.budget_min ? `${currency}${form.budget_min}` : '',
      budget_max: form.budget_max ? `${currency}${form.budget_max}` : '',
      skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
    });
  };

  // NOTE: text-base (16px) on mobile prevents iOS Safari from auto-zooming
  // the page when a field is focused. sm:text-sm drops back to 14px on
  // larger screens where zoom-on-focus isn't a concern.
  const inputCls = 'w-full bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg px-3 py-2.5 text-base sm:text-sm text-white focus:outline-none focus:border-[#C19A4A]';
  const selectCls = `${inputCls}`;
  const textareaCls = `${inputCls} resize-none`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        {/* Title */}
        <div className="sm:col-span-2">
          <label className="block text-xs text-gray-400 mb-1.5">Job Title *</label>
          <input required value={form.title} onChange={e => set('title', e.target.value)}
            placeholder="e.g. Senior Frontend Developer" className={inputCls} />
        </div>

        {/* Description */}
        <div className="sm:col-span-2">
          <label className="block text-xs text-gray-400 mb-1.5">Description</label>
          <textarea value={form.description} onChange={e => set('description', e.target.value)}
            rows={3} placeholder="Job description..." className={textareaCls} />
        </div>

        {/* Requirements */}
        <div className="sm:col-span-2">
          <label className="block text-xs text-gray-400 mb-1.5">Requirements</label>
          <textarea value={form.requirements} onChange={e => set('requirements', e.target.value)}
            rows={3} placeholder="Requirements..." className={textareaCls} />
        </div>

        {/* Benefits */}
        <div className="sm:col-span-2">
          <label className="block text-xs text-gray-400 mb-1.5">Benefits / Perks</label>
          <textarea value={form.benefits} onChange={e => set('benefits', e.target.value)}
            rows={2} placeholder="e.g. Health insurance, remote work, equity..." className={textareaCls} />
        </div>

        {/* Skills */}
        <div className="sm:col-span-2">
          <label className="block text-xs text-gray-400 mb-1.5">Skills (comma separated)</label>
          <input value={form.skills} onChange={e => set('skills', e.target.value)}
            placeholder="e.g. React, Node.js, Solidity" className={inputCls} />
        </div>

        {/* Experience Level */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Experience Level</label>
          <select value={form.experience_level} onChange={e => set('experience_level', e.target.value)} className={selectCls}>
            <option value="">Select level</option>
            <option value="Entry Level">Entry Level</option>
            <option value="Mid Level">Mid Level</option>
            <option value="Senior Level">Senior Level</option>
            <option value="Lead">Lead</option>
            <option value="Executive">Executive</option>
          </select>
        </div>

        {/* Job Type */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Job Type</label>
          <select value={form.type} onChange={e => set('type', e.target.value)} className={selectCls}>
            <option value="">Select type</option>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="Contract">Contract</option>
            <option value="Freelance">Freelance</option>
            <option value="Internship">Internship</option>
          </select>
        </div>

        {/* Job Location */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Job Location</label>
          <select value={form.location} onChange={e => set('location', e.target.value)} className={selectCls}>
            <option value="">Select location type</option>
            <option value="Remote">Remote</option>
            <option value="On-site">On-site</option>
            <option value="Hybrid">Hybrid</option>
          </select>
        </div>

        {/* Specific Location */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Specific Location</label>
          <input value={form.specific_location} onChange={e => set('specific_location', e.target.value)}
            placeholder="e.g. Lagos, Nigeria" className={inputCls} />
        </div>

        {/* Domain */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Domain</label>
          <input value={form.domain} onChange={e => set('domain', e.target.value)}
            placeholder="e.g. Web3, Marketing, Design" className={inputCls} />
        </div>

        {/* Budget Min */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Min Budget</label>
          <div className="flex items-center bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg overflow-hidden focus-within:border-[#C19A4A]">
            <select value={currency} onChange={e => setCurrency(e.target.value)}
              className="bg-transparent border-r border-[#2A2E3D] px-2 py-2.5 text-[#C19A4A] outline-none font-semibold text-base sm:text-sm flex-shrink-0">
              <option value="$">$</option>
              <option value="₦">₦</option>
            </select>
            <input value={form.budget_min} onChange={e => set('budget_min', formatBudget(e.target.value))}
              placeholder="500" inputMode="numeric"
              className="w-full min-w-0 bg-transparent px-3 py-2.5 text-base sm:text-sm text-white outline-none" />
          </div>
        </div>

        {/* Budget Max */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Max Budget</label>
          <div className="flex items-center bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg overflow-hidden focus-within:border-[#C19A4A]">
            <div className="border-r border-[#2A2E3D] px-2 py-2.5 text-[#C19A4A] font-semibold text-base sm:text-sm flex-shrink-0">{currency}</div>
            <input value={form.budget_max} onChange={e => set('budget_max', formatBudget(e.target.value))}
              placeholder="2000" inputMode="numeric"
              className="w-full min-w-0 bg-transparent px-3 py-2.5 text-base sm:text-sm text-white outline-none" />
          </div>
        </div>

        {/* Deadline */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Deadline</label>
          <input type="date" value={form.deadline} onChange={e => set('deadline', e.target.value)} className={inputCls} />
        </div>

        {/* Status */}
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Status</label>
          <select value={form.status} onChange={e => set('status', e.target.value)} className={selectCls}>
            <option value="published">Published</option>
            <option value="unpublished">Unpublished</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {/* Advanced Settings */}
        <div className="sm:col-span-2">
          <button type="button" onClick={() => setShowAdvanced(p => !p)}
            className="w-full flex items-center justify-between px-4 py-3 bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg text-sm text-gray-300 hover:border-[#C19A4A]/50 transition-colors">
            <span className="font-medium">Advanced Settings</span>
            <ChevronDown size={16} className={`flex-shrink-0 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {showAdvanced && (
          <>
            {/* Openings */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Number of Openings</label>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => set('openings', Math.max(1, (form.openings || 1) - 1))}
                  className="w-9 h-9 flex-shrink-0 flex items-center justify-center bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg text-white hover:border-[#C19A4A]/50 text-lg font-bold">−</button>
                <input type="number" min="1" value={form.openings}
                  onChange={e => set('openings', Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 flex-shrink-0 bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg px-3 py-2 text-base sm:text-sm text-white text-center focus:outline-none focus:border-[#C19A4A]" />
                <button type="button" onClick={() => set('openings', (form.openings || 1) + 1)}
                  className="w-9 h-9 flex-shrink-0 flex items-center justify-center bg-[#0B0F1B] border border-[#2A2E3D] rounded-lg text-white hover:border-[#C19A4A]/50 text-lg font-bold">+</button>
              </div>
            </div>

            {/* Industry */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Industry</label>
              <input value={form.industry} onChange={e => set('industry', e.target.value)}
                placeholder="e.g. Fintech, E-commerce, SaaS" className={inputCls} />
            </div>

            {/* Company Size */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Company Size</label>
              <select value={form.company_size} onChange={e => set('company_size', e.target.value)} className={selectCls}>
                <option value="">Select size</option>
                <option value="1-10">1–10 employees</option>
                <option value="11-50">11–50 employees</option>
                <option value="51-200">51–200 employees</option>
                <option value="201-500">201–500 employees</option>
                <option value="500+">500+ employees</option>
              </select>
            </div>

            {/* About the Role */}
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1.5">About the Role</label>
              <textarea value={form.about_role} onChange={e => set('about_role', e.target.value)}
                rows={3} placeholder="Provide context about the role, team, and day-to-day responsibilities..."
                className={textareaCls} />
            </div>

            {/* Success Metrics */}
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1.5">What does success look like in the first 3–6 months?</label>
              <textarea value={form.success_metrics} onChange={e => set('success_metrics', e.target.value)}
                rows={3} placeholder="Describe key milestones and outcomes expected..."
                className={textareaCls} />
            </div>

            {/* Ideal Candidate */}
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1.5">Ideal Candidate Summary</label>
              <textarea value={form.ideal_candidate} onChange={e => set('ideal_candidate', e.target.value)}
                rows={3} placeholder="Describe the ideal person for this role..."
                className={textareaCls} />
            </div>

            {/* Company Culture */}
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1.5">Why Join Us / Company Culture</label>
              <textarea value={form.company_culture} onChange={e => set('company_culture', e.target.value)}
                rows={3} placeholder="Share what makes your company a great place to work..."
                className={textareaCls} />
            </div>
          </>
        )}

      </div>

      <div className="flex justify-end pt-2">
        <button type="submit"
          className="w-full sm:w-auto bg-[#C19A4A] text-[#0B0F1B] px-6 py-2.5 rounded-lg font-bold text-sm hover:bg-[#D4A854] transition-colors">
          Create Job
        </button>
      </div>
    </form>
  );
};

export default JobForm;
