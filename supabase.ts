import { createClient } from "@supabase/supabase-js";

const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const configuredPublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(
  configuredUrl && configuredPublishableKey,
);

// Build-safe placeholders allow a build before environment variables are
// added. Authentication and live data require the real public values.
const supabaseUrl =
  configuredUrl ?? "https://placeholder.supabase.co";
const supabasePublishableKey =
  configuredPublishableKey ?? "sb_publishable_replace_me";

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
