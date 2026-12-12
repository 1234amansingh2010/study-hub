import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const isPWA =
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

const authStorage = isPWA ? window.localStorage : window.sessionStorage;

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: authStorage,
    storageKey: isPWA ? "study-hub-pwa-auth" : "study-hub-web-auth",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
