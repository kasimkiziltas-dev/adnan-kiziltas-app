import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

// Proje adresi ve yayımlanabilir anahtar gizli değildir (tarayıcıya zaten gider).
// Ortam değişkeni verilmezse bu varsayılanlar kullanılır.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hubzzvlkjlovjnriggqd.supabase.co';
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_Vx9GYX2aXJfYNDfixyHDTA_MwFw2V5W';

export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component içinden çağrıldığında yazılamaz; oturum yenilemesi bir sonraki istekte yapılır.
        }
      },
    },
  });
}

/** Yönetici değilse giriş sayfasına yollar. */
export async function requireAdmin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (!isAdmin) redirect('/giris?hata=yetki');
  return { supabase, user };
}

export const GARMENT_LABEL: Record<string, string> = {
  takim_elbise: 'Takım elbise', ceket: 'Ceket', pantolon: 'Pantolon', gomlek: 'Gömlek', yelek: 'Yelek', diger: 'Diğer',
};
export const STATUS_LABEL: Record<string, string> = {
  alindi: 'Alındı', kesimde: 'Kesimde', prova: 'Prova', hazir: 'Hazır', teslim: 'Teslim edildi', iptal: 'İptal',
};
export const CONSENT_LABEL: Record<string, string> = {
  aydinlatma: 'Aydınlatma metni',
  acik_riza_olcu: 'Açık rıza (ölçü)',
  ticari_ileti_push: 'Bildirim',
  ticari_ileti_sms: 'SMS',
  ticari_ileti_email: 'E-posta',
  ticari_ileti_arama: 'Arama',
};

export function trDate(v: string | null | undefined, withTime = false) {
  if (!v) return '–';
  const d = new Date(v);
  return withTime
    ? d.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' })
    : d.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });
}
