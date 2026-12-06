export const ENV = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '',
};

export function isSupabaseConfigured(): boolean {
  return Boolean(
    ENV.supabaseUrl &&
      ENV.supabaseAnonKey &&
      ENV.supabaseUrl.startsWith('https://') &&
      !ENV.supabaseUrl.includes('YOUR_PROJECT')
  );
}
