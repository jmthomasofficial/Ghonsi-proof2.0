'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState('Processing authentication...');

  const roleParam = (() => {
    const raw = searchParams?.get?.('role');
    if (!raw) return null;
    const normalized = String(raw).toLowerCase().trim();
    if (normalized === 'talent') return 'talent';
    if (normalized === 'hirer') return 'hirer';
    return null;
  })();

  const handleAuthCallback = useCallback(async () => {
    try {
      // Get the current session (works for both magic link and Google OAuth)
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Auth callback error:', error);
        setStatus('❌ Authentication failed: ' + error.message);
        setTimeout(() => router.push('/login'), 3000);
        return;
      }

      if (!session) {
        setStatus('⚠️ No session found. Redirecting to login...');
        setTimeout(() => router.push('/login'), 2000);
        return;
      }

      // User is authenticated - create/update user record
      console.log('User authenticated:', session.user.email);
      setStatus('✅ Authentication successful! Setting up your account...');

      // Ensure user row exists (handles both magic link and Google sign-in)
      const { error: upsertError } = await supabase
        .from('users')
        .upsert(
          {
            id: session.user.id,
            email: session.user.email,
          },
          { onConflict: 'id' }
        );

      if (upsertError) {
        console.error('Error creating user record:', upsertError);
      }

      // Determine role for routing:
      // - Required by task: onboarding chain depends on /login?role=talent OR /login?role=hirer
      // - If role isn't present, fall back to profiles.user_type as a safe default
      let resolvedRole = roleParam;

      const { data: profileRow, error: profileError } = await supabase
        .from('profiles')
        .select('id, user_type')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (profileError) {
        console.error('Error checking profile:', profileError);
      }

      if (!resolvedRole && profileRow?.user_type) {
        if (profileRow.user_type === 'hirer') resolvedRole = 'hirer';
        if (profileRow.user_type === 'professional' || profileRow.user_type === 'talent') resolvedRole = 'talent';
      }

      setStatus('✅ Redirecting...');

      setTimeout(async () => {
        // Talent chain:
        // /login?role=talent → after auth, check domain_questions_professionals by user_id
        // No record → /professionals/create-profile
        // Record exists → /professionals/dashboard
        if (resolvedRole === 'talent') {
          const { data: domainRow } = await supabase
            .from('domain_questions_professionals')
            .select('user_id')
            .eq('user_id', session.user.id)
            .maybeSingle();

          if (!domainRow) router.push('/professionals/create-profile');
          else router.push('/professionals/dashboard');
          return;
        }

        // Hirer chain:
        // /login?role=hirer → after auth, check domain_questions_hirers by user_id
        // No record → /hirers/create-profile
        // Record exists → /hirers/dashboard
        if (resolvedRole === 'hirer') {
          const { data: domainRow } = await supabase
            .from('domain_questions_hirers')
            .select('user_id')
            .eq('user_id', session.user.id)
            .maybeSingle();

          if (!domainRow) router.push('/hirers/create-profile');
          else router.push('/hirers/dashboard');
          return;
        }

        // Fallback
        router.push('/login');
      }, 700);
    } catch (error) {
      console.error('Unexpected error:', error);
      setStatus('❌ An error occurred. Redirecting to login...');
      setTimeout(() => router.push('/login'), 3000);
    }
  }, [router, roleParam]);

  useEffect(() => {
    handleAuthCallback();
  }, [handleAuthCallback]);

  return (
    <div className="min-h-screen bg-[#0B0F1B] flex items-center justify-center px-4">
      <div className="bg-[#151925] rounded-2xl p-8 max-w-md w-full border border-white/10 text-center">
        <div className="mb-6">
          {status.includes('✅') ? (
            <div className="text-6xl mb-4">✅</div>
          ) : status.includes('❌') ? (
            <div className="text-6xl mb-4">❌</div>
          ) : status.includes('⚠️') ? (
            <div className="text-6xl mb-4">⚠️</div>
          ) : (
            <div className="w-16 h-16 border-4 border-[#C19A4A] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          )}
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Authentication</h1>
        <p className="text-gray-400">{status}</p>
      </div>
    </div>
  );
}

export default function AuthCallback() {
  return (
    <Suspense 
      fallback={
        <div className="min-h-screen bg-[#0B0F1B] flex items-center justify-center px-4">
          <div className="bg-[#151925] rounded-2xl p-8 max-w-md w-full border border-white/10 text-center">
            <div className="mb-6">
              <div className="w-16 h-16 border-4 border-[#C19A4A] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Authentication</h1>
            <p className="text-gray-400">Loading parameters...</p>
          </div>
        </div>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  );
}