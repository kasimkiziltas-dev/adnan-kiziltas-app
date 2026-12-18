// Apple kuralı gereği uygulama içinden hesap silme.
// Profil, ölçüler, talepler ve kuponlar silinir; KVKK/İYS onay kayıtları
// müşteri bağı koparılarak yasal ispat için saklanır.
import { corsHeaders, json } from '../_shared/cors.ts';
import { adminClient, userClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const { data: { user } } = await userClient(req).auth.getUser();
  if (!user) return json({ error: 'Oturum bulunamadı' }, 401);

  const { error } = await adminClient().auth.admin.deleteUser(user.id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
});
