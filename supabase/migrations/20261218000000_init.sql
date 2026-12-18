-- Adnan Kızıltaş uygulaması: ilk şema
-- Müşteri verisi yalnızca müşterinin kendisine ve yöneticilere görünür (RLS).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Yöneticiler
-- ---------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------
-- Müşteri profili
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  phone_verified_at timestamptz,
  instagram_handle text,
  birth_date date,
  ikas_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Google / Apple / telefon ile kayıt olunca profil otomatik açılır.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email,
    new.phone
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Ölçü kartı (her güncelleme yeni satır: geçmiş korunur)
-- ---------------------------------------------------------------
create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  chest_cm numeric(5,1),
  waist_cm numeric(5,1),
  hip_cm numeric(5,1),
  shoulder_cm numeric(5,1),
  sleeve_cm numeric(5,1),
  neck_cm numeric(5,1),
  inseam_cm numeric(5,1),
  shoe_size numeric(4,1),
  jacket_size text,
  trouser_size text,
  shirt_size text,
  fit_preference text check (fit_preference in ('slim', 'regular', 'rahat')),
  source text not null default 'customer' check (source in ('customer', 'tailor')),
  verified_by uuid references auth.users(id),
  notes text,
  created_at timestamptz not null default clock_timestamp()
);

create index measurements_customer_idx on public.measurements (customer_id, created_at desc);
create index measurements_jacket_idx on public.measurements (jacket_size);
create index measurements_trouser_idx on public.measurements (trouser_size);

-- Her müşterinin en güncel ölçüsü
create view public.current_measurements
with (security_invoker = true) as
select distinct on (customer_id) *
from public.measurements
order by customer_id, created_at desc;

-- ---------------------------------------------------------------
-- KVKK ve ticari ileti onayları (değiştirilemez kayıt)
-- ---------------------------------------------------------------
create table public.consent_texts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('aydinlatma', 'acik_riza_olcu', 'ticari_ileti')),
  version text not null,
  body text not null,
  published_at timestamptz not null default now(),
  unique (kind, version)
);

create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  -- Hesap silinse de onay kaydı yasal kanıt olarak kalır (müşteri bağı kopar).
  customer_id uuid references public.profiles(id) on delete set null,
  customer_phone text,
  customer_email text,
  kind text not null check (kind in (
    'aydinlatma',
    'acik_riza_olcu',
    'ticari_ileti_push',
    'ticari_ileti_sms',
    'ticari_ileti_email',
    'ticari_ileti_arama'
  )),
  granted boolean not null,
  consent_text_id uuid references public.consent_texts(id),
  source text not null default 'mobile_app',
  ip_address inet,
  user_agent text,
  device text,
  iys_synced_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);

create index consent_records_customer_idx on public.consent_records (customer_id, kind, created_at desc);

-- Onay kayıtları silinemez ve değiştirilemez; geri alma yeni bir satırdır.
-- Yalnızca İYS senkron zamanı sonradan yazılabilir.
create or replace function public.consent_records_immutable()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Onay kayıtları silinemez';
  end if;
  if (to_jsonb(new) - 'iys_synced_at' - 'customer_id') <> (to_jsonb(old) - 'iys_synced_at' - 'customer_id')
     or (new.customer_id is distinct from old.customer_id and new.customer_id is not null) then
    raise exception 'Onay kayıtları değiştirilemez';
  end if;
  return new;
end;
$$;

create trigger consent_records_guard
  before update or delete on public.consent_records
  for each row execute function public.consent_records_immutable();

-- IP adresini sunucu tarafında doldur
create or replace function public.consent_records_fill_ip()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  headers json;
begin
  begin
    headers := current_setting('request.headers', true)::json;
  exception when others then
    headers := null;
  end;
  if new.ip_address is null and headers is not null then
    new.ip_address := nullif(split_part(coalesce(headers ->> 'x-forwarded-for', ''), ',', 1), '')::inet;
  end if;
  if new.user_agent is null and headers is not null then
    new.user_agent := headers ->> 'user-agent';
  end if;
  -- İYS ve ispat için iletişim bilgisinin o anki hali saklanır
  select p.phone, p.email into new.customer_phone, new.customer_email
  from public.profiles p where p.id = new.customer_id;
  return new;
end;
$$;

create trigger consent_records_ip
  before insert on public.consent_records
  for each row execute function public.consent_records_fill_ip();

-- Her müşterinin her onay türündeki güncel durumu
create view public.consent_status
with (security_invoker = true) as
select distinct on (customer_id, kind)
  customer_id, kind, granted, created_at as decided_at
from public.consent_records
order by customer_id, kind, created_at desc;

-- ---------------------------------------------------------------
-- Özel dikim talepleri
-- ---------------------------------------------------------------
create table public.custom_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  garment_type text not null check (garment_type in ('takim_elbise', 'ceket', 'pantolon', 'gomlek', 'yelek', 'diger')),
  fabric_color text,
  notes text,
  measurement_id uuid references public.measurements(id),
  status text not null default 'alindi' check (status in ('alindi', 'kesimde', 'prova', 'hazir', 'teslim', 'iptal')),
  fitting_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger custom_orders_touch before update on public.custom_orders
  for each row execute function public.touch_updated_at();

-- Talep açılınca müşterinin güncel ölçüsü otomatik eklenir
create or replace function public.custom_orders_attach_measurement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.measurement_id is null then
    select id into new.measurement_id
    from public.measurements
    where customer_id = new.customer_id
    order by created_at desc
    limit 1;
  end if;
  return new;
end;
$$;

create trigger custom_orders_measurement
  before insert on public.custom_orders
  for each row execute function public.custom_orders_attach_measurement();

-- ---------------------------------------------------------------
-- Bildirim cihazları
-- ---------------------------------------------------------------
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique,
  platform text check (platform in ('ios', 'android')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Kampanyalar ve kişiye özel kuponlar
-- ---------------------------------------------------------------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  discount_percent numeric(5,2) check (discount_percent > 0 and discount_percent <= 100),
  valid_until date,
  filter jsonb not null default '{}'::jsonb,
  channels text[] not null default array['push'],
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table public.campaign_recipients (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  coupon_code text,
  ikas_coupon_id text,
  push_sent_at timestamptz,
  sms_sent_at timestamptz,
  opened_at timestamptz,
  redeemed_at timestamptz,
  primary key (campaign_id, customer_id)
);

-- ---------------------------------------------------------------
-- Yönetici erişim günlüğü
-- ---------------------------------------------------------------
create table public.admin_access_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null default auth.uid() references auth.users(id),
  customer_id uuid references public.profiles(id) on delete set null,
  action text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Hedefleme: belirli bedendeki ve izin vermiş müşteriler
-- ---------------------------------------------------------------
create or replace function public.find_customers_for_size(
  p_garment text,          -- 'ceket' | 'pantolon' | 'gomlek'
  p_size text,             -- ör. '48'
  p_channel text default 'push',   -- 'push' | 'sms' | 'email' | 'arama'
  p_fit text default null
)
returns table (
  customer_id uuid,
  full_name text,
  phone text,
  email text,
  jacket_size text,
  trouser_size text,
  shirt_size text,
  fit_preference text,
  measurement_source text,
  measured_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Yetkisiz';
  end if;

  return query
  select p.id, p.full_name, p.phone, p.email,
         m.jacket_size, m.trouser_size, m.shirt_size, m.fit_preference,
         m.source, m.created_at
  from public.profiles p
  join public.current_measurements m on m.customer_id = p.id
  join public.consent_status c
    on c.customer_id = p.id
   and c.kind = 'ticari_ileti_' || p_channel
   and c.granted
  where case p_garment
          when 'ceket' then m.jacket_size = p_size
          when 'pantolon' then m.trouser_size = p_size
          when 'gomlek' then m.shirt_size = p_size
          else false
        end
    and (p_fit is null or m.fit_preference = p_fit)
  order by m.created_at desc;
end;
$$;

-- ---------------------------------------------------------------
-- Erişim kuralları (RLS)
-- ---------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.profiles enable row level security;
alter table public.measurements enable row level security;
alter table public.consent_texts enable row level security;
alter table public.consent_records enable row level security;
alter table public.custom_orders enable row level security;
alter table public.push_tokens enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_recipients enable row level security;
alter table public.admin_access_log enable row level security;

create policy "admin kendini görür" on public.admins
  for select using (user_id = auth.uid() or public.is_admin());

create policy "profil: kendisi veya yönetici okur" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profil: kendisi veya yönetici günceller" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

create policy "ölçü: kendisi veya yönetici okur" on public.measurements
  for select using (customer_id = auth.uid() or public.is_admin());
create policy "ölçü: müşteri kendi ölçüsünü ekler" on public.measurements
  for insert with check (
    (customer_id = auth.uid() and source = 'customer' and verified_by is null)
    or public.is_admin()
  );

create policy "onay metni: herkes okur" on public.consent_texts
  for select using (true);
create policy "onay metni: yönetici ekler" on public.consent_texts
  for insert with check (public.is_admin());

create policy "onay kaydı: kendisi veya yönetici okur" on public.consent_records
  for select using (customer_id = auth.uid() or public.is_admin());
create policy "onay kaydı: müşteri kendi onayını ekler" on public.consent_records
  for insert with check (customer_id = auth.uid());

create policy "özel dikim: kendisi veya yönetici okur" on public.custom_orders
  for select using (customer_id = auth.uid() or public.is_admin());
create policy "özel dikim: müşteri talep açar" on public.custom_orders
  for insert with check (customer_id = auth.uid() and status = 'alindi');
create policy "özel dikim: yönetici günceller" on public.custom_orders
  for update using (public.is_admin());

create policy "cihaz: kendisi yönetir" on public.push_tokens
  for all using (customer_id = auth.uid()) with check (customer_id = auth.uid());
create policy "cihaz: yönetici okur" on public.push_tokens
  for select using (public.is_admin());

create policy "kampanya: yönetici" on public.campaigns
  for all using (public.is_admin()) with check (public.is_admin());

create policy "kupon: müşteri kendi kuponunu görür" on public.campaign_recipients
  for select using (customer_id = auth.uid() or public.is_admin());
create policy "kupon: yönetici yönetir" on public.campaign_recipients
  for all using (public.is_admin()) with check (public.is_admin());

create policy "günlük: yönetici ekler ve okur" on public.admin_access_log
  for all using (public.is_admin()) with check (public.is_admin() and admin_id = auth.uid());

-- Müşterinin göreceği kampanya listesi (kupon + kampanya metni)
create view public.my_offers
with (security_invoker = true) as
select r.campaign_id, r.coupon_code, c.title, c.message, c.discount_percent, c.valid_until
from public.campaign_recipients r
join public.campaigns c on c.id = r.campaign_id
where r.customer_id = auth.uid()
  and (c.valid_until is null or c.valid_until >= current_date);

-- campaigns tablosu RLS ile yalnızca yöneticiye açık; müşteri kendi teklifini
-- görebilsin diye bu okuma kuralı eklenir.
create policy "kampanya: alıcısı olan müşteri okur" on public.campaigns
  for select using (
    exists (select 1 from public.campaign_recipients r
            where r.campaign_id = campaigns.id and r.customer_id = auth.uid())
  );
