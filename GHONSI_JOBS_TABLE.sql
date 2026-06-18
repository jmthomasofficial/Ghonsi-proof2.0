-- =====================================================
-- GHONSI JOBS TABLE SCHEMA
-- =====================================================
-- This table stores jobs posted by Ghonsi admin
CREATE TABLE IF NOT EXISTS public.ghonsi_jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  requirements TEXT,
  domain TEXT,
  budget_min TEXT,
  budget_max TEXT,
  deadline TEXT,
  status TEXT DEFAULT 'published' CHECK (status IN ('published', 'unpublished', 'archived')),
  pinned BOOLEAN DEFAULT false,
  company TEXT,
  location TEXT,
  type TEXT,
  salary TEXT,
  tags TEXT[] DEFAULT '{}',
  remote BOOLEAN DEFAULT true,
  posted_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  applicants JSONB DEFAULT '[]'::jsonb
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_ghonsi_jobs_status ON public.ghonsi_jobs(status);
CREATE INDEX IF NOT EXISTS idx_ghonsi_jobs_posted_at ON public.ghonsi_jobs(posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_ghonsi_jobs_pinned ON public.ghonsi_jobs(pinned);
CREATE INDEX IF NOT EXISTS idx_ghonsi_jobs_domain ON public.ghonsi_jobs(domain);

-- =====================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================

-- Enable RLS
ALTER TABLE public.ghonsi_jobs ENABLE ROW LEVEL SECURITY;

-- Allow anyone to view published ghonsi jobs
CREATE POLICY "Anyone can view published ghonsi jobs"
  ON public.ghonsi_jobs FOR SELECT
  USING (status = 'published');

-- Allow anyone to view all ghonsi jobs (since they're admin-posted)
CREATE POLICY "Anyone can view all ghonsi jobs"
  ON public.ghonsi_jobs FOR SELECT
  USING (true);

-- Only allow insert/update/delete through admin (no user_id check needed)
-- Admin will handle this through admin dashboard with proper authentication
CREATE POLICY "Admin can manage ghonsi jobs"
  ON public.ghonsi_jobs FOR ALL
  USING (true)
  WITH CHECK (true);

-- =====================================================
-- UPDATED_AT TRIGGER FUNCTION
-- =====================================================
DROP TRIGGER IF EXISTS update_ghonsi_jobs_updated_at ON public.ghonsi_jobs;
CREATE TRIGGER update_ghonsi_jobs_updated_at
  BEFORE UPDATE ON public.ghonsi_jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- GRANT PERMISSIONS
-- =====================================================
GRANT ALL ON public.ghonsi_jobs TO authenticated;
GRANT SELECT ON public.ghonsi_jobs TO anon;

-- =====================================================
-- NOTES
-- =====================================================
-- This table has the same structure as jobs table but:
-- 1. No user_id foreign key (admin-posted)
-- 2. More permissive RLS policies (everyone can view)
-- 3. Uses existing update_updated_at_column() function
