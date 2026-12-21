# Adnan Kızıltaş mobil uygulaması

Erkek giyim mağazası Adnan Kızıltaş için müşteri uygulaması (iPhone ve Android) ve mağaza yönetim paneli.

| Klasör | İçerik |
| --- | --- |
| `apps/mobile` | Müşteri uygulaması: Expo (React Native), Expo Router |
| `apps/admin` | Yönetim paneli: Next.js, yalnızca yöneticiler |
| `supabase/migrations` | Veritabanı şeması ve erişim kuralları (RLS) |
| `supabase/functions` | Sunucu fonksiyonları: ikas ürünleri, kampanya gönderimi, hesap silme |

## Uygulamada neler var

- **Giriş:** Apple, Google veya SMS kodu ile. Ad ve e-posta hesaptan otomatik gelir.
- **KVKK ve izinler:** Aydınlatma metni (zorunlu), ölçü verisi için açık rıza ve kanal kanal ticari ileti onayı (bildirim, SMS, e-posta, arama). Her karar tarih, saat, IP, cihaz ve onaylanan metin sürümüyle **değiştirilemez** bir kayıt olarak tutulur. Hesap silinse de onay kayıtları yasal ispat için kalır.
- **Ölçü kartı:** Boy, kilo, göğüs, bel, basen, omuz, kol, yaka, iç bacak, ayakkabı; ceket, pantolon, gömlek bedeni ve kalıp tercihi. Her güncelleme yeni kayıt olarak saklanır, terzinin girdiği ölçü "doğrulanmış" olarak işaretlenir.
- **Özel dikim talebi:** Talep açılınca müşterinin güncel ölçüsü otomatik eklenir. Durum takibi: alındı, kesimde, prova, hazır.
- **Bana özel teklifler:** Müşteriye tanımlanan kişisel kuponlar ana sayfada görünür.
- **Mağaza:** Ürünler ikas'tan sunucu fonksiyonu üzerinden çekilir.
- **Hesap silme:** Apple kuralı gereği uygulama içinden.

## Yönetim panelinde neler var

- Müşteri listesi ve arama, müşteri kartı (ölçü geçmişi, onay geçmişi, talepler). Kart her açıldığında erişim günlüğüne yazılır.
- Terzinin aldığı ölçüyü "doğrulanmış" olarak girme.
- Özel dikim talepleri ve durum güncelleme.
- **Hedefli kampanya:** "Ceket bedeni 48, bildirim izni var" gibi filtreyle müşterileri bulur, her birine tek kullanımlık kod üretir, bildirim gönderir.
- KVKK onay kayıtları ve CSV dışa aktarma.

## Kurulum

### 1. Supabase projesi
1. [supabase.com](https://supabase.com) üzerinde bir proje açın (bölge olarak Avrupa önerilir; KVKK yurt dışı aktarım şartlarını avukatınızla değerlendirin).
2. Supabase CLI ile bağlanın ve şemayı yükleyin:
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-kimliği>
   npx supabase db push
   psql "$DATABASE_URL" -f supabase/seed.sql   # onay metinlerinin taslakları
   ```
3. **Authentication > Providers** altında Apple, Google ve Phone (SMS) girişlerini açın. Yönlendirme adresine `adnankiziltas://giris` ekleyin.
4. Yönetici hesabı: Authentication > Users'tan e-posta ve şifreyle kullanıcı oluşturun, sonra SQL Editor'da:
   ```sql
   insert into public.admins (user_id, role) values ('<kullanıcı-id>', 'owner');
   ```

### 2. Sunucu fonksiyonları
```bash
npx supabase secrets set IKAS_STORE_NAME=<mağaza-adı> IKAS_CLIENT_ID=<...> IKAS_CLIENT_SECRET=<...> STORE_PUBLIC_URL=https://adnankiziltas.com
npx supabase functions deploy ikas-products
npx supabase functions deploy send-campaign
npx supabase functions deploy delete-account
```
ikas anahtarları: ikas paneli > Uygulamalar > Private App; `read_products`, `read_customers`, `read_campaigns`, `write_campaigns` yetkileri.

### 3. Mobil uygulama
```bash
cd apps/mobile
cp .env.example .env    # Supabase URL ve anon key
npm install
npx expo start
```
App Store ve Google Play derlemesi EAS ile yapılır: `npx eas-cli@latest build --platform all`.

### 4. Yönetim paneli
```bash
cd apps/admin
cp .env.example .env.local
npm install
npm run dev
```
Yayın için Vercel önerilir (ortam değişkenlerini Vercel'e de girin).

## Henüz tamamlanmayanlar

- **ikas bağlantısı:** Ürün sorgusu mağazanın gerçek verisiyle doğrulandı. Kampanya ve kupon oluşturma (`createCampaign`, `addCouponsToCampaign`) şemaya göre yazıldı ama gerçek mağazada henüz çalıştırılmadı; ilk kampanyada küçük bir test yapılmalı. Sunucu tarafı için ikas Private App anahtarları (`IKAS_CLIENT_ID`, `IKAS_CLIENT_SECRET`) gerekiyor.
- **SMS ve İYS:** SMS sağlayıcısı (ör. Netgsm, İleti Merkezi) seçilince `sendSms` ve İYS'ye onay bildirimi eklenecek.
- **Onay metinleri:** `supabase/seed.sql` içindeki metinler taslaktır; KVKK avukatınız onaylamalıdır.
- Uygulama simgesi, açılış ekranı ve marka yazı tipleri.

## Telefona deneme sürümü

`main` dalına her gönderimde Expo, `apps/mobile/.eas/workflows/build.yml` ile Android deneme sürümünü (APK) derler. Derlemeler expo.dev'de `adnan-kiziltas-app` projesinin Workflows bölümünde görünür. Uygulamaya Supabase'de açılan bir hesapla "E-posta ve şifreyle giriş" üzerinden girilebilir.
