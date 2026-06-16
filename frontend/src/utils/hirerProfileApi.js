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
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('jobs table error:', error.message);
      return [];
    }
    return data || [];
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
    
    // First, get all jobs for this hirer
    const { data: hirerJobs, error: jobsError } = await supabase
      .from('jobs')
      .select('id, title')
      .eq('user_id', userId);
    
    if (jobsError) {
      console.error('❌ Error fetching hirer jobs:', jobsError);
      return [];
    }
    
    console.log('✅ Hirer jobs found:', hirerJobs?.length || 0, hirerJobs);
    
    if (!hirerJobs || hirerJobs.length === 0) {
      console.log('⚠️ No jobs found for hirer');
      return [];
    }
    
    const jobIds = hirerJobs.map(job => job.id);
    console.log('📋 Job IDs:', jobIds);
    
    // Fetch applications for these jobs
    const { data: applications, error: appsError } = await supabase
      .from('job_applications')
      .select('*')
      .in('job_id', jobIds)
      .order('created_at', { ascending: false });
    
    if (appsError) {
      console.error('❌ Error fetching applications:', appsError);
      return [];
    }
    
    console.log('✅ Raw applications found:', applications?.length || 0, applications);
    
    if (!applications || applications.length === 0) {
      return [];
    }
    
    // Manually fetch job details and profile details for each application
    const enrichedApplications = await Promise.all(
      applications.map(async (app) => {
        // Fetch job details
        const { data: job } = await supabase
          .from('jobs')
          .select('id, title, company, location, type')
          .eq('id', app.job_id)
          .single();
        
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
    
    console.log('✅ Enriched applications:', enrichedApplications?.length || 0);
    console.log('📄 Applications data:', enrichedApplications);
    
    return enrichedApplications || [];
  } catch (err) {
    console.error('❌ Error in getHirerApplicants:', err);
    return [];
  }
};
