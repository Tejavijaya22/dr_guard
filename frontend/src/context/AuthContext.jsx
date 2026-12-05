import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { getMyProfile } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [schemaError, setSchemaError] = useState(null);

  const loadProfile = useCallback(async (authSession) => {
    if (!authSession?.user) {
      setProfile(null);
      setSchemaError(null);
      return null;
    }

    try {
      const res = await getMyProfile();
      setProfile(res.profile);
      setSchemaError(null);
      return res.profile;
    } catch (err) {
      // Fallback: query Supabase profiles table directly if backend is restarting
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('auth_user_id', authSession.user.id)
          .maybeSingle();

        if (error) {
          if (error.message?.includes('PGRST205') || error.code === '42P01' || error.message?.includes('schema cache')) {
            setSchemaError('Database schema not initialized yet. Run supabase/schema.sql in Supabase SQL Editor.');
          } else {
            setSchemaError(err.message || error.message);
          }
          setProfile(null);
          return null;
        }
        setProfile(data || null);
        setSchemaError(null);
        return data || null;
      } catch (innerErr) {
        setSchemaError(err.message || innerErr.message);
        setProfile(null);
        return null;
      }
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      if (initialSession?.user) {
        await loadProfile(initialSession);
      }
      if (mounted) setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        await loadProfile(nextSession);
      } else {
        setProfile(null);
        setSchemaError(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const registerPatient = async ({ fullName, email, password, phone, age, consentGiven }) => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const redirectTo = `${window.location.origin}/verify-email`;
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          full_name: fullName.trim(),
          phone: phone?.trim() || null,
          age: age ? Number(age) : null,
          consent_given: Boolean(consentGiven),
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const login = async (email, password) => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    if (data?.session) {
      await loadProfile(data.session);
    }
    return data;
  };

  const logout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const forgotPassword = async (email) => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return data;
  };

  const refreshProfile = () => loadProfile(session);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role: profile?.role || null,
        loading,
        schemaError,
        isAuthenticated: Boolean(session && user),
        registerPatient,
        login,
        logout,
        forgotPassword,
        updatePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
