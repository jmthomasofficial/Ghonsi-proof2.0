import { supabase } from '@/lib/supabaseClient';

/*
  Job service with Supabase backend.
*/

export async function fetchJobs() {
  try {
    const { data, error } = await supabase
      .from('external_jobs')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Error fetching jobs:', err);
    return [];
  }
}

export async function createJob(job) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('User not authenticated');

    const { data, error } = await supabase
      .from('external_jobs')
      .insert([{
        user_id: user.id,
        title: job.title,
        company: job.company,
        location: job.location || 'Remote',
        type: job.type || 'Full-time',
        salary: job.salary,
        description: job.description,
        requirements: job.requirements,
        tags: job.tags || [],
        remote: job.remote !== undefined ? job.remote : true,
        status: 'active'
      }])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Error creating job:', err);
    throw err;
  }
}

export async function applyToJob(jobId, applicant, isGhonsiJob = false) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('User not authenticated');

    const applicationData = {
      user_id: user.id,
      status: 'pending',
      cover_letter: applicant.coverLetter || null,
      resume: applicant.resume || null,
      proposal: applicant.proposal || null,
      profile: applicant.profile || null
    };

    // Apply to the appropriate job table
    if (isGhonsiJob) {
      applicationData.ghonsi_job_id = jobId;
    } else {
      applicationData.job_id = jobId;
    }

    const { data, error } = await supabase
      .from('job_applications')
      .insert([applicationData])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Error applying to job:', err);
    throw err;
  }
}

export async function getApplicants(jobId, isGhonsiJob = false) {
  try {
    let query = supabase
      .from('job_applications')
      .select(`
        *,
        profiles(display_name, profession, avatar_url, social_links)
      `);

    if (isGhonsiJob) {
      query = query.eq('ghonsi_job_id', jobId);
    } else {
      query = query.eq('job_id', jobId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Error fetching applicants:', err);
    return [];
  }
}

export async function updateApplicantStatus(jobId, applicantId, status) {
  try {
    const { data, error } = await supabase
      .from('job_applications')
      .update({ status })
      .eq('id', applicantId)
      .eq('job_id', jobId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Error updating applicant status:', err);
    throw err;
  }
}

export async function aiMatch(jobId) {
  try {
    // Get job details
    const { data: job, error: jobError } = await supabase
      .from('external_jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError) throw jobError;

    // Get applicants
    const applicants = await getApplicants(jobId);

    // Simple heuristic scoring
    const reqText = ((job.requirements || '') + ' ' + (job.description || '')).toLowerCase();
    const keywords = (job.tags || []).concat((job.requirements || '').split(/[,\n]/)).map(s => s.trim()).filter(Boolean);
    
    const results = applicants.map(a => {
      const text = ((a.cover_letter || '') + ' ' + (a.profiles?.profession || '')).toLowerCase();
      let score = 0;
      keywords.forEach(k => {
        if (!k) return;
        if (text.includes(k.toLowerCase())) score += 10;
      });
      if (a.resume || a.profile) score += 10;
      score = Math.min(100, Math.round((score / (Math.max(1, keywords.length) * 10)) * 100));
      return { 
        applicantId: a.id, 
        score, 
        reasons: `Matched keywords: ${keywords.filter(k => text.includes(k.toLowerCase())).join(', ')}` 
      };
    });
    
    return results;
  } catch (err) {
    console.error('Error in AI match:', err);
    return [];
  }
}

export default {
  fetchJobs,
  createJob,
  applyToJob,
  getApplicants,
  updateApplicantStatus,
  aiMatch
};
