// ikas Admin API (v1) istemcisi.
// Kimlik bilgileri ikas panelinde açılan "Private App"ten gelir ve yalnızca
// sunucu ortam değişkenlerinde durur: IKAS_STORE_NAME, IKAS_CLIENT_ID, IKAS_CLIENT_SECRET.
// Belgeler: https://ikas.dev/docs/api/getting-started/authentication

const GRAPHQL_URL = Deno.env.get('IKAS_GRAPHQL_URL') ?? 'https://api.myikas.com/api/v1/admin/graphql';

let cached: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const store = Deno.env.get('IKAS_STORE_NAME');
  const res = await fetch(`https://${store}.myikas.com/api/admin/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: Deno.env.get('IKAS_CLIENT_ID') ?? '',
      client_secret: Deno.env.get('IKAS_CLIENT_SECRET') ?? '',
    }),
  });
  if (!res.ok) throw new Error(`ikas token alınamadı: ${res.status}`);
  const data = await res.json();
  cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cached.token;
}

export async function ikasQuery<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`ikas hatası: ${JSON.stringify(body.errors ?? res.status)}`);
  return body.data as T;
}
