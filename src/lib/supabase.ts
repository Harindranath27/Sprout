import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
let initializationError: string | null = null;

export function getSupabaseClient(): { client: SupabaseClient | null; error: string | null } {
  if (client || initializationError) return { client, error: initializationError };

  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    initializationError = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.';
    return { client: null, error: initializationError };
  }

  try {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return { client, error: null };
  } catch (error) {
    initializationError = error instanceof Error ? `Could not initialize Supabase: ${error.message}` : 'Could not initialize Supabase.';
    return { client: null, error: initializationError };
  }
}
