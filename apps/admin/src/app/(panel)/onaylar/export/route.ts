import { NextResponse } from 'next/server';
import { CONSENT_LABEL, supabaseServer } from '@/lib/supabase';

function csvCell(v: unknown) {
  const s = v == null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export async function GET() {
  const supabase = await supabaseServer();
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (!isAdmin) return new NextResponse('Yetkisiz', { status: 403 });

  const { data, error } = await supabase
    .from('consent_records')
    .select('id, customer_id, customer_phone, customer_email, kind, granted, created_at, ip_address, user_agent, device, consent_text_id, iys_synced_at')
    .order('created_at', { ascending: true });
  if (error) return new NextResponse(error.message, { status: 500 });

  await supabase.from('admin_access_log').insert({ action: 'onay_kayitlari_disa_aktarildi' });

  const header = ['kayit_id', 'musteri_id', 'telefon', 'eposta', 'izin', 'karar', 'tarih', 'ip', 'tarayici', 'cihaz', 'metin_surumu_id', 'iys_bildirim'];
  const lines = (data ?? []).map((r) =>
    [r.id, r.customer_id, r.customer_phone, r.customer_email, CONSENT_LABEL[r.kind] ?? r.kind, r.granted ? 'onay' : 'ret', r.created_at, r.ip_address, r.user_agent, r.device, r.consent_text_id, r.iys_synced_at]
      .map(csvCell)
      .join(','),
  );
  const body = '\uFEFF' + [header.join(','), ...lines].join('\n');
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kvkk-onay-kayitlari-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
