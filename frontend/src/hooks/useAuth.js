import { useState, useEffect, useCallback } from 'react';
import { logout as authLogout, login as authLogin, isAuthenticated, getCurrentUser, getSession } from '@/utils/supabaseAuth';

export const useAuth = () => {
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);

  const hydrate = useCallback(async () => {
    setAuthLoading(true);
    try {
      // Ensure Supabase session hydration completes before deciding.
      // getCurrentUser() itself checks both Supabase session and wallet/localStorage session.
      await getSession().catch(() => null);

      const authenticated = await isAuthenticated().catch(() => false);
      setIsLoggedIn(authenticated);

      if (authenticated) {
        const resolved = await getCurrentUser();
        setUser(resolved);
      } else {
        setUser(null);
      }
    } catch (e) {
      setIsLoggedIn(false);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const login = async (email, walletAddress) => {
    await authLogin(email, walletAddress);
    await hydrate();
  };

  const logout = async () => {
    await authLogout();
    setIsLoggedIn(false);
    setUser(null);
    setAuthLoading(false);
  };

  return { isLoggedIn, user, authLoading, login, logout };
};
