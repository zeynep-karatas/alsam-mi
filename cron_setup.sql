-- İsteğe bağlı: Supabase üzerinde her 6 saatte bir otomatik fiyat kontrolü çalıştırmak için
-- Dashboard -> Database -> Extensions bölümünden pg_cron ve pg_net eklentilerini açtıktan sonra çalıştırın.
-- YOUR_PROJECT_REF ve YOUR_ANON_KEY kısımlarını kendi bilgilerinizle değiştirin.

select
  cron.schedule(
    'alsam-mi-check-prices-6h',
    '0 */6 * * *',
    $$
    select
      net.http_post(
        url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/check-prices',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer YOUR_ANON_KEY'
        ),
        body := '{}'::jsonb
      );
    $$
  );
