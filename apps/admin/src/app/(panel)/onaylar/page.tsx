import { CONSENT_LABEL, requireAdmin, trDate } from '@/lib/supabase';

export default async function Consents() {
  const { supabase } = await requireAdmin();
  const { data: rows } = await supabase
    .from('consent_records')
    .select('id, kind, granted, created_at, device, ip_address, customer_phone, customer_email, profiles(full_name)')
    .order('created_at', { ascending: false })
    .limit(300);

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>KVKK onay kayıtları</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>Kayıtlar değiştirilemez ve silinemez. Son 300 kayıt gösteriliyor.</p>
        </div>
        <a href="/onaylar/export" download><button type="button" className="ghost">CSV olarak indir</button></a>
      </div>
      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="t">
          <thead>
            <tr>
              <th scope="col" style={{ width: '20%' }}>Müşteri</th>
              <th scope="col" style={{ width: '16%' }}>İzin</th>
              <th scope="col" style={{ width: '10%' }}>Karar</th>
              <th scope="col" style={{ width: '18%' }}>Tarih</th>
              <th scope="col" style={{ width: '14%' }}>IP</th>
              <th scope="col" style={{ width: '22%' }}>Cihaz</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r) => {
              const p = r.profiles as unknown as { full_name: string | null } | null;
              return (
                <tr key={r.id}>
                  <th scope="row" style={{ fontWeight: 500 }}>{p?.full_name ?? <span className="muted">Silinmiş hesap</span>}<br /><span className="muted">{r.customer_phone ?? r.customer_email ?? ''}</span></th>
                  <td>{CONSENT_LABEL[r.kind] ?? r.kind}</td>
                  <td><span className={r.granted ? 'pill ok' : 'pill no'}>{r.granted ? 'Onay' : 'Ret'}</span></td>
                  <td>{trDate(r.created_at, true)}</td>
                  <td className="muted">{(r.ip_address as string | null) ?? '–'}</td>
                  <td className="muted">{r.device ?? '–'}</td>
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
