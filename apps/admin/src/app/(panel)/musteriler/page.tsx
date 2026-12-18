import Link from 'next/link';
import { requireAdmin, trDate } from '@/lib/supabase';

type Row = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
  current_measurements: { jacket_size: string | null; trouser_size: string | null; source: string }[] | null;
};

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { supabase } = await requireAdmin();

  let query = supabase
    .from('profiles')
    .select('id, full_name, phone, email, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  const term = (q ?? '').replace(/[,()%*]/g, ' ').trim();
  if (term) query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
  const { data: profiles, error } = await query;

  const ids = (profiles ?? []).map((p) => p.id);
  const { data: measurements } = ids.length
    ? await supabase.from('current_measurements').select('customer_id, jacket_size, trouser_size, source').in('customer_id', ids)
    : { data: [] };
  const byCustomer = new Map((measurements ?? []).map((m) => [m.customer_id, m]));
  const rows: Row[] = (profiles ?? []).map((p) => ({ ...p, current_measurements: byCustomer.has(p.id) ? [byCustomer.get(p.id)!] : null }));

  return (
    <>
      <div>
        <h1>Müşteriler</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>{rows.length} müşteri gösteriliyor</p>
      </div>
      <form className="card row" action="/musteriler">
        <label className="f" style={{ flex: 1, minWidth: 220 }}>Ara (ad, telefon, e-posta)
          <input name="q" defaultValue={q ?? ''} />
        </label>
        <button type="submit" className="dark">Ara</button>
      </form>
      {error ? <div className="error">{error.message}</div> : null}
      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="t">
          <thead>
            <tr>
              <th scope="col" style={{ width: '28%' }}>Müşteri</th>
              <th scope="col" style={{ width: '22%' }}>İletişim</th>
              <th scope="col" style={{ width: '12%' }}>Ceket</th>
              <th scope="col" style={{ width: '12%' }}>Pantolon</th>
              <th scope="col" style={{ width: '14%' }}>Ölçü</th>
              <th scope="col" style={{ width: '12%' }}>Kayıt</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const m = r.current_measurements?.[0];
              return (
                <tr key={r.id}>
                  <th scope="row" style={{ fontWeight: 500 }}><Link href={`/musteriler/${r.id}`}>{r.full_name ?? 'İsimsiz'}</Link></th>
                  <td>{r.phone ?? '–'}<br /><span className="muted">{r.email ?? ''}</span></td>
                  <td>{m?.jacket_size ?? '–'}</td>
                  <td>{m?.trouser_size ?? '–'}</td>
                  <td>{m ? <span className={m.source === 'tailor' ? 'pill ok' : 'pill'}>{m.source === 'tailor' ? 'Doğrulanmış' : 'Müşteri girdi'}</span> : <span className="muted">Yok</span>}</td>
                  <td>{trDate(r.created_at)}</td>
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
