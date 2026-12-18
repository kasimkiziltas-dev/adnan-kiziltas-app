import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { CONSENT_LABEL, GARMENT_LABEL, STATUS_LABEL, requireAdmin, trDate } from '@/lib/supabase';

const FIELDS: [string, string][] = [
  ['height_cm', 'Boy (cm)'], ['weight_kg', 'Kilo (kg)'], ['chest_cm', 'Göğüs'], ['waist_cm', 'Bel'], ['hip_cm', 'Basen'],
  ['shoulder_cm', 'Omuz'], ['sleeve_cm', 'Kol boyu'], ['neck_cm', 'Yaka'], ['inseam_cm', 'İç bacak'], ['shoe_size', 'Ayakkabı'],
];

async function addTailorMeasurement(customerId: string, formData: FormData) {
  'use server';
  const { supabase, user } = await requireAdmin();
  const row: Record<string, unknown> = {
    customer_id: customerId,
    source: 'tailor',
    verified_by: user.id,
    jacket_size: formData.get('jacket_size') || null,
    trouser_size: formData.get('trouser_size') || null,
    shirt_size: formData.get('shirt_size') || null,
    fit_preference: formData.get('fit_preference') || null,
    notes: formData.get('notes') || null,
  };
  for (const [key] of FIELDS) {
    const v = String(formData.get(key) ?? '').replace(',', '.').trim();
    row[key] = v ? Number(v) : null;
  }
  await supabase.from('measurements').insert(row);
  revalidatePath(`/musteriler/${customerId}`);
}

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();

  const [{ data: profile }, { data: measurements }, { data: consents }, { data: orders }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
    supabase.from('measurements').select('*').eq('customer_id', id).order('created_at', { ascending: false }),
    supabase.from('consent_records').select('*').eq('customer_id', id).order('created_at', { ascending: false }),
    supabase.from('custom_orders').select('*').eq('customer_id', id).order('created_at', { ascending: false }),
  ]);
  if (!profile) notFound();

  // Kimin hangi müşteri kartını açtığı kayda geçer (KVKK erişim günlüğü)
  await supabase.from('admin_access_log').insert({ customer_id: id, action: 'musteri_karti_goruntulendi' });

  const current = measurements?.[0];
  const action = addTailorMeasurement.bind(null, id);

  return (
    <>
      <div>
        <h1>{profile.full_name ?? 'İsimsiz müşteri'}</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          {[profile.phone, profile.email, profile.instagram_handle && `@${profile.instagram_handle}`].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className="grid2">
        <section className="card">
          <h2>Güncel ölçü {current ? <span className={current.source === 'tailor' ? 'pill ok' : 'pill'}>{current.source === 'tailor' ? 'Terzi doğruladı' : 'Müşteri girdi'}</span> : null}</h2>
          {current ? (
            <table className="t">
              <tbody>
                <tr><th scope="row">Ceket / Pantolon / Gömlek</th><td>{current.jacket_size ?? '–'} / {current.trouser_size ?? '–'} / {current.shirt_size ?? '–'}</td></tr>
                <tr><th scope="row">Kalıp</th><td>{current.fit_preference ?? '–'}</td></tr>
                {FIELDS.map(([k, label]) => (
                  <tr key={k}><th scope="row">{label}</th><td>{current[k] ?? '–'}</td></tr>
                ))}
                <tr><th scope="row">Tarih</th><td>{trDate(current.created_at, true)}</td></tr>
              </tbody>
            </table>
          ) : <p className="muted">Ölçü yok.</p>}
          <p className="muted" style={{ marginBottom: 0 }}>{measurements?.length ?? 0} ölçü kaydı geçmişte saklı.</p>
        </section>

        <section className="card">
          <h2>Terzi ölçüsü ekle</h2>
          <form action={action} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <label className="f">Ceket bedeni<input name="jacket_size" defaultValue={current?.jacket_size ?? ''} /></label>
            <label className="f">Pantolon bedeni<input name="trouser_size" defaultValue={current?.trouser_size ?? ''} /></label>
            <label className="f">Gömlek bedeni<input name="shirt_size" defaultValue={current?.shirt_size ?? ''} /></label>
            <label className="f">Kalıp
              <select name="fit_preference" defaultValue={current?.fit_preference ?? ''}>
                <option value="">–</option><option value="slim">Slim</option><option value="regular">Regular</option><option value="rahat">Rahat</option>
              </select>
            </label>
            {FIELDS.map(([k, label]) => (
              <label key={k} className="f">{label}<input name={k} inputMode="decimal" defaultValue={current?.[k] ?? ''} /></label>
            ))}
            <label className="f" style={{ gridColumn: '1 / -1' }}>Not<textarea name="notes" rows={2} /></label>
            <button type="submit" style={{ gridColumn: '1 / -1' }}>Doğrulanmış ölçü olarak kaydet</button>
          </form>
        </section>
      </div>

      <section className="card table-wrap">
        <h2>Özel dikim talepleri</h2>
        <table className="t">
          <thead><tr><th scope="col" style={{ width: '25%' }}>Ürün</th><th scope="col" style={{ width: '20%' }}>Kumaş</th><th scope="col" style={{ width: '20%' }}>Durum</th><th scope="col" style={{ width: '35%' }}>Tarih</th></tr></thead>
          <tbody>
            {(orders ?? []).map((o) => (
              <tr key={o.id}><td>{GARMENT_LABEL[o.garment_type]}</td><td>{o.fabric_color ?? '–'}</td><td>{STATUS_LABEL[o.status]}</td><td>{trDate(o.created_at)}</td></tr>
            ))}
            {orders?.length ? null : <tr><td className="muted">Talep yok</td><td><br /></td><td><br /></td><td><br /></td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card table-wrap">
        <h2>Onay geçmişi</h2>
        <table className="t">
          <thead><tr><th scope="col" style={{ width: '25%' }}>İzin</th><th scope="col" style={{ width: '15%' }}>Karar</th><th scope="col" style={{ width: '25%' }}>Tarih</th><th scope="col" style={{ width: '35%' }}>Cihaz</th></tr></thead>
          <tbody>
            {(consents ?? []).map((c) => (
              <tr key={c.id}>
                <td>{CONSENT_LABEL[c.kind] ?? c.kind}</td>
                <td><span className={c.granted ? 'pill ok' : 'pill no'}>{c.granted ? 'Onay' : 'Ret'}</span></td>
                <td>{trDate(c.created_at, true)}</td>
                <td className="muted">{c.device ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

// Yönetim paneli her istekte güncel veriyi okur; önceden oluşturulmaz.
export const instant = false;
