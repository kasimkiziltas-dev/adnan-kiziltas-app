import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { GARMENT_LABEL, STATUS_LABEL, requireAdmin, trDate } from '@/lib/supabase';

async function updateStatus(formData: FormData) {
  'use server';
  const { supabase } = await requireAdmin();
  await supabase.from('custom_orders').update({ status: String(formData.get('status')) }).eq('id', String(formData.get('id')));
  revalidatePath('/ozel-dikim');
}

export default async function CustomOrders() {
  const { supabase } = await requireAdmin();
  const { data: orders } = await supabase
    .from('custom_orders')
    .select('id, garment_type, fabric_color, notes, status, created_at, customer_id, profiles(full_name, phone), measurements(jacket_size, trouser_size, fit_preference, source)')
    .order('created_at', { ascending: false })
    .limit(200);

  return (
    <>
      <div>
        <h1>Özel dikim talepleri</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>Her talep, müşterinin o anki ölçüsüyle birlikte gelir.</p>
      </div>
      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="t">
          <thead>
            <tr>
              <th scope="col" style={{ width: '20%' }}>Müşteri</th>
              <th scope="col" style={{ width: '16%' }}>Ürün</th>
              <th scope="col" style={{ width: '18%' }}>Ölçü</th>
              <th scope="col" style={{ width: '22%' }}>Not</th>
              <th scope="col" style={{ width: '10%' }}>Tarih</th>
              <th scope="col" style={{ width: '14%' }}>Durum</th>
            </tr>
          </thead>
          <tbody>
            {(orders ?? []).map((o) => {
              const p = o.profiles as unknown as { full_name: string | null; phone: string | null } | null;
              const m = o.measurements as unknown as { jacket_size: string | null; trouser_size: string | null; fit_preference: string | null; source: string } | null;
              return (
                <tr key={o.id}>
                  <th scope="row" style={{ fontWeight: 500 }}><Link href={`/musteriler/${o.customer_id}`}>{p?.full_name ?? 'İsimsiz'}</Link><br /><span className="muted">{p?.phone ?? ''}</span></th>
                  <td>{GARMENT_LABEL[o.garment_type]}<br /><span className="muted">{o.fabric_color ?? ''}</span></td>
                  <td>{m ? `Ceket ${m.jacket_size ?? '–'} · Pant. ${m.trouser_size ?? '–'}` : <span className="muted">Ölçü yok</span>}</td>
                  <td>{o.notes ?? '–'}</td>
                  <td>{trDate(o.created_at)}</td>
                  <td>
                    <form action={updateStatus} style={{ display: 'flex', gap: 6 }}>
                      <input type="hidden" name="id" value={o.id} />
                      <select name="status" defaultValue={o.status} aria-label="Durum">
                        {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <button type="submit" className="ghost">Kaydet</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Yönetim paneli her istekte güncel veriyi okur; önceden oluşturulmaz.
export const instant = false;
