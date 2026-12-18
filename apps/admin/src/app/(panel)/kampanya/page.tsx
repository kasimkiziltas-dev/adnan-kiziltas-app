import { redirect } from 'next/navigation';
import { requireAdmin, trDate } from '@/lib/supabase';

type Match = {
  customer_id: string;
  full_name: string | null;
  phone: string | null;
  jacket_size: string | null;
  trouser_size: string | null;
  shirt_size: string | null;
  fit_preference: string | null;
  measurement_source: string;
  measured_at: string;
};

type Search = { urun?: string; beden?: string; kanal?: string; kalip?: string; gonderildi?: string; hata?: string };

async function createAndSend(formData: FormData) {
  'use server';
  const { supabase, user } = await requireAdmin();
  const urun = String(formData.get('urun'));
  const beden = String(formData.get('beden'));
  const kanal = String(formData.get('kanal'));
  const kalip = String(formData.get('kalip') || '') || null;
  const back = `/kampanya?urun=${encodeURIComponent(urun)}&beden=${encodeURIComponent(beden)}&kanal=${kanal}${kalip ? `&kalip=${kalip}` : ''}`;

  const { data: matches, error: mErr } = await supabase.rpc('find_customers_for_size', {
    p_garment: urun, p_size: beden, p_channel: kanal, p_fit: kalip,
  });
  if (mErr || !matches?.length) redirect(`${back}&hata=bos`);

  const { data: campaign, error } = await supabase
    .from('campaigns')
    .insert({
      title: String(formData.get('title')),
      message: String(formData.get('message')),
      discount_percent: Number(formData.get('discount')) || null,
      valid_until: String(formData.get('valid_until') || '') || null,
      filter: { urun, beden, kanal, kalip },
      channels: [kanal],
      created_by: user.id,
    })
    .select('id')
    .single();
  if (error || !campaign) redirect(`${back}&hata=kayit`);

  await supabase.from('campaign_recipients').insert(
    (matches as Match[]).map((m) => ({ campaign_id: campaign.id, customer_id: m.customer_id })),
  );
  const { error: fnErr } = await supabase.functions.invoke('send-campaign', { body: { campaignId: campaign.id } });
  redirect(`${back}&${fnErr ? 'hata=gonderim' : `gonderildi=${matches.length}`}`);
}

export default async function Campaign({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const urun = sp.urun ?? 'ceket';
  const beden = sp.beden ?? '';
  const kanal = sp.kanal ?? 'push';
  const kalip = sp.kalip ?? '';
  const { supabase } = await requireAdmin();

  let matches: Match[] = [];
  let error: string | null = null;
  if (beden) {
    const res = await supabase.rpc('find_customers_for_size', { p_garment: urun, p_size: beden, p_channel: kanal, p_fit: kalip || null });
    matches = (res.data ?? []) as Match[];
    error = res.error?.message ?? null;
  }

  const sizeLabel = urun === 'ceket' ? 'ceket' : urun === 'pantolon' ? 'pantolon' : 'gömlek';

  return (
    <>
      <div>
        <h1>Hedefli kampanya</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>Elde kalan ürün için uygun bedendeki ve ileti izni olan müşterileri bulun.</p>
      </div>

      {sp.gonderildi ? <div className="notice">{sp.gonderildi} müşteriye kampanya gönderildi.</div> : null}
      {sp.hata === 'bos' ? <div className="error">Bu filtreye uyan, izni olan müşteri yok.</div> : null}
      {sp.hata === 'kayit' ? <div className="error">Kampanya kaydedilemedi.</div> : null}
      {sp.hata === 'gonderim' ? <div className="error">Kampanya kaydedildi ama gönderimde hata oldu. Sunucu fonksiyonunun kurulu olduğunu kontrol edin.</div> : null}

      <form className="card row" action="/kampanya">
        <label className="f">Ürün tipi
          <select name="urun" defaultValue={urun}>
            <option value="ceket">Ceket</option><option value="pantolon">Pantolon</option><option value="gomlek">Gömlek</option>
          </select>
        </label>
        <label className="f">Beden<input name="beden" defaultValue={beden} placeholder="48" required style={{ width: 100 }} /></label>
        <label className="f">Kalıp
          <select name="kalip" defaultValue={kalip}>
            <option value="">Hepsi</option><option value="slim">Slim</option><option value="regular">Regular</option><option value="rahat">Rahat</option>
          </select>
        </label>
        <label className="f">İleti izni
          <select name="kanal" defaultValue={kanal}>
            <option value="push">Uygulama bildirimi</option><option value="sms">SMS</option><option value="email">E-posta</option>
          </select>
        </label>
        <button type="submit" className="dark">Müşterileri bul</button>
      </form>

      {error ? <div className="error">{error}</div> : null}

      {beden ? (
        <div className="grid2">
          <section className="card table-wrap" style={{ padding: 0 }}>
            <h2 style={{ padding: '14px 16px 0' }}>Eşleşen müşteriler: {matches.length}</h2>
            <table className="t">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '34%' }}>Müşteri</th>
                  <th scope="col" style={{ width: '16%' }}>Beden</th>
                  <th scope="col" style={{ width: '24%' }}>Ölçü</th>
                  <th scope="col" style={{ width: '26%' }}>Ölçü tarihi</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => (
                  <tr key={m.customer_id}>
                    <th scope="row" style={{ fontWeight: 500 }}>{m.full_name ?? 'İsimsiz'}<br /><span className="muted">{m.phone ?? ''}</span></th>
                    <td>{urun === 'ceket' ? m.jacket_size : urun === 'pantolon' ? m.trouser_size : m.shirt_size}</td>
                    <td><span className={m.measurement_source === 'tailor' ? 'pill ok' : 'pill'}>{m.measurement_source === 'tailor' ? 'Doğrulanmış' : 'Müşteri girdi'}</span></td>
                    <td>{trDate(m.measured_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <form className="card" action={createAndSend} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2>Kişiye özel indirim</h2>
            <input type="hidden" name="urun" value={urun} />
            <input type="hidden" name="beden" value={beden} />
            <input type="hidden" name="kanal" value={kanal} />
            <input type="hidden" name="kalip" value={kalip} />
            <label className="f">Başlık<input name="title" required defaultValue={`${beden} beden ${sizeLabel}te size özel indirim`} /></label>
            <label className="f">İndirim (%)<input name="discount" type="number" min={1} max={90} defaultValue={20} /></label>
            <label className="f">Son gün<input name="valid_until" type="date" /></label>
            <label className="f">Mesaj
              <textarea name="message" rows={3} required defaultValue={`Bedeninize uygun ${sizeLabel}lerde size özel indirim. Kodunuz: {kod}`} />
            </label>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>Her müşteriye tek kullanımlık kod üretilir. {'{kod}'} yazan yere müşterinin kodu gelir.</p>
            <button type="submit" disabled={matches.length === 0}>{matches.length} müşteriye gönder</button>
          </form>
        </div>
      ) : null}
    </>
  );
}

// Yönetim paneli her istekte güncel veriyi okur; önceden oluşturulmaz.
export const instant = false;
