import { createClient } from 'npm:@supabase/supabase-js@2';

/** Servis anahtarıyla çalışan istemci: yalnızca sunucuda kullanılır. */
export function adminClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

/** İsteği yapan kullanıcının yetkileriyle çalışan istemci. */
export function userClient(req: Request) {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
}
