// Yönetim panelinden çağrılır: kampanyanın alıcılarına kişiye özel kod üretir
// ve uygulama bildirimi gönderir. Yalnızca yöneticiler çağırabilir.
//
// Akış:
// 1. Panel, find_customers_for_size ile seçilen müşterileri campaign_recipients'a ekler.
// 2. Bu fonksiyon her alıcıya tek kullanımlık kod üretir.
// 3. ikas'ta yüzde indirimli bir kampanya açılır, kodlar tek kullanımlık kupon olarak eklenir.
// 4. Push bildirimleri Expo Push API ile gönderilir.
// 5. SMS kanalı seçildiyse SMS sağlayıcısına gönderilir (sendSms, aşağıda).
import { corsHeaders, json } from '../_shared/cors.ts';
import { ikasQuery } from '../_shared/ikas.ts';
import { adminClient, userClient } from '../_shared/supabase.ts';

function couponCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'AK-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

const CREATE_CAMPAIGN = `
  mutation createCampaign($input: CreateCampaignInput!) {
    createCampaign(input: $input) { id }
  }`;

const ADD_COUPONS = `
  mutation addCouponsToCampaign($input: AddCouponsToCampaignInput!) {
    addCouponsToCampaign(input: $input) { code }
  }`;

/**
 * ikas'ta yüzde indirimli, kuponlu bir kampanya açar. Alan adları mağazanın
 * ikas şemasından doğrulandı (18 Aralık 2026).
 */
async function createIkasCampaign(title: string, discountPercent: number, validUntil: string | null): Promise<string> {
  const data = await ikasQuery<{ createCampaign: { id: string } }>(CREATE_CAMPAIGN, {
    input: {
      title: `Uygulama: ${title}`,
      type: 'RATIO',
      applicablePrice: 'SELL_PRICE',
      canCombineWithOtherCampaigns: false,
      hasCoupon: true,
      fixedDiscount: { amount: discountPercent },
      dateRange: validUntil ? { start: Date.now(), end: new Date(`${validUntil}T23:59:59+03:00`).getTime() } : { start: Date.now() },
      usageLimitPerCustomer: 1,
    },
  });
  return data.createCampaign.id;
}

/** Kişiye özel kodları ikas kampanyasına tek kullanımlık kupon olarak ekler. */
async function addIkasCoupons(ikasCampaignId: string, codes: string[]) {
  for (let i = 0; i < codes.length; i += 100) {
    await ikasQuery(ADD_COUPONS, {
      input: {
        campaignId: ikasCampaignId,
        coupons: codes.slice(i, i + 100).map((code) => ({
          code,
          canCombineWithOtherCampaigns: false,
          usageLimit: 1,
          usageLimitPerCustomer: 1,
        })),
      },
    });
  }
}

/** TODO: SMS sağlayıcısı (ör. Netgsm, İleti Merkezi) seçilince doldurulacak. */
async function sendSms(_phone: string, _text: string): Promise<boolean> {
  return false;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const caller = userClient(req);
  const { data: isAdmin } = await caller.rpc('is_admin');
  if (!isAdmin) return json({ error: 'Yetkisiz' }, 403);

  const { campaignId } = await req.json();
  const db = adminClient();

  const { data: campaign, error: cErr } = await db.from('campaigns').select('*').eq('id', campaignId).single();
  if (cErr || !campaign) return json({ error: 'Kampanya bulunamadı' }, 404);

  const { data: recipients } = await db
    .from('campaign_recipients')
    .select('customer_id, coupon_code, push_sent_at, sms_sent_at, profiles(phone)')
    .eq('campaign_id', campaignId);

  let pushed = 0;
  let smsSent = 0;
  const messages: { to: string; title: string; body: string; data: Record<string, unknown> }[] = [];

  // 1. Kodu olmayan alıcılara kod üret, ikas'a kupon olarak ekle
  const needCodes = (recipients ?? []).filter((r) => !r.coupon_code);
  if (needCodes.length && campaign.discount_percent) {
   try {
    let ikasCampaignId = campaign.ikas_campaign_id as string | null;
    if (!ikasCampaignId) {
      ikasCampaignId = await createIkasCampaign(campaign.title, Number(campaign.discount_percent), campaign.valid_until);
      await db.from('campaigns').update({ ikas_campaign_id: ikasCampaignId }).eq('id', campaignId);
    }
    const codes = needCodes.map(() => couponCode());
    await addIkasCoupons(ikasCampaignId, codes);
    for (const [i, r] of needCodes.entries()) {
      r.coupon_code = codes[i];
      await db.from('campaign_recipients').update({ coupon_code: codes[i], ikas_coupon_id: ikasCampaignId })
        .eq('campaign_id', campaignId).eq('customer_id', r.customer_id);
    }
   } catch (e) {
    return json({ error: `ikas kuponları oluşturulamadı: ${e instanceof Error ? e.message : e}` }, 502);
   }
  }

  // 2. Bildirim ve SMS
  for (const r of recipients ?? []) {
    const code = r.coupon_code as string | null;
    const text = String(campaign.message).replaceAll('{kod}', code ?? '');

    if (campaign.channels.includes('push') && !r.push_sent_at) {
      const { data: tokens } = await db.from('push_tokens').select('token').eq('customer_id', r.customer_id);
      for (const t of tokens ?? []) messages.push({ to: t.token, title: campaign.title, body: text, data: { campaignId } });
      if ((tokens ?? []).length) {
        await db.from('campaign_recipients').update({ push_sent_at: new Date().toISOString() })
          .eq('campaign_id', campaignId).eq('customer_id', r.customer_id);
        pushed++;
      }
    }

    // deno-lint-ignore no-explicit-any
    const phone = (r as any).profiles?.phone as string | undefined;
    if (campaign.channels.includes('sms') && !r.sms_sent_at && phone) {
      if (await sendSms(phone, text)) {
        await db.from('campaign_recipients').update({ sms_sent_at: new Date().toISOString() })
          .eq('campaign_id', campaignId).eq('customer_id', r.customer_id);
        smsSent++;
      }
    }
  }

  // Expo Push API en fazla 100 mesajı tek istekte kabul eder
  for (let i = 0; i < messages.length; i += 100) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
  }

  await db.from('campaigns').update({ sent_at: new Date().toISOString() }).eq('id', campaignId);
  return json({ ok: true, recipients: recipients?.length ?? 0, pushed, smsSent });
});
