# Alsam mı? 🛍️

Farklı e-ticaret uygulamaları, sosyal medya hesapları ve web sitelerindeki dağınık favorileri tek bir çatı altında toplayan, **kullanıcı silene kadar ürünleri kalıcı olarak saklayan** ve **fiyat düşüşlerini takip eden** kişisel Android alışveriş asistanı.

---

## 🎯 Çözdüğü Problem
Online alışveriş yaparken beğenilen ürünler Trendyol, Hepsiburada, Zara, Instagram butikleri ve farklı web siteleri arasında dağılır; sepetler sıfırlanır veya ürünler unutulur. **Alsam mı?**, tüm favori kaynaklarını tek bir tam ekran deneyimde birleştirir ve fiyat düştüğünde kullanıcıyı bilgilendirir.

---

## ✨ Öne Çıkan Özellikler

* **Tam Ekran Mağaza Vitrini & Kişisel Hesaplar:** Uygulama içindeki mağaza çubuğu üzerinden Trendyol, Zara, Hepsiburada gibi sitelerin yanı sıra birden fazla özel Instagram (`@butik`) ve TikTok mağaza hesabı ayrı ayrı eklenip tam ekran gezilebilir.
* **Tek Dokunuşla Akıllı Ürün Çekme (DOM Extraction):** Uygulama içi `WebView` üzerinde gezerken tek bir kalp butonuna basıldığında enjekte edilen JavaScript (`JSON-LD`, `OpenGraph` ve mağaza DOM seçicileri) ürün fotoğrafını, adını ve güncel fiyatını form doldurmadan otomatik çeker.
* **Android Paylaş Menüsü (`Share Intent`) & Ekran Görüntüsü Desteği:** Başka bir uygulamadan paylaşılan ürün linklerini arka planda sessizce işler; paylaşılan ekran görüntülerini ise `expo-file-system` ile kalıcı olarak cihaza kaydeder.
* **Kalıcı Favoriler & Fiyat Geçmişi:** Stok bitse veya link değişse bile ürünler kullanıcı silene kadar listede kalır. Eklenme fiyatı, güncel fiyat ve **görülen en düşük fiyat** karşılaştırılır.
* **Bulut Fiyat Takibi & Bildirim Altyapısı:** Supabase PostgreSQL veritabanı ve Deno Edge Functions ile zamanlanmış fiyat kontrolü ve `expo-notifications` üzerinden düşüş bildirimi desteği.

---

## 🛠️ Kullanılan Teknolojiler

| Katman | Teknolojiler |
| :--- | :--- |
| **Mobil Uygulama** | React Native, Expo (SDK 58), TypeScript |
| **Uygulama İçi Tarayıcı & Paylaşım** | `react-native-webview`, `expo-share-intent`, `expo-file-system` |
| **Bildirim & Cihaz Depolama** | `expo-notifications`, `AsyncStorage` |
| **Backend & Veritabanı** | Supabase (PostgreSQL, Row Level Security), Deno Edge Functions |
| **Derleme & Dağıtım** | EAS Build (Android `.apk`) |

---

## 📂 Proje Yapısı

```text
alsam-mi/
├── App.tsx                          # Ana ekran, filtreleme, paylaşım akışı ve durum yönetimi
├── src/
│   ├── components/
│   │   ├── BrowseScreen.tsx         # Tam ekran WebView tarayıcı ve tek tıkla ekleme
│   │   ├── FavoriteCard.tsx         # Trendyol tarzı favori kartları (liste / ızgara)
│   │   ├── FavoriteDetailModal.tsx  # Fiyat geçmişi, manuel güncelleme ve notlar
│   │   ├── SilentShareExtractor.tsx # Android Share Intent için arka plan veri çekici
│   │   ├── StoresSheet.tsx          # Özel Instagram / TikTok / Web mağaza yönetimi
│   │   ├── NotificationsModal.tsx   # Fiyat düşüş bildirimleri geçmişi
│   │   └── SettingsModal.tsx        # Takip tercihleri ve bulut durumu
│   ├── services/                    # Supabase, cihaz kaydı, yerel önbellek ve mağaza servisleri
│   └── utils/                       # Fiyat biçimlendirme ve WebView DOM çıkarıcı betiği
└── supabase/
    ├── schema.sql                   # PostgreSQL tabloları ve indeksler
    ├── cron_setup.sql               # Zamanlanmış otomatik fiyat kontrolü
    └── functions/                   # extract-product ve check-prices Edge Function'ları
```

---

## 🚀 Kurulum ve Çalıştırma

### 1. Geliştirme Ortamı
```bash
npm install
npm start
```

### 2. Bulut Altyapısı (İsteğe Bağlı — Supabase)
1. Supabase projenizde `supabase/schema.sql` betiğini çalıştırın.
2. `.env.example` dosyasını `.env` olarak kopyalayıp `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_ANON_KEY` değerlerini girin.
3. Edge Function'ları dağıtın:
   ```bash
   npx supabase functions deploy extract-product --no-verify-jwt
   npx supabase functions deploy check-prices --no-verify-jwt
   ```

### 3. Android `.apk` Derlemesi
```bash
npx eas-cli build -p android --profile preview
```
