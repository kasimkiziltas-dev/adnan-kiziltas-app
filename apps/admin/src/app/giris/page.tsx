import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase';

async function signIn(formData: FormData) {
  'use server';
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
  if (error) redirect('/giris?hata=giris');
  redirect('/musteriler');
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const { hata } = await searchParams;
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <form action={signIn} className="card" style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h1>Yönetim paneli</h1>
        <p className="muted" style={{ margin: 0 }}>Yalnızca mağaza yöneticileri girebilir.</p>
        {hata === 'giris' ? <div className="error">E-posta veya şifre hatalı.</div> : null}
        {hata === 'yetki' ? <div className="error">Bu hesabın yönetici yetkisi yok.</div> : null}
        <label className="f">E-posta<input name="email" type="email" required autoComplete="email" /></label>
        <label className="f">Şifre<input name="password" type="password" required autoComplete="current-password" /></label>
        <button type="submit">Giriş yap</button>
      </form>
    </main>
  );
}

// Yönetim paneli her istekte güncel veriyi okur; önceden oluşturulmaz.
export const instant = false;
