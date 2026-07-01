'use client';
import { useEffect, useState, Suspense, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

function RoleProtectedRouteInner({ children, allowedRole }) {
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const checkAuthAndRole = useCallback(async () => {
    // Prefer localStorage (wallet login writes here) to avoid immediate /login bounce
    const localUserId = localStorage.getItem('user_id');
    const localSessionToken = localStorage.getItem('session_token');
    const hasLocalWalletSession = Boolean(localUserId && localSessionToken);

    try {
      const viewingUserId = searchParams?.get?.('id');
      if (viewingUserId && pathname === '/professionals/portfolio') {
        setIsAuthenticated(true);
        setUserRole('professional');
        setLoading(false);
        return;
      }

      let userId = null;

      // 1) wallet/local first
      if (hasLocalWalletSession) {
        userId = localUserId;
      } else {
        // 2) supabase session
        const { data: { session } } = await supabase.auth.getSession();
        userId = session ? session.user.id : null;
      }

      if (!userId) {
        setIsAuthenticated(false);
        setUserRole(null);
        setLoading(false);
        return;
      }

      // Fetch role from profiles table
      const { data: profileData } = await supabase
        .from('profiles')
        .select('user_type')
        .eq('user_id', userId)
        .maybeSingle();

      // If user just completed onboarding, profile row might not be ready yet.
      // Allow a short retry window (prevents redirect-back-to-login due to timing).
      if (!profileData?.user_type && hasLocalWalletSession) {
        await new Promise((r) => setTimeout(r, 800));
        const { data: retryProfileData } = await supabase
          .from('profiles')
          .select('user_type')
          .eq('user_id', userId)
          .maybeSingle();

        if (retryProfileData?.user_type) {
          setIsAuthenticated(true);
          setUserRole(retryProfileData.user_type);
          setLoading(false);
          return;
        }
      }

      if (profileData?.user_type) {
        setIsAuthenticated(true);
        setUserRole(profileData.user_type);
      } else {
        // No profile row -> treat as not fully onboarded; send to role selection
        setIsAuthenticated(false);
        setUserRole(null);
      }
    } catch (error) {
      setIsAuthenticated(false);
      setUserRole(null);
    } finally {
      setLoading(false);
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    let isMounted = true;

    // Wrap to respect mount state
    const guardedCheck = async () => {
      if (!isMounted) return;
      setLoading(true);
      await checkAuthAndRole();
    };

    // initial check
    guardedCheck();

    // Supabase listener (covers OAuth/magic link flows)
    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      if (isMounted) guardedCheck();
    });

    // Wallet/localStorage sessions: respond to storage changes
    const onStorage = (e) => {
      if (!isMounted) return;
      if (!e?.key) return;
      if (e.key === 'user_id' || e.key === 'session_token') {
        guardedCheck();
      }
    };

    window.addEventListener('storage', onStorage);

    // One-time short retry to cover "same-tab timing" between setting localStorage and first protected render
    const t = setTimeout(() => {
      if (!isMounted) return;
      const localUserId = localStorage.getItem('user_id');
      const localSessionToken = localStorage.getItem('session_token');
      if (localUserId && localSessionToken) {
        guardedCheck();
      }
    }, 1200);

    return () => {
      isMounted = false;
      window.removeEventListener('storage', onStorage);
      clearTimeout(t);
      authListener?.subscription?.unsubscribe?.();
    };
  }, [checkAuthAndRole]);

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated) {
        router.replace('/login');
        return;
      }

      if (allowedRole && userRole !== allowedRole) {
        if (userRole === 'hirer') router.replace('/hirers/dashboard');
        else if (userRole === 'professional') router.replace('/professionals/dashboard');
        else router.replace('/user-type');
      }
    }
  }, [loading, isAuthenticated, userRole, allowedRole, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0F1B] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#C19A4A]"></div>
      </div>
    );
  }

  if (!isAuthenticated || (allowedRole && userRole !== allowedRole)) return null;
  return children;
}

export default function RoleProtectedRoute({ children, allowedRole }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0B0F1B] flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#C19A4A]"></div>
        </div>
      }
    >
      <RoleProtectedRouteInner allowedRole={allowedRole}>
        {children}
      </RoleProtectedRouteInner>
    </Suspense>
  );
}

// (EOF newline)
