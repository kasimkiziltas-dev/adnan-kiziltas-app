import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { myConsentStatus } from './consents';
import { supabase } from './supabase';
import type { ConsentKind } from './types';

WebBrowser.maybeCompleteAuthSession();

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  instagram_handle: string | null;
};

type AuthState = {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  consents: Partial<Record<ConsentKind, boolean>>;
  /** Aydınlatma metni onaylandı mı (uygulamaya girmek için zorunlu) */
  onboarded: boolean;
  refresh: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPhoneCode: (phone: string) => Promise<void>;
  verifyPhoneCode: (phone: string, code: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [consents, setConsents] = useState<Partial<Record<ConsentKind, boolean>>>({});

  const loadUserData = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setConsents({});
      return;
    }
    const [{ data: p }, c] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email, phone, instagram_handle').eq('id', s.user.id).maybeSingle(),
      myConsentStatus(s.user.id).catch(() => ({})),
    ]);
    setProfile(p ?? null);
    setConsents(c);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadUserData(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      loadUserData(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadUserData]);

  const refresh = useCallback(() => loadUserData(session), [loadUserData, session]);

  const signInWithApple = useCallback(async () => {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!credential.identityToken) throw new Error('Apple oturum anahtarı alınamadı');
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    if (error) throw error;
    // Apple adı yalnızca ilk girişte verir; profilde saklayalım.
    const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
    if (name && data.user) await supabase.from('profiles').update({ full_name: name }).eq('id', data.user.id);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const redirectTo = makeRedirectUri({ scheme: 'adnankiziltas', path: 'giris' });
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return;
    const code = new URL(result.url).searchParams.get('code');
    if (!code) throw new Error('Google girişi tamamlanamadı');
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
  }, []);

  const sendPhoneCode = useCallback(async (phone: string) => {
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) throw error;
  }, []);

  const verifyPhoneCode = useCallback(async (phone: string, code: string) => {
    const { error } = await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' });
    if (error) throw error;
  }, []);

  // Mağazanın açtığı test ve App Store inceleme hesapları için (Supabase panelinden oluşturulur).
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      session,
      profile,
      consents,
      onboarded: consents.aydinlatma === true,
      refresh,
      signInWithApple,
      signInWithGoogle,
      sendPhoneCode,
      verifyPhoneCode,
      signInWithEmail,
      signOut,
    }),
    [loading, session, profile, consents, refresh, signInWithApple, signInWithGoogle, sendPhoneCode, verifyPhoneCode, signInWithEmail, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth AuthProvider içinde kullanılmalı');
  return ctx;
}
