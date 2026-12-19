/**
 * Initializes the shared Supabase client using the public publishable key.
 * All data access is enforced by Postgres Row Level Security (RLS).
 */
(function () {
  const cfg = window.APP_CONFIG;
  if (!cfg || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
    console.error("Missing Supabase configuration in assets/js/config.js");
    window.supabaseClient = null;
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase JS library failed to load.");
    window.supabaseClient = null;
    return;
  }

  window.supabaseClient = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabasePublishableKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    }
  );
})();
