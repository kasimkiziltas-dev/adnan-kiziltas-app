import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdmin, supabaseServer } from '@/lib/supabase';

async function signOut() {
  'use server';
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect('/giris');
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">adnankiziltas</div>
        <nav aria-label="Panel menüsü">
          <Link href="/musteriler">Müşteriler</Link>
          <Link href="/ozel-dikim">Özel dikim talepleri</Link>
          <Link href="/kampanya">Hedefli kampanya</Link>
          <Link href="/onaylar">KVKK onay kayıtları</Link>
        </nav>
        <form action={signOut} style={{ marginTop: 'auto', padding: '0 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 12, color: '#c9ccd2' }}>{user.email}</span>
          <button className="ghost" type="submit">Çıkış</button>
        </form>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

// Yönetim paneli her istekte güncel veriyi okur; önceden oluşturulmaz.
export const instant = false;
