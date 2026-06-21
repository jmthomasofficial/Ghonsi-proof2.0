import { supabase } from '@/lib/supabaseClient';

/**
 * Hirer Profile Management API
 */

/**
 * Fetches hirer profile for the logged-in user
 */
export const getHirerProfile = async (userId) => {
  const { data, error } = await supabase
    .from('hirer_profiles')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
};

/**
 * Create or update a hirer profile
 */
export const createHirerProfile = async (profileData) => {
  let userId = null;

  // Try Supabase auth session first
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      userId = user.id;
    }
  } catch {
    // no Supabase session — wallet user
  }

  // Fall back to profileData for wallet users
  if (!userId) {
    userId = profileData.user_id;
    if (!userId) throw new Error('User not authenticated — no user ID found');
  }

  // Use upsert with onConflict: user_id
  const { data, error } = await supabase
    .from('hirer_profiles')
    .upsert(
      {
        user_id: userId,
        ...profileData,
        created_at: profileData.created_at || new Date().toISOString(),
      },
      { onConflict: 'user_id', ignoreDuplicates: false }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Update hirer profile
 */
export const updateHirerProfile = async (userId, updates) => {
  const { data, error } = await supabase
    .from('hirer_profiles')
    .update(updates)
    .eq('user_id', userId)
    .select();
  if (error) throw error;
  return data[0];
};

/**
 * Check if hirer profile exists
 */
export const hirerProfileExists = async (userId) => {
  const { data } = await supabase
    .from('hirer_profiles')
    .select('id')
    .eq('user_id', userId)
    .single();
  return !!data;
};

/**
 * Get hirer's job postings
 */
export const getHirerJobs = async (userId) => {
  try {
    // Fetch from external_jobs
    const { data: externalJobs, error: extError } = await supabase
      .from('external_jobs')
      .select('*')
      .eq('user_id', userId)
      .order('posted_at', { ascending: false });

    if (extError) {
      console.warn('external_jobs table error:', extError.message);
    }
    
    // Fetch from ghonsi_jobs (if hirer is also admin)
    const { data: ghonsiJobs, error: ghonsiError } = await supabase
      .from('ghonsi_jobs')
      .select('*')
      .eq('user_id', userId)
      .order('posted_at', { ascending: false });

    if (ghonsiError) {
      console.warn('ghonsi_jobs table error:', ghonsiError.message);
    }
    
    // Combine and sort by posted_at
    const allJobs = [...(externalJobs || []), ...(ghonsiJobs || [])];
    allJobs.sort((a, b) => new Date(b.posted_at || b.created_at) - new Date(a.posted_at || a.created_at));
    
    return allJobs;
  } catch (err) {
    console.warn('Error fetching jobs:', err);
    return [];
  }
};

/**
 * Get applicants for hirer's jobs
 */
export const getHirerApplicants = async (userId) => {
  try {
    console.log('🔍 Fetching applicants for hirer:', userId);
    
    // Get external jobs (hirer-posted jobs)
    const { data: externalJobs, error: extJobsError } = await supabase
      .from('external_jobs')
      .select('id, title')
      .eq('user_id', userId);
    
    if (extJobsError) {
      console.error('❌ Error fetching external jobs:', extJobsError);
    }
    
    // Get ghonsi jobs (if hirer is also admin)
    const { data: ghonsiJobs, error: ghonsiJobsError } = await supabase
      .from('ghonsi_jobs')
      .select('id, title')
      .eq('user_id', userId);
    
    if (ghonsiJobsError) {
      console.error('❌ Error fetching ghonsi jobs:', ghonsiJobsError);
    }
    
    const externalJobIds = externalJobs?.map(job => job.id) || [];
    const ghonsiJobIds = ghonsiJobs?.map(job => job.id) || [];
    
    console.log('✅ External jobs:', externalJobIds.length, 'Ghonsi jobs:', ghonsiJobIds.length);
    
    if (externalJobIds.length === 0 && ghonsiJobIds.length === 0) {
      console.log('⚠️ No jobs found for hirer');
      return [];
    }
    
    // Fetch applications for external jobs
    let externalApplications = [];
    if (externalJobIds.length > 0) {
      const { data, error } = await supabase
        .from('job_applications')
        .select('*')
        .in('job_id', externalJobIds)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('❌ Error fetching external job applications:', error);
      } else {
        externalApplications = data || [];
      }
    }
    
    // Fetch applications for ghonsi jobs
    let ghonsiApplications = [];
    if (ghonsiJobIds.length > 0) {
      const { data, error } = await supabase
        .from('job_applications')
        .select('*')
        .in('ghonsi_job_id', ghonsiJobIds)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('❌ Error fetching ghonsi job applications:', error);
      } else {
        ghonsiApplications = data || [];
      }
    }
    
    const allApplications = [...externalApplications, ...ghonsiApplications];
    console.log('✅ Total applications found:', allApplications.length);
    
    if (allApplications.length === 0) {
      return [];
    }
    
    // Enrich applications with job and profile details
    const enrichedApplications = await Promise.all(
      allApplications.map(async (app) => {
        let job = null;
        
        // Fetch job details based on which field is populated
        if (app.job_id) {
          const { data } = await supabase
            .from('external_jobs')
            .select('id, title, company, location, type')
            .eq('id', app.job_id)
            .single();
          job = data;
        } else if (app.ghonsi_job_id) {
          const { data } = await supabase
            .from('ghonsi_jobs')
            .select('id, title, company, location, type')
            .eq('id', app.ghonsi_job_id)
            .single();
          job = data;
        }
        
        // Fetch profile details
        const { data: profile } = await supabase
          .from('profiles')
          .select('user_id, display_name, profession, avatar_url, social_links, bio')
          .eq('user_id', app.user_id)
          .single();
        
        return {
          ...app,
          jobs: job,
          profiles: profile
        };
      })
    );
    
    // Sort by created_at descending
    enrichedApplications.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    console.log('✅ Enriched applications:', enrichedApplications.length);
    return enrichedApplications;
  } catch (err) {
    console.error('❌ Error in getHirerApplicants:', err);
    return [];
  }
};
