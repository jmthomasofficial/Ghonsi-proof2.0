'use client';
import React from 'react';
import { Users } from 'lucide-react';

const JobCard = ({ job, onApply, onManage, onClick }) => {
  const isClosed = job.status === 'closed';
  
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };
  
  return (
    <div 
      className={`bg-[#151925] rounded-xl p-4 sm:p-5 border ${isClosed ? 'border-white/10 opacity-75' : 'border-[#C19A4A]/20'} cursor-pointer hover:border-[#C19A4A]/50 transition-all overflow-hidden`}
      onClick={onClick}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 flex-shrink-0 rounded-lg bg-[#0B0F1B] flex items-center justify-center text-[#C19A4A] font-bold">{(job.company||'C').charAt(0)}</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold break-words">{job.title}</h3>
                {isClosed && (
                  <span className="px-2 py-1 bg-red-500/10 border border-red-500/30 rounded text-xs font-medium text-red-400 flex-shrink-0">
                    CLOSED
                  </span>
                )}
              </div>
              <div className="text-sm text-gray-400 truncate">{job.company} • {job.location || 'Remote'}</div>
            </div>
          </div>

          <p className="text-gray-400 text-sm mt-3 line-clamp-3 break-words">{job.description}</p>

          <div className="flex flex-wrap items-center gap-2 mt-4 text-xs text-gray-400">
            <span className="px-2 py-1 bg-[#0B0F1B] rounded whitespace-nowrap">{job.type || 'Full-time'}</span>
            {job.remote && <span className="px-2 py-1 bg-[#0B0F1B] rounded whitespace-nowrap">Remote</span>}
            {job.salary && <span className="px-2 py-1 bg-[#0B0F1B] rounded whitespace-nowrap">{job.salary}</span>}
            {(job.created_at || job.posted_at) && (
              <span className="px-2 py-1 bg-[#0B0F1B] rounded text-[#C19A4A] whitespace-nowrap">
                Posted: {formatDate(job.created_at || job.posted_at)}
              </span>
            )}
          </div>
        </div>

        <div className="flex-shrink-0 flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 border-t border-white/5 sm:border-t-0 pt-3 sm:pt-0 -mx-4 sm:mx-0 px-4 sm:px-0">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onApply();
            }} 
            disabled={isClosed}
            className={`px-3 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
              isClosed 
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed' 
                : 'bg-[#C19A4A] text-[#0B0F1B] hover:bg-[#d4af37]'
            }`}
          >
            {isClosed ? 'Closed' : 'Apply'}
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onManage();
            }} 
            className="text-gray-400 text-sm flex items-center gap-2 hover:text-white transition-colors whitespace-nowrap"
          >
            <Users size={14} /> Manage
          </button>
        </div>
      </div>
    </div>
  );
};

export default JobCard;
