-- Tetikleyici fonksiyonları API'den çağrılamaz (tetikleyiciler yine çalışır).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.consent_records_fill_ip() from public, anon, authenticated;
revoke execute on function public.custom_orders_attach_measurement() from public, anon, authenticated;
revoke execute on function public.consent_records_immutable() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
-- Hedefleme yalnızca giriş yapmış kullanıcıya açık; içeride yönetici kontrolü var.
revoke execute on function public.find_customers_for_size(text, text, text, text) from public, anon;
grant execute on function public.find_customers_for_size(text, text, text, text) to authenticated;
