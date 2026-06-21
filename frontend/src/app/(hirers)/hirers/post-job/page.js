'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getCurrentUser } from '@/utils/supabaseAuth';
import { supabase } from '@/lib/supabaseClient';
import JobForm from '@/components/professionals/JobForm';

function PostJobPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await getCurrentUser();
        if (!user) {
          router.push('/login');
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('user_type')
          .eq('user_id', user.id)
          .single();

        if (profile?.user_type !== 'hirer') {
          router.push('/');
          return;
        }

        setLoading(false);
      } catch (error) {
        console.error('Auth check error:', error);
        router.push('/login');
      }
    };

    checkAuth();
  }, [router]);

  const handleCreateJob = async (jobData) => {
    setSubmitting(true);
    setError('');
    setSuccess(false);

    try {
      const user = await getCurrentUser();
      if (!user) {
        throw new Error('You must be logged in to post a job');
      }

      const { error: insertError } = await supabase
        .from('ghonsi_jobs')
        .insert([
          {
            user_id: user.id,
            title: jobData.title,
            company: jobData.company,
            location: jobData.location,
            type: jobData.type,
            salary: jobData.salary || null,
            description: jobData.description,
            requirements: jobData.requirements || null,
            tags: jobData.tags || [],
            remote: jobData.remote,
            status: 'active',
          },
        ]);

      if (insertError) throw insertError;

      setSuccess(true);
      setTimeout(() => {
        router.push('/hirers/dashboard');
      }, 2000);
    } catch (error) {
      console.error('Error creating job:', error);
      setError(error.message || 'Failed to create job. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0F1B] [background-image:radial-gradient(ellipse_80%_40%_at_50%_0%,#C19A4A1A_0%,transparent_100%),radial-gradient(ellipse_60%_30%_at_90%_100%,#C19A4A12_0%,transparent_100%)] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#C19A4A]"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F1B] [background-image:radial-gradient(ellipse_80%_40%_at_50%_0%,#C19A4A1A_0%,transparent_100%),radial-gradient(ellipse_60%_30%_at_90%_100%,#C19A4A12_0%,transparent_100%)] text-white">
      <div className="max-w-4xl mx-auto px-5 py-8">
        <button
          onClick={() => router.push('/hirers/dashboard')}
          className="inline-flex items-center text-[#C19A4A] text-sm mb-6 hover:underline gap-1 mt-[115px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div className="bg-[#111625] rounded-2xl p-8 border border-[#C19A4A]/20">
          <h1 className="text-3xl font-bold font-[Inter] mb-2">Post a Job</h1>
          <p className="text-gray-400 text-sm mb-8">
            Fill out the details below to create a new job posting
          </p>

          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-500/20 border border-red-500/30 text-red-400 text-sm">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 rounded-lg bg-green-500/20 border border-green-500/30 text-green-400 text-sm">
              Job posted successfully! Redirecting to dashboard...
            </div>
          )}

          <div className={submitting ? 'opacity-50 pointer-events-none' : ''}>
            <JobForm onCreate={handleCreateJob} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default PostJobPage;
