-- Yeni Supabase projelerinde public şemadaki tablolara otomatik yetki verilmiyor.
-- Erişimi yine RLS kuralları sınırlar; burada yalnızca rollerin tabloya dokunabilmesi sağlanır.

grant usage on schema public to anon, authenticated, service_role;

-- Sunucu fonksiyonları (servis anahtarı) her şeye erişir
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Giriş yapmamış kullanıcı yalnızca onay metinlerini okuyabilir
grant select on public.consent_texts to anon;

-- Giriş yapmış kullanıcılar (müşteri ve yönetici); satır erişimini RLS belirler
grant select, update on public.profiles to authenticated;
grant select, insert on public.measurements to authenticated;
grant select, insert on public.consent_texts to authenticated;
grant select, insert on public.consent_records to authenticated;
grant select, insert, update on public.custom_orders to authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
grant select, insert, update, delete on public.campaigns to authenticated;
grant select, insert, update, delete on public.campaign_recipients to authenticated;
grant select, insert on public.admin_access_log to authenticated;
grant select on public.admins to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Görünümler (security_invoker: alttaki tabloların RLS'i geçerli)
grant select on public.current_measurements, public.consent_status, public.my_offers to authenticated;

grant execute on function public.is_admin() to anon, authenticated, service_role;
