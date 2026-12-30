import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const isPWA =
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

// Keep web sessions across browser/app restarts so returning students do not
// need to enter their password every time. Migrate the previous tab-scoped key.
const WEB_AUTH_KEY = "study-hub-web-auth";
if (!isPWA) {
  try {
    if (!window.localStorage.getItem(WEB_AUTH_KEY)) {
      const previousSession = window.sessionStorage.getItem(WEB_AUTH_KEY);
      if (previousSession) window.localStorage.setItem(WEB_AUTH_KEY, previousSession);
    }
  } catch (error) {
    console.warn("Could not migrate the existing Study Hub session storage.", error);
  }
}
const authStorage = window.localStorage;

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: authStorage,
    storageKey: isPWA ? "study-hub-pwa-auth" : "study-hub-web-auth",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    experimental: { passkey: true }
  }
});
