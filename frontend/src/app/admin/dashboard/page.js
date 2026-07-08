'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users, UserCheck, UserX, FileText, Search, X, Shield, Eye,
  CheckCircle, Clock, XCircle, Menu, LogOut, ChevronDown,
  CreditCard, MessageSquare, Briefcase, BarChart2, Bell,
  Settings, Plus, Edit, Trash2, Pin, Archive, AlertTriangle,
  RefreshCw, DollarSign, TrendingUp, Filter, Download,
  ChevronRight, ArrowLeft, Check, Ban, Flag, Mail,
  ArrowUpAZ, ArrowDownAZ, ArrowUp01, ArrowDown01,
  Send, CheckSquare, Square, Users2, XOctagon,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';

// ─── Nav items ────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: 'overview',      label: 'Overview',          icon: BarChart2,     priority: 1 },
  { id: 'users',         label: 'User Management',   icon: Users,         priority: 1 },
  { id: 'credits',       label: 'Credit Management', icon: CreditCard,    priority: 1 },
  { id: 'support',       label: 'Support Queue',     icon: MessageSquare, priority: 1 },
  { id: 'jobs',          label: 'Job Postings',      icon: Briefcase,     priority: 1 },
  { id: 'job_applicants',label: 'Job Applicants',    icon: Users,         priority: 1 },
  { id: 'bulk_email',    label: 'Bulk Email',        icon: Mail,          priority: 1 },
  { id: 'proofs',        label: 'Proof Records',     icon: FileText,      priority: 2 },
  { id: 'revenue',       label: 'Revenue',           icon: DollarSign,    priority: 2 },
  { id: 'announcements', label: 'Announcements',     icon: Bell,          priority: 2 },
  { id: 'analytics',     label: 'Analytics',         icon: TrendingUp,    priority: 3 },
  { id: 'config',        label: 'Platform Config',   icon: Settings,      priority: 4 },
];

const BADGE = { 1: null, 2: 'Soon', 3: 'Soon', 4: 'Soon' };

// ─── Helpers ──────────────────────────────────────────────────────────────────
const generateUID = (userId) => {
  if (!userId) return '000000000';
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString().padStart(9, '0').slice(0, 9);
};

const statusBadge = (status) => {
  const map = {
    active:     'bg-green-500/20 text-green-400 border-green-500/30',
    inactive:   'bg-gray-500/20 text-gray-400 border-gray-500/30',
    suspended:  'bg-red-500/20 text-red-400 border-red-500/30',
    flagged:    'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    verified:   'bg-green-500/20 text-green-400 border-green-500/30',
    pending:    'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    rejected:   'bg-red-500/20 text-red-400 border-red-500/30',
    open:       'bg-blue-500/20 text-blue-400 border-blue-500/30',
    resolved:   'bg-green-500/20 text-green-400 border-green-500/30',
    published:  'bg-green-500/20 text-green-400 border-green-500/30',
    unpublished:'bg-gray-500/20 text-gray-400 border-gray-500/30',
    archived:   'bg-purple-500/20 text-purple-400 border-purple-500/30',
  };
  return `text-xs px-2 py-0.5 rounded-full border font-medium ${map[status] || 'bg-gray-500/20 text-gray-400 border-gray-500/30'}`;
};

// ─── CSV Export ───────────────────────────────────────────────────────────────
const exportToCSV = (data, filename) => {
  if (!data.length) return;
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map(row =>
      headers.map(h => {
        const val = row[h] === null || row[h] === undefined ? '' : String(row[h]);
        return `"${val.replace(/"/g, '""')}"`;
      }).join(',')
    ),
  ];
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// ─── PDF Export (pure HTML print) ────────────────────────────────────────────
const exportToPDF = (data, title) => {
  if (!data.length) return;
  const headers = Object.keys(data[0]);
  const rows = data.map(row =>
    `<tr>${headers.map(h => `<td style="border:1px solid #ccc;padding:6px 10px;font-size:11px;">${row[h] ?? ''}</td>`).join('')}</tr>`
  ).join('');
  const html = `
    <html><head><title>${title}</title>
    <style>body{font-family:Arial,sans-serif;}h2{color:#C19A4A;}table{border-collapse:collapse;width:100%;}th{background:#1A2332;color:#C19A4A;padding:8px 10px;font-size:11px;border:1px solid #444;text-align:left;}</style>
    </head><body>
    <h2>${title} — Ghonsi Proof Admin</h2>
    <p style="font-size:11px;color:#666;">Exported: ${new Date().toLocaleString()}</p>
    <table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    </body></html>`;
  const win = window.open('', '_blank');
  win.document.write(html);
  win.document.close();
  win.print();
};

// ─── StatCard ─────────────────────────────────────────────────────────────────
const StatCard = ({ icon: Icon, label, value, color = 'text-[#C19A4A]' }) => (
  <div className="bg-[#1A2332] border border-gray-700/50 rounded-xl p-4 md:p-5">
    <div className="w-9 h-9 rounded-lg bg-[#C19A4A]/10 flex items-center justify-center mb-3">
      <Icon size={18} className="text-[#C19A4A]" />
    </div>
    <div className={`text-2xl md:text-3xl font-bold ${color} mb-1`}>{value}</div>
    <div className="text-sm text-gray-400">{label}</div>
  </div>
);

const SectionTitle = ({ title, subtitle, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
    <div>
      <h2 className="text-xl font-bold text-white">{title}</h2>
      {subtitle && <p className="text-sm text-gray-400 mt-0.5">{subtitle}</p>}
    </div>
    {action}
  </div>
);

const ComingSoon = ({ title }) => (
  <div className="flex flex-col items-center justify-center py-24 text-center">
    <div className="w-16 h-16 rounded-2xl bg-[#C19A4A]/10 border border-[#C19A4A]/20 flex items-center justify-center mb-4">
      <Clock size={28} className="text-[#C19A4A]" />
    </div>
    <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
    <p className="text-sm text-gray-400 max-w-xs">This section is being built. Check back soon.</p>
  </div>
);

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════
export default function AdminDashboard() {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ── Data ──────────────────────────────────────────────────────────────────
  const [users,         setUsers]         = useState([]);
  const [hirerProfiles, setHirerProfiles] = useState([]);
  const [proofs,        setProofs]        = useState([]);
  const [messages,      setMessages]      = useState([]);
  const [jobs,          setJobs]          = useState([]);
  const [allApplicants, setAllApplicants] = useState([]);
  const [stats,         setStats]         = useState({ totalUsers:0, talents:0, hirers:0, totalProofs:0, openTickets:0, activeJobs:0 });
  const [loading,       setLoading]       = useState(true);

  // ── Modals ────────────────────────────────────────────────────────────────
  const [selectedUser,      setSelectedUser]      = useState(null);
  const [selectedProofData, setSelectedProofData] = useState(null);
  const [selectedTicket,    setSelectedTicket]    = useState(null);
  const [selectedJob,       setSelectedJob]       = useState(null);
  const [selectedJobHirer,  setSelectedJobHirer]  = useState(null);
  const [showJobForm,       setShowJobForm]       = useState(false);
  const [showJobTypeModal,  setShowJobTypeModal]  = useState(false);
  const [jobTableType,      setJobTableType]      = useState(''); // 'ghonsi' or 'external'
  const [editingJob,        setEditingJob]        = useState(null);
  const [showAdvancedJob,   setShowAdvancedJob]   = useState(false);
  const [creditUser,        setCreditUser]        = useState(null);
  const [creditAmount,      setCreditAmount]      = useState('');
  const [creditNote,        setCreditNote]        = useState('');

  // ── User filters / sort ───────────────────────────────────────────────────
  const [userSearch,     setUserSearch]     = useState('');
  const [userFilter,     setUserFilter]     = useState('All');
  const [userTypeFilter, setUserTypeFilter] = useState('All');
  const [sortBy,         setSortBy]         = useState('name_asc');
  const [proofFilter,    setProofFilter]    = useState('All');
  const [ticketFilter,   setTicketFilter]   = useState('All');
  const [jobApplicantSearch, setJobApplicantSearch] = useState('');

  // ── Job form ──────────────────────────────────────────────────────────────
  const [jobForm, setJobForm] = useState({
    title:'', description:'', requirements:'', domain:'',
    budget_min:'', budget_max:'', deadline:'', status:'published', pinned:false,
    benefits:'', experience_level:'', specific_location:'', type:'', location:'',
    openings:1, about_role:'', success_metrics:'', ideal_candidate:'',
    company_culture:'', company_size:'', industry:'', skills:'', link:'',
  });
  const [jobCurrency, setJobCurrency] = useState('$');

  // ── Bulk email ────────────────────────────────────────────────────────────
  const [emailSegment,   setEmailSegment]   = useState('all');
  const [emailSubject,   setEmailSubject]   = useState('');
  const [emailBody,      setEmailBody]      = useState('');
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [emailSending,   setEmailSending]   = useState(false);
  const [emailResult,    setEmailResult]    = useState(null);
  const [manualMode,     setManualMode]     = useState(false);
  const [manualEmailInput,  setManualEmailInput]  = useState('');
  const [manualEmailErrors, setManualEmailErrors] = useState([]);
  const [emailImages, setEmailImages] = useState([]);
  const emailBodyRef = useRef(null);

  // ── Announcement ──────────────────────────────────────────────────────────
  const [announcement, setAnnouncement] = useState({ title:'', message:'', segment:'all' });

  // ─── Auth guard ───────────────────────────────────────────────────────────
  useEffect(() => {
    const isAuth = localStorage.getItem('adminAuth');
    if (!isAuth) router.push('/admin/login');
  }, [router]);

  // ─── Data fetch ───────────────────────────────────────────────────────────
  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [profilesRes, proofsRes, messagesRes, jobsRes, externalJobsRes, hirerProfilesRes, applicationsRes] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('proofs').select('*'),
        supabase.from('messages').select('*').order('created_at', { ascending: false }),
        supabase.from('ghonsi_jobs').select('*'),
        supabase.from('external_jobs').select('*'),
        supabase.from('hirer_profiles').select('*'),
        supabase.from('job_applications').select('*'),
      ]);

      const profilesData      = profilesRes.data      || [];
      const proofsData        = proofsRes.data        || [];
      const messagesData      = messagesRes.data       || [];
      const jobsData          = jobsRes.data           || [];
      const externalJobsData  = externalJobsRes.data   || [];
      const hirerProfilesData = hirerProfilesRes.data  || [];
      const applicationsData  = applicationsRes.data   || [];

      // Add applicant count to jobs based on job_applications table
      const jobsWithCounts = jobsData.map(job => ({
        ...job,
        applicantCount: applicationsData.filter(app => app.ghonsi_job_id === job.id).length
      }));
      
      const externalJobsWithCounts = externalJobsData.map(job => ({
        ...job,
        applicantCount: applicationsData.filter(app => app.job_id === job.id).length
      }));

      // Build a lookup map for all jobs (ghonsi + external)
      const jobLookup = {};
      jobsData.forEach(j => { jobLookup[j.id] = { ...j, source: 'ghonsi' }; });
      externalJobsData.forEach(j => { jobLookup[j.id] = { ...j, source: 'external' }; });

      // Build a lookup map for profiles
      const profileLookup = {};
      profilesData.forEach(p => { profileLookup[p.user_id] = p; });

      // Enrich all applications
      const enriched = applicationsData.map(app => ({
        ...app,
        jobs: app.job_id ? jobLookup[app.job_id] : jobLookup[app.ghonsi_job_id],
        profiles: profileLookup[app.user_id] || null,
      })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      setAllApplicants(enriched);

      const allJobs = [...jobsWithCounts, ...externalJobsWithCounts].sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return new Date(b.posted_at) - new Date(a.posted_at);
      });

      setHirerProfiles(hirerProfilesData);
      setMessages(messagesData);
      setJobs(allJobs);
      setProofs(proofsData);

      const formattedUsers = profilesData.map(profile => {
        const userProofs    = proofsData.filter(p => p.user_id === profile.user_id);
        const hirerProfile  = hirerProfilesData.find(h => h.user_id === profile.user_id);

        return {
          id:              generateUID(profile.user_id),
          userId:          profile.user_id,
          email:           profile.email || 'N/A',
          fullName:        profile.display_name || 'N/A',
          userType:        profile.user_type || 'N/A',
          status:          profile.account_status || 'active',
          flagged:         profile.flagged || false,
          credits:         profile.credits || 0,
          onboarding:      profile.onboarding_complete || false,
          dateJoined:      profile.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A',
          lastActivity:    profile.updated_at  ? new Date(profile.updated_at).toLocaleDateString()  : 'N/A',
          proofs: {
            verified: userProofs.filter(p => p.status === 'verified').length,
            pending:  userProofs.filter(p => p.status === 'pending').length,
            rejected: userProofs.filter(p => p.status === 'rejected').length,
            total:    userProofs.length,
          },
          proofHistory: userProofs.map(p => ({
            proofId: p.id, status: p.status, createdAt: p.created_at,
            proofType: p.proof_type || 'N/A', txHash: p.blockchain_tx || null,
          })),
          creditHistory:   [],
          // Hirer-specific from hirer_profiles
          companyName:     hirerProfile?.company_name     || null,
          companyLogoUrl:  hirerProfile?.company_logo_url || null,
          website:         hirerProfile?.website          || null,
          companySize:     hirerProfile?.company_size     || null,
          location:        hirerProfile?.location         || null,
          kycVerified:     hirerProfile?.kyc_verified     || false,
          engagementTypes: hirerProfile?.engagement_types || [],
          description:     hirerProfile?.description      || null,
        };
      });

      setUsers(formattedUsers);
      setStats({
        totalUsers:  formattedUsers.length,
        talents:     formattedUsers.filter(u => u.userType === 'professional').length,
        hirers:      hirerProfilesData.length,
        totalProofs: proofsData.length,
        openTickets: messagesData.filter(m => !m.resolved).length,
        activeJobs:  allJobs.filter(j => j.status === 'published' || j.status === 'active').length,
      });
    } catch (err) {
      console.error('Admin fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAllData(); }, [fetchAllData]);

  useEffect(() => {
    const channel = supabase.channel('admin-changes')
      .on('postgres_changes', { event:'*', schema:'public', table:'profiles' },      fetchAllData)
      .on('postgres_changes', { event:'*', schema:'public', table:'proofs' },        fetchAllData)
      .on('postgres_changes', { event:'*', schema:'public', table:'messages' },      fetchAllData)
      .on('postgres_changes', { event:'*', schema:'public', table:'ghonsi_jobs' },   fetchAllData)
      .on('postgres_changes', { event:'*', schema:'public', table:'hirer_profiles' },fetchAllData)
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [fetchAllData]);

  // ─── User actions ─────────────────────────────────────────────────────────
  const handleUserStatus = async (userId, newStatus) => {
    await supabase.from('profiles').update({ account_status: newStatus }).eq('user_id', userId);
    setUsers(prev => prev.map(u => u.userId === userId ? { ...u, status: newStatus } : u));
    if (selectedUser?.userId === userId) setSelectedUser(prev => ({ ...prev, status: newStatus }));
  };

  const handleFlagUser = async (userId, flagged) => {
    await supabase.from('profiles').update({ flagged }).eq('user_id', userId);
    setUsers(prev => prev.map(u => u.userId === userId ? { ...u, flagged } : u));
  };

  const handleCreditAdjust = async () => {
    if (!creditUser || !creditAmount) return;
    const newCredits = (creditUser.credits || 0) + parseInt(creditAmount);
    await supabase.from('profiles').update({ credits: newCredits }).eq('user_id', creditUser.userId);
    setUsers(prev => prev.map(u => u.userId === creditUser.userId ? { ...u, credits: newCredits } : u));
    setCreditUser(null); setCreditAmount(''); setCreditNote('');
    alert(`Credits updated. New balance: ${newCredits}`);
  };

  // ─── Ticket actions ───────────────────────────────────────────────────────
  const handleResolveTicket = async (ticketId) => {
    await supabase.from('messages').update({ resolved: true }).eq('id', ticketId);
    setMessages(prev => prev.map(m => m.id === ticketId ? { ...m, resolved: true } : m));
    if (selectedTicket?.id === ticketId) setSelectedTicket(prev => ({ ...prev, resolved: true }));
  };

  // ─── Job actions ──────────────────────────────────────────────────────────
  const handleJobTypeSelection = (type) => {
    setJobTableType(type);
    setShowJobTypeModal(false);
    setShowJobForm(true);
  };

  const formatBudget = (value) => {
    const num = value.replace(/,/g, '');
    if (!num) return '';
    return num.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  const handleBudgetChange = (field, value) => {
    const numValue = value.replace(/[^0-9]/g, '');
    setJobForm({ ...jobForm, [field]: formatBudget(numValue) });
  };

  const handleJobSubmit = async () => {
    if (!jobForm.title) return;
    const payload = { 
      ...jobForm, 
      budget_min: jobForm.budget_min ? `${jobCurrency}${jobForm.budget_min}` : '',
      budget_max: jobForm.budget_max ? `${jobCurrency}${jobForm.budget_max}` : '',
      skills: typeof jobForm.skills === 'string'
        ? jobForm.skills.split(',').map(s => s.trim()).filter(Boolean)
        : jobForm.skills || [],
      posted_at: new Date().toISOString() 
    };
    const tableName = jobTableType === 'ghonsi' ? 'ghonsi_jobs' : 'external_jobs';
    
    if (editingJob) {
      await supabase.from(tableName).update(payload).eq('id', editingJob.id);
    } else {
      await supabase.from(tableName).insert([payload]);
    }
    setShowJobForm(false); setEditingJob(null); setJobTableType(''); setJobCurrency('$'); setShowAdvancedJob(false);
    setJobForm({ title:'', description:'', requirements:'', domain:'', budget_min:'', budget_max:'', deadline:'', status:'published', pinned:false, benefits:'', experience_level:'', specific_location:'', type:'', location:'', openings:1, about_role:'', success_metrics:'', ideal_candidate:'', company_culture:'', company_size:'', industry:'', skills:'', link:'' });
    fetchAllData();
  };

  const handleJobStatus = async (jobId, status) => {
    await supabase.from('ghonsi_jobs').update({ status }).eq('id', jobId);
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status } : j));
  };

  const handleJobPin = async (jobId, pinned) => {
    await supabase.from('ghonsi_jobs').update({ pinned }).eq('id', jobId);
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, pinned } : j));
  };

  const handleDeleteJob = async (jobId) => {
    if (!confirm('Delete this job post?')) return;
    await supabase.from('ghonsi_jobs').delete().eq('id', jobId);
    setJobs(prev => prev.filter(j => j.id !== jobId));
  };

  const handleCloseJob = async (jobId) => {
    await supabase.from('ghonsi_jobs').update({ status: 'closed' }).eq('id', jobId);
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status: 'closed' } : j));
  };

  const handleViewJobDetails = async (job) => {
    setSelectedJob(job);
    if (job.user_id) {
      const { data: hirerProfile } = await supabase
        .from('hirer_profiles')
        .select('*')
        .eq('user_id', job.user_id)
        .single();
      setSelectedJobHirer(hirerProfile);
    } else {
      setSelectedJobHirer(null);
    }
  };

  // ─── Proof detail ─────────────────────────────────────────────────────────
  const fetchProofDetails = async (proofId) => {
    const { data } = await supabase.from('proofs').select('*').eq('id', proofId).single();
    if (!data) return;
    const fields = [
      { eventType:'Upload received',    proofType: data.proof_type||'N/A', timestamp: new Date(data.created_at).toLocaleString(), status:'successful' },
      { eventType:'Extraction started', proofType: data.proof_type||'N/A', timestamp: new Date(data.created_at).toLocaleString(), status: data.status==='verified'?'successful':'pending' },
      { eventType:'Verification',       proofType: data.proof_type||'N/A', timestamp: data.updated_at?new Date(data.updated_at).toLocaleString():new Date(data.created_at).toLocaleString(), status: data.status==='verified'?'successful':data.status==='pending'?'pending':'failed' },
    ];
    const ok = fields.filter(f => f.status==='successful').length;
    setSelectedProofData({ title: data.proof_type||'Proof Details', verificationResult:`${ok}/${fields.length}`, completedCount:`${ok}/${fields.length}`, fields, txHash: data.blockchain_tx });
  };

  // ─── Filtered + sorted users ──────────────────────────────────────────────
  const filteredUsers = users
    .filter(u => {
      const matchSearch = u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.id.includes(userSearch) || u.dateJoined.includes(userSearch);
      const matchStatus = userFilter === 'All' || u.status === userFilter.toLowerCase() ||
        (userFilter === 'Flagged' && u.flagged);
      const matchType = userTypeFilter === 'All' ||
        (userTypeFilter === 'Talent' && u.userType === 'professional') ||
        (userTypeFilter === 'Hirer'  && (u.userType === 'hirer' || !!hirerProfiles.find(h => h.user_id === u.userId)));
      return matchSearch && matchStatus && matchType;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':    return a.fullName.localeCompare(b.fullName);
        case 'name_desc':   return b.fullName.localeCompare(a.fullName);
        case 'proofs_high': return b.proofs.total - a.proofs.total;
        case 'proofs_low':  return a.proofs.total - b.proofs.total;
        case 'joined_new':  return new Date(b.dateJoined) - new Date(a.dateJoined);
        case 'joined_old':  return new Date(a.dateJoined) - new Date(b.dateJoined);
        default:            return 0;
      }
    });

  const filteredProofs  = proofFilter  === 'All' ? proofs    : proofs.filter(p => p.status === proofFilter.toLowerCase());
  const filteredTickets = ticketFilter === 'All' ? messages  : messages.filter(m => ticketFilter==='Open' ? !m.resolved : m.resolved);

  // ─── Export helpers ───────────────────────────────────────────────────────
  const getUserExportData = (list) => list.map(u => ({
    Name:        u.fullName,
    Email:       u.email,
    Type:        u.userType,
    Status:      u.flagged ? 'flagged' : u.status,
    Credits:     u.credits,
    Proofs:      u.proofs.total,
    Verified:    u.proofs.verified,
    Onboarding:  u.onboarding ? 'Complete' : 'Incomplete',
    Company:     u.companyName || '',
    Location:    u.location    || '',
    KYC:         u.kycVerified ? 'Yes' : 'No',
    Joined:      u.dateJoined,
    LastActive:  u.lastActivity,
  }));

  // ─── Bulk email ───────────────────────────────────────────────────────────
  const getEmailRecipients = () => {
    // New: manual entry mode — parse the raw text and return address objects
    if (emailSegment === 'manual_entry') {
      const { valid } = parseManualEmails(manualEmailInput);
      return valid.map(email => ({ email, fullName: email }));
    }
    // Existing: select manually from user list
    if (manualMode) return users.filter(u => selectedEmails.includes(u.email));
    // Existing: by segment
    if (emailSegment === 'professionals') return users.filter(u => u.userType === 'professional');
    if (emailSegment === 'hirers')        return users.filter(u => u.userType === 'hirer' || !!hirerProfiles.  find(h => h.user_id === u.userId));
    if (emailSegment === 'inactive')      return users.filter(u => u.status !== 'active');
    return users;
  };
  // Parses the manual email textarea into a clean list and a list of bad addresses
  const parseManualEmails = (rawInput) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Split on newlines, commas, or semicolons — trim whitespace from each entry
    const raw = rawInput
      .split(/[\n,;]/)
      .map(e => e.trim())
      .filter(e => e.length > 0);

    const valid   = raw.filter(e => emailRegex.test(e));
    const invalid = raw.filter(e => !emailRegex.test(e));

    return { valid, invalid };
  };

  const toggleEmailSelect = (email) => {
    setSelectedEmails(prev => prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]);
  };

  const handleSelectAll = () => {
    const visible = filteredUsers.map(u => u.email);
    const allSelected = visible.every(e => selectedEmails.includes(e));
    if (allSelected) setSelectedEmails(prev => prev.filter(e => !visible.includes(e)));
    else setSelectedEmails(prev => [...new Set([...prev, ...visible])]);
  };
  // Formatting + Attachments
  const applyFormat = (tag) => {
    const textarea = emailBodyRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end   = textarea.selectionEnd;
    const selected = emailBody.slice(start, end);
    if (!selected) return;

    const wrapped = tag === 'b' ? `**${selected}**` : `*${selected}*`;
    const newBody = emailBody.slice(0, start) + wrapped + emailBody.slice(end);
    setEmailBody(newBody);

    setTimeout(() => { 
      textarea.focus();
      textarea.setSelectionRange(start, start + wrapped.length);
    }, 0);
  };

  const handleImageInsert = async (e) => {
    const files = Array.from(e.target.files);
    const tooBig = files.find(f => f.size > 4 * 1024 * 1024);
    if (tooBig) {
      alert(`${tooBig.name} is too large. Max 4MB per image.`);
      return;
    }

    for (const file of files) {
      const base64 = await fileToBase64(file);
      const imageIndex = emailImages.length;

      setEmailImages(prev => [...prev, {
        name: file.name,
        type: file.type,
        content: base64,
      }]);

      insertPlaceholderAtCursor(`[[IMAGE:${imageIndex}]]`);
    }
    e.target.value = ''; // allow re-selecting the same file later
  };

  const insertPlaceholderAtCursor = (placeholder) => {
    const textarea = emailBodyRef.current;
    if (!textarea) {
      setEmailBody(prev => `${prev}\n${placeholder}\n`);
      return;
    }
    const start = textarea.selectionStart;
    const end   = textarea.selectionEnd;
    const before = emailBody.slice(0, start);
    const after  = emailBody.slice(end);
    const insert = `\n${placeholder}\n`;
    const newBody = before + insert + after;
    setEmailBody(newBody);

    setTimeout(() => {
      const cursorPos = start + insert.length;
      textarea.focus();
      textarea.setSelectionRange(cursorPos, cursorPos);
    }, 0);
  };

  const removeImagePlaceholder = (index) => {
    setEmailBody(prev => prev.replace(`[[IMAGE:${index}]]`, '').replace(/\n{3,}/g, '\n\n'));
    setEmailImages(prev => prev.filter((_, i) => i !== index));
  };

  const insertImageAtPosition = async (file, position) => {
    const base64 = await fileToBase64(file);
    const imageIndex = emailImages.length;
    const placeholder = `[[IMAGE:${imageIndex}]]`;

    setEmailImages(prev => [...prev, {
      name: file.name,
      type: file.type,
      content: base64,
    }]);

    setEmailBody(prev => {
      if (position === 'top')    return `${placeholder}\n\n${prev}`;
      if (position === 'end')    return `${prev}\n\n${placeholder}`;
      // middle — split the body roughly in half by line count
      const lines = prev.split('\n');
      const mid = Math.floor(lines.length / 2);
      lines.splice(mid, 0, '', placeholder, '');
      return lines.join('\n');
    });
  };

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

  const handleSendBulkEmail = async () => {
    if (!emailSubject.trim() || !emailBody.trim()) {
      alert('Please fill in both subject and message body.');
      return;
    }
    const recipients = getEmailRecipients();
    if (!recipients.length) { alert('No recipients selected.'); return; }

    const validEmails = recipients.filter(u => u.email && u.email !== 'N/A').map(u => u.email);
    if (!validEmails.length) { alert('No valid email addresses found.'); return; }

    setEmailSending(true);
    setEmailResult(null);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/bulk-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails:  validEmails,
          subject: emailSubject,
          body:    emailBody,
          images:  emailImages,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEmailResult({ success: true, count: validEmails.length, message: data.message });
        setEmailSubject(''); setEmailBody(''); setSelectedEmails([]); setEmailImages([]);
        setManualEmailInput(''); setManualEmailErrors([]);
      } else {
        setEmailResult({ success: false, message: data.error || 'Failed to send emails.' });
      }
    } catch (err) {
      setEmailResult({ success: false, message: 'Network error. Check backend is running.' });
    } finally {
      setEmailSending(false);
    }
  };

  // ─── Logout ───────────────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.removeItem('adminAuth');
    router.push('/admin/login');
  };

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION RENDERS
  // ══════════════════════════════════════════════════════════════════════════

  const renderOverview = () => (
    <div>
      <SectionTitle title="Platform Overview" subtitle="Real-time snapshot of Ghonsi Proof" />
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4 mb-8">
        <StatCard icon={Users}         label="Total Users"    value={stats.totalUsers}  />
        <StatCard icon={UserCheck}     label="Talents"        value={stats.talents}     />
        <StatCard icon={Briefcase}     label="Hirers"         value={stats.hirers}      />
        <StatCard icon={FileText}      label="Total Proofs"   value={stats.totalProofs} />
        <StatCard icon={MessageSquare} label="Open Tickets"   value={stats.openTickets} color="text-yellow-400" />
        <StatCard icon={Briefcase}     label="Active Jobs"    value={stats.activeJobs}  color="text-green-400" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-5">
          <h3 className="font-bold text-white mb-4 flex items-center gap-2"><Users size={16} className="text-[#C19A4A]" /> Recent Users</h3>
          <div className="space-y-3">
            {users.slice(0,5).map((u,i) => (
              <div key={i} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-white">{u.fullName}</p>
                  <p className="text-xs text-gray-400">{u.email} · {u.userType}</p>
                </div>
                <span className={statusBadge(u.status)}>{u.status}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-5">
          <h3 className="font-bold text-white mb-4 flex items-center gap-2"><MessageSquare size={16} className="text-[#C19A4A]" /> Recent Tickets</h3>
          <div className="space-y-3">
            {messages.slice(0,5).map((m,i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{m.sender_name || 'User'}</p>
                  <p className="text-xs text-gray-400 truncate">{m.message?.slice(0,50)}...</p>
                </div>
                <span className={statusBadge(m.resolved ? 'resolved' : 'open')}>{m.resolved ? 'Resolved' : 'Open'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderUsers = () => {
    const professionals = filteredUsers.filter(u => u.userType === 'professional');
    const hirers        = filteredUsers.filter(u => u.userType === 'hirer' || !!hirerProfiles.find(h => h.user_id === u.userId));

    const exportData = getUserExportData(filteredUsers);

    return (
      <div>
        <SectionTitle title="User Management" subtitle={`${filteredUsers.length} users`}
          action={
            <div className="flex gap-2">
              <button onClick={() => exportToCSV(exportData, `ghonsi-users-${Date.now()}.csv`)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20">
                <Download size={14} /> CSV
              </button>
              <button onClick={() => exportToPDF(exportData, `Ghonsi Users — ${userTypeFilter}`)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20">
                <Download size={14} /> PDF
              </button>
            </div>
          }
        />

        {/* Quick stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { label:'Total',         value: users.length,                                   color:'text-white' },
            { label:'Professionals', value: users.filter(u=>u.userType==='professional').length, color:'text-blue-400' },
            { label:'Hirers',        value: hirerProfiles.length,                           color:'text-[#C19A4A]' },
            { label:'Flagged',       value: users.filter(u=>u.flagged).length,              color:'text-yellow-400' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-3 text-center">
              <div className={`text-xl font-bold ${color}`}>{value}</div>
              <div className="text-xs text-gray-500">{label}</div>
            </div>
          ))}
        </div>

        {/* Filters row */}
        <div className="flex flex-col gap-3 mb-5">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Search by name, email, ID, or date..."
              value={userSearch} onChange={e => setUserSearch(e.target.value)}
              className="w-full bg-[#1A2332] border border-gray-700 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#C19A4A]" />
          </div>

          <div className="flex flex-wrap gap-2">
            {/* Status filter */}
            {['All','Active','Inactive','Suspended','Flagged'].map(f => (
              <button key={f} onClick={() => setUserFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${userFilter===f ? 'bg-[#C19A4A] text-black' : 'bg-[#1A2332] text-gray-400 border border-gray-700 hover:border-[#C19A4A]/50'}`}>
                {f}
              </button>
            ))}
            <div className="w-px h-6 bg-gray-700 self-center" />
            {/* Type filter */}
            {['All','Talent','Hirer'].map(f => (
              <button key={f} onClick={() => setUserTypeFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${userTypeFilter===f ? 'bg-blue-600 text-white' : 'bg-[#1A2332] text-gray-400 border border-gray-700'}`}>
                {f}
              </button>
            ))}
            <div className="w-px h-6 bg-gray-700 self-center" />
            {/* Sort */}
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}
              className="bg-[#1A2332] border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#C19A4A]">
              <option value="name_asc">Name A → Z</option>
              <option value="name_desc">Name Z → A</option>
              <option value="proofs_high">Most Proofs</option>
              <option value="proofs_low">Fewest Proofs</option>
              <option value="joined_new">Newest First</option>
              <option value="joined_old">Oldest First</option>
            </select>
          </div>
        </div>

        {/* Export per segment */}
        {userTypeFilter !== 'All' && (
          <div className="flex gap-2 mb-4">
            <button onClick={() => exportToCSV(getUserExportData(userTypeFilter==='Talent'?professionals:hirers), `ghonsi-${userTypeFilter.toLowerCase()}s.csv`)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20">
              <Download size={13} /> Export {userTypeFilter}s CSV
            </button>
            <button onClick={() => exportToPDF(getUserExportData(userTypeFilter==='Talent'?professionals:hirers), `Ghonsi ${userTypeFilter}s`)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20">
              <Download size={13} /> Export {userTypeFilter}s PDF
            </button>
          </div>
        )}

        {/* Desktop table */}
        <div className="hidden md:block bg-[#0B1121] rounded-xl border border-gray-700/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-700 bg-[#1A2332]">
                  {['#','User','Type','Status','Proofs','Credits','Onboarding','Joined','Actions'].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user, i) => (
                  <tr key={i} className="border-b border-gray-800/50 hover:bg-[#1A2332]/50 transition-colors">
                    <td className="py-3 px-4 text-sm text-gray-500">{i+1}</td>
                    <td className="py-3 px-4">
                      <div className="text-sm font-medium text-white">{user.fullName}</div>
                      {user.companyName && <div className="text-xs text-[#C19A4A]">{user.companyName}</div>}
                      <div className="text-xs text-gray-400">{user.email}</div>
                      <div className="text-xs text-gray-600 font-mono">{user.id}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-300 capitalize">{user.userType}</td>
                    <td className="py-3 px-4">
                      <span className={statusBadge(user.flagged ? 'flagged' : user.status)}>
                        {user.flagged ? 'Flagged' : user.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2 text-xs">
                        <span className="text-green-400">✓{user.proofs.verified}</span>
                        <span className="text-yellow-400">⏱{user.proofs.pending}</span>
                        <span className="text-red-400">✗{user.proofs.rejected}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-white">{user.credits}</td>
                    <td className="py-3 px-4">
                      <span className={`text-xs ${user.onboarding ? 'text-green-400' : 'text-yellow-400'}`}>
                        {user.onboarding ? 'Complete' : 'Incomplete'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-400">{user.dateJoined}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button onClick={() => setSelectedUser(user)} className="p-1.5 rounded bg-[#C19A4A]/10 text-[#C19A4A] hover:bg-[#C19A4A]/20" title="View"><Eye size={14}/></button>
                        <button onClick={() => setCreditUser(user)} className="p-1.5 rounded bg-blue-500/10 text-blue-400 hover:bg-blue-500/20" title="Credits"><CreditCard size={14}/></button>
                        <button onClick={() => handleFlagUser(user.userId, !user.flagged)} className={`p-1.5 rounded ${user.flagged ? 'bg-yellow-500/20 text-yellow-400' : 'bg-gray-500/10 text-gray-400 hover:text-yellow-400'}`} title="Flag"><Flag size={14}/></button>
                        <button onClick={() => handleUserStatus(user.userId, user.status==='active'?'suspended':'active')} className={`p-1.5 rounded ${user.status==='suspended' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`} title="Toggle status"><Ban size={14}/></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden space-y-3">
          {filteredUsers.map((user, i) => (
            <div key={i} className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-medium text-white text-sm">{user.fullName}</p>
                  {user.companyName && <p className="text-xs text-[#C19A4A]">{user.companyName}</p>}
                  <p className="text-xs text-gray-400">{user.email}</p>
                  <p className="text-xs text-gray-600 font-mono">{user.id}</p>
                </div>
                <span className={statusBadge(user.flagged ? 'flagged' : user.status)}>{user.flagged ? 'Flagged' : user.status}</span>
              </div>
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="text-gray-400 capitalize">{user.userType}</span>
                <span className="text-gray-400">Credits: <span className="text-white">{user.credits}</span></span>
                <span className={user.onboarding ? 'text-green-400' : 'text-yellow-400'}>{user.onboarding ? '✓ Onboarded' : '⚠ Pending'}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setSelectedUser(user)} className="flex-1 py-1.5 text-xs rounded bg-[#C19A4A]/10 text-[#C19A4A] border border-[#C19A4A]/30">View</button>
                <button onClick={() => setCreditUser(user)} className="flex-1 py-1.5 text-xs rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">Credits</button>
                <button onClick={() => handleFlagUser(user.userId, !user.flagged)} className="flex-1 py-1.5 text-xs rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">{user.flagged ? 'Unflag' : 'Flag'}</button>
                <button onClick={() => handleUserStatus(user.userId, user.status==='active'?'suspended':'active')} className={`flex-1 py-1.5 text-xs rounded ${user.status==='suspended' ? 'bg-green-500/10 text-green-400 border border-green-500/30' : 'bg-red-500/10 text-red-400 border border-red-500/30'}`}>{user.status==='suspended' ? 'Activate' : 'Suspend'}</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderBulkEmail = () => {
    const recipients = getEmailRecipients();
    const validCount = recipients.filter(u => u.email && u.email !== 'N/A').length;

    return (
      <div>
        <SectionTitle title="Bulk Email" subtitle="Send emails to users via Brevo" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left — compose */}
          <div className="space-y-5">

            {/* Mode toggle */}
            <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-4">
              <p className="text-xs text-gray-400 mb-3 font-semibold uppercase tracking-wide">Send Mode</p>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => { setManualMode(false); setEmailSegment('all'); setSelectedEmails([]); }}
                  className={`flex-1 py-2 text-sm rounded-lg font-medium transition-colors min-w-[100px]
                  ${!manualMode && emailSegment !== 'manual_entry'
                    ? 'bg-[#C19A4A] text-black'
                    : 'bg-[#0B1121] text-gray-400 border border-gray-700 hover:border-[#C19A4A]/50'}`}>
                  By Segment
                </button>
                <button onClick={() => { setManualMode(true); setEmailSegment('all'); }}
                  className={`flex-1 py-2 text-sm rounded-lg font-medium transition-colors min-w-[100px]
                  ${manualMode && emailSegment !== 'manual_entry'
                    ? 'bg-[#C19A4A] text-black'
                    : 'bg-[#0B1121] text-gray-400 border border-gray-700 hover:border-[#C19A4A]/50'}`}>
                  Select Manually
                </button>
                <button onClick={() => { setManualMode(false); setEmailSegment('manual_entry'); setSelectedEmails            ([]); }}
                  className={`flex-1 py-2 text-sm rounded-lg font-medium transition-colors min-w-[100px]
                  ${emailSegment === 'manual_entry'
                    ? 'bg-[#C19A4A] text-black'
                    : 'bg-[#0B1121] text-gray-400 border border-gray-700 hover:border-[#C19A4A]/50'}`}>
                  Manual Entry
                </button>
              </div>
            </div>

            {/* Manual entry panel — only shown when Manual Entry mode is active */}
            {emailSegment === 'manual_entry' && (() => {
              const { valid, invalid } = parseManualEmails(manualEmailInput);
              return (
                <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-4">
                  <p className="text-xs text-gray-400 mb-3 font-semibold uppercase tracking-wide">
                    Enter Email Addresses
                  </p>

                  <textarea
                    value={manualEmailInput}
                    onChange={e => setManualEmailInput(e.target.value)}
                    rows={6}
                    placeholder={
                      'Type or paste email addresses here.\n' +
                      'One per line, or separated by commas or semicolons.\n\n' +
                      'Example:\njohn@company.com\njane@agency.com, partner@firm.io'
                    }
                    className="w-full bg-[#0B1121] border border-gray-700 rounded-lg px-4 py-3
                      text-sm text-white placeholder-gray-600 focus:outline-none
                      focus:border-[#C19A4A] resize-none font-mono"
                  />

                  {/* Live parse feedback */}
                  <div className="mt-2 flex flex-wrap gap-2 items-center">
                    {manualEmailInput.trim() && (
                      <>
                        <span className="text-xs bg-green-500/10 text-green-400
                          border border-green-500/30 px-2 py-1 rounded-full">
                          {valid.length} valid address{valid.length !== 1 ? 'es' : ''}
                        </span>
                        {invalid.length > 0 && (
                          <span className="text-xs bg-red-500/10 text-red-400
                            border border-red-500/30 px-2 py-1 rounded-full">
                            {invalid.length} invalid
                          </span>
                        )}
                      </>
                    )}
                    {!manualEmailInput.trim() && (
                      <span className="text-xs text-gray-600">
                        Start typing to see live validation
                      </span>
                    )}
                  </div>

                  {/* Show the invalid addresses so admin can fix them */}
                  {invalid.length > 0 && (
                    <div className="mt-2 bg-red-500/5 border border-red-500/20
                      rounded-lg px-3 py-2">
                      <p className="text-xs text-red-400 font-semibold mb-1">
                        Fix these before sending:
                      </p>
                      {invalid.map((addr, i) => (
                        <p key={i} className="text-xs font-mono text-red-300">{addr}</p>
                      ))}
                    </div>
                  )}

                  {/* Quick paste helpers */}
                  <div className="mt-3 flex gap-2 flex-wrap">
                    <button
                      onClick={() => setManualEmailInput('')}
                      className="text-xs text-gray-500 hover:text-red-400 underline"
                    >
                      Clear all
                    </button>
                    <span className="text-gray-700 text-xs">•</span>
                    <span className="text-xs text-gray-600">
                      Accepts: one per line • comma-separated • semicolon-separated
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Segment selector */}
            {!manualMode && (
              <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-4">
                <p className="text-xs text-gray-400 mb-3 font-semibold uppercase tracking-wide">Recipient Segment</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value:'all',           label:'All Users',         count: users.length },
                    { value:'professionals', label:'Professionals Only', count: users.filter(u=>u.userType==='professional').length },
                    { value:'hirers',        label:'Hirers Only',       count: hirerProfiles.length },
                    { value:'inactive',      label:'Inactive Users',    count: users.filter(u=>u.status!=='active').length },
                  ].map(({ value, label, count }) => (
                    <button key={value} onClick={() => setEmailSegment(value)}
                      className={`p-3 rounded-xl border text-left transition-all ${emailSegment===value ? 'border-[#C19A4A] bg-[#C19A4A]/10' : 'border-gray-700 bg-[#0B1121] hover:border-gray-500'}`}>
                      <div className={`text-lg font-bold ${emailSegment===value ? 'text-[#C19A4A]' : 'text-white'}`}>{count}</div>
                      <div className="text-xs text-gray-400">{label}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Manual selection */}
            {manualMode && (
              <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide">Select Recipients</p>
                  <div className="flex gap-2">
                    <button onClick={handleSelectAll} className="text-xs text-[#C19A4A] hover:underline">
                      {filteredUsers.every(u => selectedEmails.includes(u.email)) ? 'Deselect All' : 'Select All'}
                    </button>
                    <span className="text-xs text-gray-500">{selectedEmails.length} selected</span>
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1.5">
                  {users.filter(u => u.email && u.email !== 'N/A').map((user, i) => (
                    <button key={i} onClick={() => toggleEmailSelect(user.email)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${selectedEmails.includes(user.email) ? 'bg-[#C19A4A]/10 border border-[#C19A4A]/30' : 'bg-[#0B1121] border border-transparent hover:border-gray-600'}`}>
                      <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${selectedEmails.includes(user.email) ? 'bg-[#C19A4A]' : 'border border-gray-600'}`}>
                        {selectedEmails.includes(user.email) && <Check size={10} className="text-black" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm text-white truncate">{user.fullName}</p>
                        <p className="text-xs text-gray-400 truncate">{user.email} · {user.userType}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Recipient count preview */}
            <div className={`rounded-xl border p-3 flex items-center gap-3 ${validCount > 0 ? 'bg-[#C19A4A]/5 border-[#C19A4A]/30' : 'bg-gray-800/30 border-gray-700'}`}>
              <Users2 size={18} className={validCount > 0 ? 'text-[#C19A4A]' : 'text-gray-500'} />
              <div>
                <p className={`text-sm font-semibold ${validCount > 0 ? 'text-[#C19A4A]' : 'text-gray-400'}`}>{validCount} recipient{validCount !== 1 ? 's' : ''} will receive this email</p>
                {manualMode && selectedEmails.length === 0 && <p className="text-xs text-gray-500">Select at least one user above</p>}
              </div>
            </div>
          </div>

          {/* Right — compose */}
          <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-5 space-y-4">
            <p className="text-sm font-semibold text-white">Compose Email</p>

            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Subject *</label>
              <input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                placeholder="e.g. Important update from Ghonsi Proof"
                className="w-full bg-[#0B1121] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]" />
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Message Body *</label>

              {/* Formatting toolbar */}
              <div className="flex gap-1 mb-2">
                <button type="button" onClick={() => applyFormat('b')}
                  className="w-8 h-8 flex items-center justify-center rounded bg-[#0B1121]
                  border border-gray-700 text-white font-bold text-sm hover:border-[#C19A4A]"
                  title="Bold selected text">
                  B
                </button>
                <button type="button" onClick={() => applyFormat('i')}
                  className="w-8 h-8 flex items-center justify-center rounded bg-[#0B1121]
                  border border-gray-700 text-white italic text-sm hover:border-[#C19A4A]"
                  title="Italicize selected text">
                  I
                </button>
              </div>

              <textarea ref={emailBodyRef} value={emailBody} onChange={e => setEmailBody(e.target.value)}
                rows={8} placeholder={`Hi {{name}},\n\nWrite your message here...`}
                className="w-full bg-[#0B0F1B] border border-gray-700 rounded-lg px-4 py-3
                text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none font-mono" />
              <p className="text-xs text-gray-600 mt-1">
                Select text and click <strong>B</strong> or <em>I</em> to format •
                Use {'{{name}}'} to personalise
              </p>

              {/* Inline images */}
              <div className="mt-3">
                <p className="text-xs text-gray-400 mb-2">Insert image at:</p>
                <div className="flex flex-wrap gap-2">
                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                    bg-[#0B1121] border border-gray-700 text-xs text-gray-300
                    hover:border-[#C19A4A] cursor-pointer transition-colors">
                    <Plus size={13} /> Cursor position
                    <input type="file" multiple accept="image/*"
                      onChange={handleImageInsert} className="hidden" />
                  </label>

                  {['top', 'middle', 'end'].map((pos) => (
                    <label key={pos} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                      bg-[#0B1121] border border-gray-700 text-xs text-gray-300 capitalize
                      hover:border-[#C19A4A] cursor-pointer transition-colors">
                      <Plus size={13} /> {pos}
                      <input type="file" accept="image/*"
                        onChange={(e) => {
                          if (e.target.files[0]) insertImageAtPosition(e.target.files[0], pos);
                          e.target.value = '';
                        }} className="hidden" />
                    </label>
                  ))}
                </div>

                {emailImages.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {emailImages.map((img, i) => (
                      <div key={i} className="flex items-center justify-between
                        bg-[#0B1121] border border-gray-700 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img src={`data:${img.type};base64,${img.content}`}
                            alt={img.name} className="w-8 h-8 rounded object-cover shrink-0" />
                          <span className="text-xs text-gray-300 truncate">
                            {img.name} <span className="text-gray-500">
                            [[IMAGE:{i}]]</span>
                          </span>
                        </div>
                        <button onClick={() => removeImagePlaceholder(i)}
                          className="text-gray-500 hover:text-red-400 shrink-0 ml-2">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Result banner */}
            {emailResult && (
              <div className={`p-3 rounded-xl border text-sm ${emailResult.success ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
                {emailResult.success
                  ? `✓ Successfully sent to ${emailResult.count} recipient${emailResult.count !== 1 ? 's' : ''}`
                  : `✗ ${emailResult.message}`}
              </div>
            )}

            <button onClick={handleSendBulkEmail} disabled={emailSending || validCount === 0 || !emailSubject || !emailBody}
              className="w-full bg-[#C19A4A] text-black font-bold py-3 rounded-xl hover:bg-[#D4A854] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
              {emailSending ? (
                <><RefreshCw size={16} className="animate-spin" /> Sending...</>
              ) : (
                <><Send size={16} /> Send to {validCount} Recipient{validCount !== 1 ? 's' : ''}</>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCredits = () => (
    <div>
      <SectionTitle title="Credit Management" subtitle="View and adjust user credit balances"
        action={
          <div className="flex gap-2">
            <button onClick={() => exportToCSV(users.map(u => ({ Name:u.fullName, Email:u.email, Type:u.userType, Credits:u.credits })), 'ghonsi-credits.csv')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20">
              <Download size={14} /> CSV
            </button>
          </div>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={CreditCard}    label="Total Credits"   value={users.reduce((s,u) => s+(u.credits||0),0)} />
        <StatCard icon={Users}         label="With Credits"    value={users.filter(u=>(u.credits||0)>0).length} />
        <StatCard icon={TrendingUp}    label="Avg Per User"    value={users.length ? Math.round(users.reduce((s,u)=>s+(u.credits||0),0)/users.length) : 0} />
        <StatCard icon={AlertTriangle} label="Zero Balance"    value={users.filter(u=>(u.credits||0)===0).length} color="text-yellow-400" />
      </div>
      <div className="bg-[#0B1121] rounded-xl border border-gray-700/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700 bg-[#1A2332]">
                {['User','Type','Balance','Last Activity','Actions'].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((user, i) => (
                <tr key={i} className="border-b border-gray-800/50 hover:bg-[#1A2332]/50">
                  <td className="py-3 px-4">
                    <p className="text-sm font-medium text-white">{user.fullName}</p>
                    <p className="text-xs text-gray-400">{user.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-300 capitalize">{user.userType}</td>
                  <td className="py-3 px-4"><span className={`text-sm font-bold ${(user.credits||0)>0?'text-green-400':'text-gray-500'}`}>{user.credits||0}</span></td>
                  <td className="py-3 px-4 text-xs text-gray-400">{user.lastActivity}</td>
                  <td className="py-3 px-4">
                    <button onClick={() => setCreditUser(user)} className="px-3 py-1.5 text-xs rounded bg-[#C19A4A]/10 text-[#C19A4A] border border-[#C19A4A]/30 hover:bg-[#C19A4A]/20 flex items-center gap-1">
                      <Edit size={12}/> Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderSupport = () => (
    <div>
      <SectionTitle title="Support Queue" subtitle={`${messages.filter(m=>!m.resolved).length} open tickets`}
        action={
          <button onClick={() => exportToCSV(messages.map(m=>({ Name:m.sender_name||'', Email:m.sender_email||'', Message:m.message||'', Status:m.resolved?'Resolved':'Open', Date:new Date(m.created_at).toLocaleDateString() })), 'ghonsi-tickets.csv')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20">
            <Download size={14}/> CSV
          </button>
        }
      />
      <div className="flex gap-2 mb-5">
        {['All','Open','Resolved'].map(f => (
          <button key={f} onClick={() => setTicketFilter(f)}
            className={`px-3 py-2 rounded-lg text-xs font-medium ${ticketFilter===f ? 'bg-[#C19A4A] text-black' : 'bg-[#1A2332] text-gray-400 border border-gray-700'}`}>
            {f}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {filteredTickets.length === 0 ? (
          <div className="text-center py-12 text-gray-400"><MessageSquare size={40} className="mx-auto mb-3 opacity-30"/><p>No tickets found</p></div>
        ) : filteredTickets.map((ticket, i) => (
          <div key={i} className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-sm font-medium text-white">{ticket.sender_name||'Anonymous'}</span>
                  <span className={statusBadge(ticket.resolved?'resolved':'open')}>{ticket.resolved?'Resolved':'Open'}</span>
                  {ticket.type && <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">{ticket.type}</span>}
                </div>
                <p className="text-sm text-gray-300 mb-2 line-clamp-2">{ticket.message}</p>
                <p className="text-xs text-gray-500">{ticket.sender_email||'No email'} · {new Date(ticket.created_at).toLocaleDateString()}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => setSelectedTicket(ticket)} className="p-2 rounded bg-[#C19A4A]/10 text-[#C19A4A] hover:bg-[#C19A4A]/20"><Eye size={14}/></button>
                {!ticket.resolved && (
                  <button onClick={() => handleResolveTicket(ticket.id)} className="p-2 rounded bg-green-500/10 text-green-400 hover:bg-green-500/20"><CheckCircle size={14}/></button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderJobs = () => (
    <div>
      <SectionTitle title="Job Postings" subtitle={`${jobs.length} total posts`}
        action={
          <div className="flex gap-2">
            <button onClick={() => exportToCSV(jobs.map(j=>({ Title:j.title, Domain:j.domain||'', Status:j.status, Budget:`$${j.budget_min||0}–$${j.budget_max||0}`, Deadline:j.deadline||'', Applicants:(j.applicants||[]).length, Pinned:j.pinned?'Yes':'No' })), 'ghonsi-jobs.csv')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30">
              <Download size={14}/> CSV
            </button>
            <button onClick={() => setShowJobTypeModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#C19A4A] text-black rounded-lg text-sm font-semibold hover:bg-[#D4A854]">
              <Plus size={16}/> New Post
            </button>
          </div>
        }
      />
      <div className="space-y-3">
        {jobs.length === 0 ? (
          <div className="text-center py-12 text-gray-400"><Briefcase size={40} className="mx-auto mb-3 opacity-30"/><p>No job posts yet.</p></div>
        ) : jobs.map((job, i) => (
          <div key={i} className={`bg-[#1A2332] rounded-xl border p-4 ${job.pinned ? 'border-[#C19A4A]/50' : 'border-gray-700/50'} cursor-pointer hover:border-[#C19A4A]/70 transition-all`} onClick={() => handleViewJobDetails(job)}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  {job.pinned && <Pin size={12} className="text-[#C19A4A]"/>}
                  <h3 className="text-sm font-semibold text-white">{job.title}</h3>
                  <span className={statusBadge(job.status||'published')}>{job.status||'published'}</span>
                  {job.domain && <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">{job.domain}</span>}
                </div>
                <p className="text-xs text-gray-400 line-clamp-2 mb-2">{job.description}</p>
                <div className="flex gap-4 text-xs text-gray-500">
                  {(job.budget_min||job.budget_max) && <span>Budget: ${job.budget_min}–${job.budget_max}</span>}
                  {job.deadline && <span>Deadline: {new Date(job.deadline).toLocaleDateString()}</span>}
                  <span>Applicants: {job.applicantCount || 0}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => { setEditingJob(job); setJobForm({...job, skills: Array.isArray(job.skills) ? job.skills.join(', ') : (job.skills || '')}); setShowJobForm(true); }} className="p-1.5 rounded bg-blue-500/10 text-blue-400 hover:bg-blue-500/20" title="Edit"><Edit size={13}/></button>
                <button onClick={() => handleJobPin(job.id, !job.pinned)} className={`p-1.5 rounded ${job.pinned ? 'bg-[#C19A4A]/20 text-[#C19A4A]' : 'bg-gray-500/10 text-gray-400'}`} title="Pin"><Pin size={13}/></button>
                <button onClick={() => handleJobStatus(job.id, job.status==='published'?'unpublished':'published')} className="p-1.5 rounded bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20" title="Archive">{job.status==='published'?<Archive size={13}/>:<Check size={13}/>}</button>
                <button onClick={() => handleCloseJob(job.id)} className="p-1.5 rounded bg-orange-500/10 text-orange-400 hover:bg-orange-500/20" title="Close Job"><XOctagon size={13}/></button>
                <button onClick={() => handleDeleteJob(job.id)} className="p-1.5 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20" title="Delete"><Trash2 size={13}/></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderProofs = () => (
    <div>
      <SectionTitle title="Proof Records" subtitle={`${proofs.length} total records`}
        action={
          <div className="flex gap-2">
            <button onClick={() => exportToCSV(filteredProofs.map(p=>({ Name:p.proof_name||'', Type:p.proof_type||'', Status:p.status, User:p.user_id?.slice(0,8), OnChain:p.blockchain_tx||'No', Date:new Date(p.created_at).toLocaleDateString() })), 'ghonsi-proofs.csv')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30">
              <Download size={14}/> CSV
            </button>
          </div>
        }
      />
      <div className="flex gap-2 mb-5">
        {['All','Verified','Pending','Rejected'].map(f => (
          <button key={f} onClick={() => setProofFilter(f)}
            className={`px-3 py-2 rounded-lg text-xs font-medium ${proofFilter===f ? 'bg-[#C19A4A] text-black' : 'bg-[#1A2332] text-gray-400 border border-gray-700'}`}>
            {f}
          </button>
        ))}
      </div>
      <div className="bg-[#0B1121] rounded-xl border border-gray-700/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700 bg-[#1A2332]">
                {['Proof Name','Type','Status','User','On-chain','Date','Actions'].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredProofs.map((proof, i) => (
                <tr key={i} className="border-b border-gray-800/50 hover:bg-[#1A2332]/50">
                  <td className="py-3 px-4 text-sm text-white">{proof.proof_name||'N/A'}</td>
                  <td className="py-3 px-4 text-xs text-gray-300 capitalize">{proof.proof_type||'N/A'}</td>
                  <td className="py-3 px-4"><span className={statusBadge(proof.status)}>{proof.status}</span></td>
                  <td className="py-3 px-4 text-xs text-gray-400 font-mono">{proof.user_id?.slice(0,8)}...</td>
                  <td className="py-3 px-4">
                    {proof.blockchain_tx ? (
                      <a href={`https://solscan.io/tx/${proof.blockchain_tx}?cluster=devnet`} target="_blank" rel="noopener noreferrer" className="text-xs text-[#C19A4A] hover:underline font-mono">{proof.blockchain_tx.slice(0,8)}...</a>
                    ) : <span className="text-xs text-gray-600">Not anchored</span>}
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-400">{new Date(proof.created_at).toLocaleDateString()}</td>
                  <td className="py-3 px-4">
                    <button onClick={() => fetchProofDetails(proof.id)} className="p-1.5 rounded bg-[#C19A4A]/10 text-[#C19A4A] hover:bg-[#C19A4A]/20"><Eye size={14}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderAnnouncements = () => (
    <div>
      <SectionTitle title="Platform Announcements" subtitle="Send in-app announcements" />
      <div className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-6 max-w-2xl">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Title</label>
            <input value={announcement.title} onChange={e => setAnnouncement({...announcement,title:e.target.value})}
              placeholder="Announcement title" className="w-full bg-[#0B1121] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Message</label>
            <textarea value={announcement.message} onChange={e => setAnnouncement({...announcement,message:e.target.value})}
              rows={4} placeholder="Write your announcement..." className="w-full bg-[#0B1121] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Segment</label>
            <select value={announcement.segment} onChange={e => setAnnouncement({...announcement,segment:e.target.value})}
              className="w-full bg-[#0B1121] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]">
              <option value="all">All Users</option>
              <option value="talents">Talents Only</option>
              <option value="hirers">Hirers Only</option>
              <option value="inactive">Inactive Users</option>
            </select>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setActiveSection('bulk_email')}
              className="flex-1 bg-[#C19A4A] text-black font-bold py-3 rounded-lg hover:bg-[#D4A854] flex items-center justify-center gap-2">
              <Mail size={16}/> Send via Email (Bulk Email tab)
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderJobApplicants = () => {
    const filtered = allApplicants.filter(a => {
      if (!jobApplicantSearch) return true;
      const q = jobApplicantSearch.toLowerCase();
      return (
        (a.profiles?.display_name || '').toLowerCase().includes(q) ||
        (a.jobs?.title || '').toLowerCase().includes(q) ||
        (a.profiles?.profession || '').toLowerCase().includes(q)
      );
    });

    return (
      <div>
        <SectionTitle
          title="Job Applicants"
          subtitle={`${allApplicants.length} total application${allApplicants.length !== 1 ? 's' : ''} across all jobs`}
          action={
            <button
              onClick={() => exportToCSV(
                allApplicants.map(a => ({
                  Applicant: a.profiles?.display_name || 'Anonymous',
                  Profession: a.profiles?.profession || '',
                  Job: a.jobs?.title || 'Unknown',
                  Status: a.status || 'pending',
                  Resume: a.resume || '',
                  'Cover Letter': a.cover_letter || '',
                  Proposal: a.proposal || '',
                  Applied: new Date(a.created_at).toLocaleDateString(),
                })),
                'ghonsi-job-applicants.csv'
              )}
              className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20"
            >
              <Download size={14} /> CSV
            </button>
          }
        />

        {/* Search */}
        <div className="relative mb-5">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by applicant name, job title, or profession..."
            value={jobApplicantSearch}
            onChange={e => setJobApplicantSearch(e.target.value)}
            className="w-full bg-[#1A2332] border border-gray-700 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#C19A4A]"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <Users size={40} className="mx-auto mb-3 opacity-30" />
            <p>{allApplicants.length === 0 ? 'No applications yet.' : 'No results match your search.'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((applicant, i) => (
              <div key={applicant.id || i} className="bg-[#1A2332] rounded-xl border border-gray-700/50 p-5 hover:border-[#C19A4A]/40 transition-all">
                <div className="flex items-start gap-4">
                  {/* Avatar */}
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {applicant.profiles?.avatar_url ? (
                      <img src={applicant.profiles.avatar_url} alt={applicant.profiles.display_name} className="w-full h-full object-cover" />
                    ) : (
                      <Users size={20} className="text-white/40" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Name + status */}
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <div>
                        <p className="text-sm font-semibold text-white">{applicant.profiles?.display_name || 'Anonymous'}</p>
                        <p className="text-xs text-gray-400">{applicant.profiles?.profession || 'Professional'}</p>
                      </div>
                      <span className={statusBadge(applicant.status || 'pending')}>{applicant.status || 'pending'}</span>
                    </div>

                    {/* Job applied for */}
                    <p className="text-xs text-[#C19A4A] mb-3">
                      Applied for: <span className="font-medium">{applicant.jobs?.title || 'Unknown Position'}</span>
                      {applicant.jobs?.source === 'external' && (
                        <span className="ml-2 text-gray-500">(External)</span>
                      )}
                    </p>

                    {/* Application content */}
                    {(applicant.resume || applicant.cover_letter || applicant.proposal) && (
                      <div className="bg-[#0B1121] rounded-lg p-3 space-y-2 mb-3">
                        {applicant.proposal && (
                          <div>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-0.5">Proposal</p>
                            <p className="text-xs text-gray-300 line-clamp-2">{applicant.proposal}</p>
                          </div>
                        )}
                        {applicant.resume && (
                          <div>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-0.5">Resume</p>
                            <a href={applicant.resume} target="_blank" rel="noopener noreferrer" className="text-xs text-[#C19A4A] hover:underline">
                              📄 Download Resume
                            </a>
                          </div>
                        )}
                        {applicant.cover_letter && (
                          <div>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-0.5">Cover Letter</p>
                            <a href={applicant.cover_letter} target="_blank" rel="noopener noreferrer" className="text-xs text-[#C19A4A] hover:underline">
                              📄 Download Cover Letter
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    <p className="text-xs text-gray-600">Applied {new Date(applicant.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const sectionMap = {
    overview:      renderOverview,
    users:         renderUsers,
    credits:       renderCredits,
    support:       renderSupport,
    jobs:          renderJobs,
    job_applicants: renderJobApplicants,
    bulk_email:    renderBulkEmail,
    proofs:        renderProofs,
    revenue:       () => <ComingSoon title="Revenue & Subscriptions"/>,
    announcements: renderAnnouncements,
    analytics:     () => <ComingSoon title="Analytics & Platform Health"/>,
    config:        () => <ComingSoon title="Platform Configuration"/>,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1121] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-t-[#C19A4A] border-gray-700 rounded-full animate-spin mx-auto mb-3"/>
          <p className="text-gray-400 text-sm">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1121] text-white flex">

      {/* ── Sidebar ── */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0D1526] border-r border-gray-800 flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
        <div className="p-5 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <img src="/assets/ghonsi-proof-logos/transparent-png-logo/4.png" alt="Logo" className="h-8 w-auto"/>
            <div>
              <p className="text-sm font-bold text-white">Admin Panel</p>
              <p className="text-xs text-gray-500">Ghonsi Proof</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const badge = BADGE[item.priority];
            return (
              <button key={item.id} onClick={() => { setActiveSection(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${activeSection===item.id ? 'bg-[#C19A4A]/15 text-[#C19A4A] border border-[#C19A4A]/20' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
                <Icon size={16}/>
                <span className="flex-1 text-left">{item.label}</span>
                {badge && <span className="text-[10px] bg-gray-700 text-gray-400 px-1.5 py-0.5 rounded">{badge}</span>}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-gray-800">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-colors">
            <LogOut size={16}/> Logout
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)}/>}

      {/* ── Main ── */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 bg-[#0D1526] border-b border-gray-800 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5"><Menu size={20}/></button>
            <h1 className="text-base font-semibold text-white capitalize">{NAV_ITEMS.find(n=>n.id===activeSection)?.label}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={fetchAllData} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5" title="Refresh"><RefreshCw size={16}/></button>
            <div className="w-7 h-7 rounded-full bg-[#C19A4A]/20 border border-[#C19A4A]/30 flex items-center justify-center"><Shield size={14} className="text-[#C19A4A]"/></div>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 lg:p-8">{sectionMap[activeSection]?.()}</main>
      </div>

      {/* ── User Detail Modal ── */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedUser(null)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-gray-700 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-xl font-bold text-white">{selectedUser.fullName}</h2>
                <p className="text-sm text-gray-400">{selectedUser.email}</p>
                <div className="flex gap-2 mt-2">
                  <span className={statusBadge(selectedUser.status)}>{selectedUser.status}</span>
                  <span className="text-xs text-gray-400 capitalize">{selectedUser.userType}</span>
                </div>
              </div>
              <button onClick={() => setSelectedUser(null)} className="text-gray-400 hover:text-white"><X size={22}/></button>
            </div>
            <div className="grid grid-cols-2 gap-4 bg-[#1A2332] rounded-xl p-4 mb-4">
              {[['User ID',selectedUser.id],['Joined',selectedUser.dateJoined],['Last Active',selectedUser.lastActivity],['Credits',selectedUser.credits],['Onboarding',selectedUser.onboarding?'Complete':'Incomplete'],['Flagged',selectedUser.flagged?'Yes':'No']].map(([k,v]) => (
                <div key={k}><p className="text-xs text-gray-500 mb-0.5">{k}</p><p className="text-sm text-white">{v}</p></div>
              ))}
              {selectedUser.userType === 'hirer' && selectedUser.companyName && (
                <>
                  <div className="col-span-2 border-t border-gray-700/50 pt-3 mt-1">
                    <p className="text-xs text-[#C19A4A] font-semibold uppercase tracking-wide mb-3">Company Info</p>
                  </div>
                  {[['Company',selectedUser.companyName],['Website',selectedUser.website||'N/A'],['Company Size',selectedUser.companySize||'N/A'],['Location',selectedUser.location||'N/A'],['KYC Verified',selectedUser.kycVerified?'✓ Verified':'Not verified']].map(([k,v]) => (
                    <div key={k}><p className="text-xs text-gray-500 mb-0.5">{k}</p><p className={`text-sm ${k==='KYC Verified'&&selectedUser.kycVerified?'text-green-400':'text-white'}`}>{v}</p></div>
                  ))}
                </>
              )}
            </div>
            <div className="bg-[#1A2332] rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-3"><Shield size={16} className="text-[#C19A4A]"/><h3 className="font-semibold text-sm">Proof History</h3></div>
              {selectedUser.proofHistory?.length > 0 ? selectedUser.proofHistory.map((p,i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-gray-800/50 last:border-0">
                  <div>
                    <p className="text-xs font-mono text-gray-300">{p.proofId.slice(0,12)}...</p>
                    <p className="text-xs text-gray-500">{p.proofType} · {new Date(p.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={statusBadge(p.status)}>{p.status}</span>
                    <button onClick={() => fetchProofDetails(p.proofId)} className="p-1.5 rounded bg-[#C19A4A]/10 text-[#C19A4A]"><Eye size={12}/></button>
                  </div>
                </div>
              )) : <p className="text-sm text-gray-500">No proof history</p>}
            </div>
            <div className="flex gap-3 flex-wrap">
              <button onClick={() => { setCreditUser(selectedUser); setSelectedUser(null); }} className="flex-1 py-2.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/30 text-sm font-medium hover:bg-blue-500/20 min-w-[100px]">Adjust Credits</button>
              <button onClick={() => { handleFlagUser(selectedUser.userId, !selectedUser.flagged); setSelectedUser(null); }} className="flex-1 py-2.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/30 text-sm font-medium hover:bg-yellow-500/20 min-w-[100px]">{selectedUser.flagged?'Unflag':'Flag Account'}</button>
              <button onClick={() => { handleUserStatus(selectedUser.userId, selectedUser.status==='active'?'suspended':'active'); setSelectedUser(null); }} className={`flex-1 py-2.5 rounded-lg text-sm font-medium min-w-[100px] ${selectedUser.status==='suspended'?'bg-green-500/10 text-green-400 border border-green-500/30':'bg-red-500/10 text-red-400 border border-red-500/30'}`}>{selectedUser.status==='suspended'?'Activate':'Suspend'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Credit Modal ── */}
      {creditUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setCreditUser(null)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-md border border-gray-700 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5"><h2 className="text-lg font-bold text-white">Adjust Credits</h2><button onClick={() => setCreditUser(null)} className="text-gray-400 hover:text-white"><X size={20}/></button></div>
            <p className="text-sm text-gray-300 mb-1">{creditUser.fullName}</p>
            <p className="text-xs text-gray-500 mb-4">Current balance: <span className="text-white font-bold">{creditUser.credits}</span></p>
            <div className="space-y-3">
              <div><label className="block text-xs text-gray-400 mb-1.5">Amount (negative to remove)</label><input type="number" value={creditAmount} onChange={e => setCreditAmount(e.target.value)} placeholder="e.g. 50 or -20" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/></div>
              <div><label className="block text-xs text-gray-400 mb-1.5">Note (optional)</label><input type="text" value={creditNote} onChange={e => setCreditNote(e.target.value)} placeholder="Reason for adjustment" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/></div>
              <button onClick={handleCreditAdjust} className="w-full bg-[#C19A4A] text-black font-bold py-2.5 rounded-lg hover:bg-[#D4A854]">Apply Adjustment</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Ticket Modal ── */}
      {selectedTicket && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedTicket(null)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-lg border border-gray-700 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5"><div><h2 className="text-lg font-bold text-white">Support Ticket</h2><p className="text-xs text-gray-400 mt-0.5">{new Date(selectedTicket.created_at).toLocaleString()}</p></div><button onClick={() => setSelectedTicket(null)} className="text-gray-400 hover:text-white"><X size={20}/></button></div>
            <div className="bg-[#1A2332] rounded-xl p-4 mb-4">
              <div className="flex justify-between mb-3"><div><p className="text-sm font-medium text-white">{selectedTicket.sender_name||'Anonymous'}</p><p className="text-xs text-gray-400">{selectedTicket.sender_email}</p></div><span className={statusBadge(selectedTicket.resolved?'resolved':'open')}>{selectedTicket.resolved?'Resolved':'Open'}</span></div>
              <p className="text-sm text-gray-300 leading-relaxed">{selectedTicket.message}</p>
            </div>
            {!selectedTicket.resolved && (
              <button onClick={() => { handleResolveTicket(selectedTicket.id); setSelectedTicket(null); }} className="w-full bg-green-500 text-white font-bold py-2.5 rounded-lg hover:bg-green-600 flex items-center justify-center gap-2"><CheckCircle size={16}/> Mark as Resolved</button>
            )}
          </div>
        </div>
      )}

      {/* ── Job Type Selection Modal ── */}
      {showJobTypeModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowJobTypeModal(false)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-md border border-gray-700 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-bold text-white">Choose Job Type</h2>
              <button onClick={() => setShowJobTypeModal(false)} className="text-gray-400 hover:text-white">
                <X size={20}/>
              </button>
            </div>
            <p className="text-sm text-gray-400 mb-6">Select where this job should be posted:</p>
            <div className="grid grid-cols-1 gap-3">
              <button
                onClick={() => handleJobTypeSelection('ghonsi')}
                className="w-full p-4 rounded-xl border-2 border-[#C19A4A] bg-[#C19A4A]/10 hover:bg-[#C19A4A]/20 transition-all text-left"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-lg bg-[#C19A4A]/20 flex items-center justify-center">
                    <Briefcase size={20} className="text-[#C19A4A]" />
                  </div>
                  <h3 className="text-base font-bold text-white">Ghonsi Jobs</h3>
                </div>
                <p className="text-xs text-gray-400 ml-[52px]">
                  Admin-curated jobs posted by Ghonsi. These are featured positions.
                </p>
              </button>
              
              <button
                onClick={() => handleJobTypeSelection('external')}
                className="w-full p-4 rounded-xl border-2 border-gray-700 bg-[#1A2332] hover:border-[#C19A4A]/50 hover:bg-[#1A2332]/80 transition-all text-left"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Briefcase size={20} className="text-blue-400" />
                  </div>
                  <h3 className="text-base font-bold text-white">External Jobs</h3>
                </div>
                <p className="text-xs text-gray-400 ml-[52px]">
                  Jobs posted by hirers on the platform. These appear in regular listings.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Job Form Modal ── */}
      {showJobForm && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowJobForm(false)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-2xl border border-gray-700 max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-700 flex-shrink-0">
              <h2 className="text-lg font-bold text-white">{editingJob ? 'Edit Job Post' : 'Create Job Post'}</h2>
              <button onClick={() => setShowJobForm(false)} className="text-gray-400 hover:text-white"><X size={20}/></button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1 p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {/* Title */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-gray-400 mb-1.5">Job Title *</label>
                  <input value={jobForm.title} onChange={e => setJobForm({...jobForm, title:e.target.value})} placeholder="e.g. Senior Frontend Developer" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                </div>

                {/* Description */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-gray-400 mb-1.5">Description</label>
                  <textarea value={jobForm.description} onChange={e => setJobForm({...jobForm, description:e.target.value})} rows={3} placeholder="Job description..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                </div>

                {/* Requirements */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-gray-400 mb-1.5">Requirements</label>
                  <textarea value={jobForm.requirements} onChange={e => setJobForm({...jobForm, requirements:e.target.value})} rows={3} placeholder="Requirements..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                </div>

                {/* Skills */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-gray-400 mb-1.5">Skills (comma separated)</label>
                  <input value={jobForm.skills} onChange={e => setJobForm({...jobForm, skills:e.target.value})} placeholder="e.g. React, Node.js, Solidity" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                </div>

                {/* Benefits */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-gray-400 mb-1.5">Benefits / Perks</label>
                  <textarea value={jobForm.benefits} onChange={e => setJobForm({...jobForm, benefits:e.target.value})} rows={2} placeholder="e.g. Health insurance, remote work, equity..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                </div>

                {/* Experience Level */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Experience Level</label>
                  <select value={jobForm.experience_level} onChange={e => setJobForm({...jobForm, experience_level:e.target.value})} className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]">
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
                  <select value={jobForm.type} onChange={e => setJobForm({...jobForm, type:e.target.value})} className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]">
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
                  <select value={jobForm.location} onChange={e => setJobForm({...jobForm, location:e.target.value})} className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]">
                    <option value="">Select location type</option>
                    <option value="Remote">Remote</option>
                    <option value="On-site">On-site</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>

                {/* Specific Location */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Specific Location</label>
                  <input value={jobForm.specific_location} onChange={e => setJobForm({...jobForm, specific_location:e.target.value})} placeholder="e.g. Lagos, Nigeria" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                </div>

                {/* Domain */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Domain</label>
                  <input value={jobForm.domain} onChange={e => setJobForm({...jobForm, domain:e.target.value})} placeholder="e.g. Web3, Marketing, Design" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                </div>

                {/* Budget Min */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Min Budget</label>
                  <div className="flex items-center bg-[#1A2332] border border-gray-700 rounded-lg overflow-hidden">
                    <select value={jobCurrency} onChange={e => setJobCurrency(e.target.value)} className="bg-transparent border-r border-gray-700 px-2 py-2.5 text-[#C19A4A] outline-none font-semibold text-sm">
                      <option value="$">$</option>
                      <option value="₦">₦</option>
                    </select>
                    <input value={jobForm.budget_min} onChange={e => handleBudgetChange('budget_min', e.target.value)} placeholder="500" className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white outline-none"/>
                  </div>
                </div>

                {/* Budget Max */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Max Budget</label>
                  <div className="flex items-center bg-[#1A2332] border border-gray-700 rounded-lg overflow-hidden">
                    <div className="border-r border-gray-700 px-2 py-2.5 text-[#C19A4A] font-semibold text-sm">{jobCurrency}</div>
                    <input value={jobForm.budget_max} onChange={e => handleBudgetChange('budget_max', e.target.value)} placeholder="2000" className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white outline-none"/>
                  </div>
                </div>

                {/* Deadline */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Deadline</label>
                  <input type="date" value={jobForm.deadline} onChange={e => setJobForm({...jobForm, deadline:e.target.value})} className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Status</label>
                  <select value={jobForm.status} onChange={e => setJobForm({...jobForm, status:e.target.value})} className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]">
                    <option value="published">Published</option>
                    <option value="unpublished">Unpublished</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                {/* External Link — only for external jobs */}
                {jobTableType === 'external' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-gray-400 mb-1.5">Application Link *</label>
                    <input value={jobForm.link} onChange={e => setJobForm({...jobForm, link:e.target.value})} placeholder="https://company.com/apply" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                  </div>
                )}

                {/* Pinned */}
                <div className="sm:col-span-2 flex items-center gap-3">
                  <input type="checkbox" id="pinned" checked={jobForm.pinned} onChange={e => setJobForm({...jobForm, pinned:e.target.checked})} className="w-4 h-4 accent-[#C19A4A]"/>
                  <label htmlFor="pinned" className="text-sm text-gray-300">Pin above organic listings</label>
                </div>

                {/* ── Advanced Settings ── */}
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedJob(p => !p)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-[#1A2332] border border-gray-700 rounded-lg text-sm text-gray-300 hover:border-[#C19A4A]/50 transition-colors"
                  >
                    <span className="font-medium">Advanced Settings</span>
                    <ChevronDown size={16} className={`transition-transform ${showAdvancedJob ? 'rotate-180' : ''}`}/>
                  </button>
                </div>

                {showAdvancedJob && (
                  <>
                    {/* Number of Openings */}
                    <div>
                      <label className="block text-xs text-gray-400 mb-1.5">Number of Openings</label>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setJobForm(p => ({...p, openings: Math.max(1, (p.openings||1) - 1)}))} className="w-9 h-9 flex items-center justify-center bg-[#1A2332] border border-gray-700 rounded-lg text-white hover:border-[#C19A4A]/50 text-lg font-bold">−</button>
                        <input type="number" min="1" value={jobForm.openings} onChange={e => setJobForm({...jobForm, openings: Math.max(1, parseInt(e.target.value)||1)})} className="w-16 bg-[#1A2332] border border-gray-700 rounded-lg px-3 py-2 text-sm text-white text-center focus:outline-none focus:border-[#C19A4A]"/>
                        <button type="button" onClick={() => setJobForm(p => ({...p, openings: (p.openings||1) + 1}))} className="w-9 h-9 flex items-center justify-center bg-[#1A2332] border border-gray-700 rounded-lg text-white hover:border-[#C19A4A]/50 text-lg font-bold">+</button>
                      </div>
                    </div>

                    {/* Industry */}
                    <div>
                      <label className="block text-xs text-gray-400 mb-1.5">Industry</label>
                      <input value={jobForm.industry} onChange={e => setJobForm({...jobForm, industry:e.target.value})} placeholder="e.g. Fintech, E-commerce, SaaS" className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]"/>
                    </div>

                    {/* Company Size */}
                    <div>
                      <label className="block text-xs text-gray-400 mb-1.5">Company Size</label>
                      <select value={jobForm.company_size} onChange={e => setJobForm({...jobForm, company_size:e.target.value})} className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A]">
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
                      <textarea value={jobForm.about_role} onChange={e => setJobForm({...jobForm, about_role:e.target.value})} rows={3} placeholder="Provide context about the role, team, and day-to-day responsibilities..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                    </div>

                    {/* Success Metrics */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-gray-400 mb-1.5">What does success look like in the first 3–6 months?</label>
                      <textarea value={jobForm.success_metrics} onChange={e => setJobForm({...jobForm, success_metrics:e.target.value})} rows={3} placeholder="Describe key milestones and outcomes expected..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                    </div>

                    {/* Ideal Candidate */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-gray-400 mb-1.5">Ideal Candidate Summary</label>
                      <textarea value={jobForm.ideal_candidate} onChange={e => setJobForm({...jobForm, ideal_candidate:e.target.value})} rows={3} placeholder="Describe the ideal person for this role..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                    </div>

                    {/* Company Culture */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-gray-400 mb-1.5">Why Join Us / Company Culture</label>
                      <textarea value={jobForm.company_culture} onChange={e => setJobForm({...jobForm, company_culture:e.target.value})} rows={3} placeholder="Share what makes your company a great place to work..." className="w-full bg-[#1A2332] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#C19A4A] resize-none"/>
                    </div>
                  </>
                )}

              </div>
            </div>

            {/* Footer */}
            <div className="flex gap-3 p-6 border-t border-gray-700 flex-shrink-0">
              <button onClick={() => setShowJobForm(false)} className="flex-1 py-2.5 rounded-lg border border-gray-700 text-gray-300 text-sm font-medium hover:bg-white/5">Cancel</button>
              <button onClick={handleJobSubmit} className="flex-1 py-2.5 rounded-lg bg-[#C19A4A] text-black text-sm font-bold hover:bg-[#D4A854]">{editingJob ? 'Update Post' : 'Create Post'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Proof Detail Modal ── */}
      {selectedProofData && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedProofData(null)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-2xl border border-gray-700 p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5"><div><h2 className="text-lg font-bold text-white">System Match Details</h2><p className="text-sm text-gray-400">{selectedProofData.title}</p></div><button onClick={() => setSelectedProofData(null)} className="text-gray-400 hover:text-white"><X size={20}/></button></div>
            <div className="bg-[#1A2332] rounded-xl p-4 mb-4 flex justify-between items-center">
              <div><p className="text-sm font-semibold text-white">Verification Analysis</p><p className="text-xs text-gray-400">Timeline {selectedProofData.completedCount}</p></div>
              <div className="text-right"><p className="text-2xl font-bold text-green-400">{selectedProofData.verificationResult}</p><p className="text-xs text-green-400">Fields Verified</p></div>
            </div>
            {selectedProofData.txHash && (
              <div className="bg-[#1A2332] rounded-xl p-3 mb-4"><p className="text-xs text-gray-400 mb-1">On-chain Transaction</p><a href={`https://solscan.io/tx/${selectedProofData.txHash}?cluster=devnet`} target="_blank" rel="noopener noreferrer" className="text-xs text-[#C19A4A] hover:underline font-mono break-all">{selectedProofData.txHash}</a></div>
            )}
            <div className="bg-[#1A2332] rounded-xl overflow-hidden"><div className="overflow-x-auto"><table className="w-full"><thead><tr className="border-b border-gray-700">{['Event','Type','Timestamp','Status'].map(h => <th key={h} className="text-left py-2 px-3 text-xs text-gray-400 uppercase">{h}</th>)}</tr></thead><tbody>{selectedProofData.fields.map((f,i) => (<tr key={i} className="border-b border-gray-800/50"><td className="py-2.5 px-3 text-xs text-gray-300">{f.eventType}</td><td className="py-2.5 px-3 text-xs text-gray-400">{f.proofType}</td><td className="py-2.5 px-3 text-xs text-gray-500">{f.timestamp}</td><td className="py-2.5 px-3">{f.status==='successful'&&<span className="text-green-400 text-xs flex items-center gap-1"><CheckCircle size={12}/>OK</span>}{f.status==='pending'&&<span className="text-yellow-400 text-xs flex items-center gap-1"><Clock size={12}/>Pending</span>}{f.status==='failed'&&<span className="text-red-400 text-xs flex items-center gap-1"><XCircle size={12}/>Failed</span>}</td></tr>))}</tbody></table></div></div>
          </div>
        </div>
      )}

      {/* ── Job Detail Modal with Hirer Profile ── */}
      {selectedJob && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedJob(null)}>
          <div className="bg-[#0D1526] rounded-2xl w-full max-w-3xl border border-gray-700 p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5">
              <div>
                <h2 className="text-xl font-bold text-white">{selectedJob.title}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className={statusBadge(selectedJob.status||'published')}>{selectedJob.status||'published'}</span>
                  {selectedJob.domain && <span className="text-xs text-gray-400 bg-gray-800 px-2 py-0.5 rounded">{selectedJob.domain}</span>}
                </div>
              </div>
              <button onClick={() => setSelectedJob(null)} className="text-gray-400 hover:text-white"><X size={22}/></button>
            </div>

            {/* Job Details */}
            <div className="bg-[#1A2332] rounded-xl p-4 mb-4">
              <h3 className="text-sm font-semibold text-[#C19A4A] mb-3">Job Details</h3>
              <div className="space-y-2">
                {selectedJob.description && <div><p className="text-xs text-gray-400">Description</p><p className="text-sm text-white">{selectedJob.description}</p></div>}
                {selectedJob.requirements && <div><p className="text-xs text-gray-400 mt-2">Requirements</p><p className="text-sm text-white">{selectedJob.requirements}</p></div>}
                <div className="grid grid-cols-2 gap-3 mt-3">
                  {(selectedJob.budget_min || selectedJob.budget_max) && <div><p className="text-xs text-gray-400">Budget</p><p className="text-sm text-white">${selectedJob.budget_min} - ${selectedJob.budget_max}</p></div>}
                  {selectedJob.deadline && <div><p className="text-xs text-gray-400">Deadline</p><p className="text-sm text-white">{new Date(selectedJob.deadline).toLocaleDateString()}</p></div>}
                  <div><p className="text-xs text-gray-400">Applicants</p><p className="text-sm text-white">{selectedJob.applicantCount || 0}</p></div>
                  <div><p className="text-xs text-gray-400">Pinned</p><p className="text-sm text-white">{selectedJob.pinned ? 'Yes' : 'No'}</p></div>
                </div>
              </div>
            </div>

            {/* Hirer Profile */}
            {selectedJobHirer && (
              <div className="bg-[#1A2332] rounded-xl p-4">
                <h3 className="text-sm font-semibold text-[#C19A4A] mb-3">Posted By</h3>
                <div className="flex items-start gap-4 mb-4">
                  {selectedJobHirer.company_logo_url ? (
                    <img src={selectedJobHirer.company_logo_url} alt={selectedJobHirer.company_name} className="w-16 h-16 rounded-lg object-cover border border-gray-700" />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-[#C19A4A]/10 flex items-center justify-center text-[#C19A4A] font-bold text-xl border border-gray-700">
                      {selectedJobHirer.company_name?.substring(0, 2).toUpperCase() || 'CO'}
                    </div>
                  )}
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-white">{selectedJobHirer.company_name || 'Company'}</h4>
                    {selectedJobHirer.company_size && <p className="text-xs text-gray-400">{selectedJobHirer.company_size}</p>}
                    {selectedJobHirer.location && <p className="text-xs text-gray-400">{selectedJobHirer.location}</p>}
                    {selectedJobHirer.website && <a href={selectedJobHirer.website} target="_blank" rel="noopener noreferrer" className="text-xs text-[#C19A4A] hover:underline">{selectedJobHirer.website}</a>}
                  </div>
                  {selectedJobHirer.kyc_verified && (
                    <div className="px-2 py-1 bg-green-500/10 border border-green-500/30 rounded text-xs text-green-400">✓ KYC Verified</div>
                  )}
                </div>
                {selectedJobHirer.description && (
                  <div className="mb-3">
                    <p className="text-xs text-gray-400 mb-1">About Company</p>
                    <p className="text-sm text-gray-300">{selectedJobHirer.description}</p>
                  </div>
                )}
                {selectedJobHirer.skills && selectedJobHirer.skills.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs text-gray-400 mb-2">Looking for Skills</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedJobHirer.skills.map((skill, idx) => (
                        <span key={idx} className="px-2 py-1 bg-[#C19A4A]/10 border border-[#C19A4A]/30 rounded text-xs text-[#C19A4A]">{skill}</span>
                      ))}
                    </div>
                  </div>
                )}
                {selectedJobHirer.engagement_types && selectedJobHirer.engagement_types.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-400 mb-2">Engagement Types</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedJobHirer.engagement_types.map((type, idx) => (
                        <span key={idx} className="px-2 py-1 bg-blue-500/10 border border-blue-500/30 rounded text-xs text-blue-400">{type}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {!selectedJobHirer && selectedJob.user_id && (
              <div className="bg-[#1A2332] rounded-xl p-4 text-center text-gray-400 text-sm">
                No hirer profile found for this job
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
