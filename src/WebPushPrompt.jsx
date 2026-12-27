import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

function decodeBase64Url(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export default function WebPushPrompt({ profile, language = "hi" }) {
  const [permission, setPermission] = useState(
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );
  const [publicKey, setPublicKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [message, setMessage] = useState("");
  const [configError, setConfigError] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);
  const hi = language === "hi";

  const loadPublicKey = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke(
      "manage-web-push-subscription",
      { body: { action: "public-key" } }
    );
    if (error) throw error;
    if (!data?.configured || !data?.publicKey) {
      throw new Error(data?.message || (hi
        ? "मोबाइल Push सेवा अभी Server पर configure नहीं है। Website की सूचनाएँ चलती रहेंगी।"
        : "Mobile push is not configured on the server yet. In-site notifications will continue working."));
    }
    setPublicKey(data.publicKey);
    setConfigError("");
    return data.publicKey;
  }, [hi]);

  const saveBrowserSubscription = useCallback(async (key) => {
    if (!profile?.id || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error(hi ? "इस Browser में Web Push उपलब्ध नहीं है।" : "Web Push is not supported in this browser.");
    }
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeBase64Url(key)
      });
    }
    const { error } = await supabase.functions.invoke(
      "manage-web-push-subscription",
      { body: { action: "subscribe", subscription: subscription.toJSON() } }
    );
    if (error) throw error;
    setIsSubscribed(true);
    setPermission("granted");
    setMessage(hi ? "मोबाइल Push Notification चालू हो गया है।" : "Mobile push notifications are enabled.");
  }, [profile?.id, hi]);

  // Show the in-page permission dialog once per student login while permission is
  // still undecided or blocked. A granted permission is silently re-registered.
  useEffect(() => {
    if (profile?.role !== "student" || !profile?.id) return;
    if (typeof Notification === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPermission("unsupported");
      return;
    }

    let active = true;
    const currentPermission = Notification.permission;
    setPermission(currentPermission);
    setShowPrompt(currentPermission !== "granted");
    setMessage("");

    (async () => {
      try {
        const key = await loadPublicKey();
        if (!active) return;
        if (currentPermission === "granted") {
          await saveBrowserSubscription(key);
        }
      } catch (error) {
        if (!active) return;
        setConfigError(error?.message || (hi ? "Push सेवा उपलब्ध नहीं है।" : "Push service is unavailable."));
      }
    })();

    return () => { active = false; };
  }, [profile?.id, profile?.role, loadPublicKey, saveBrowserSubscription, hi]);

  const enableNotifications = async () => {
    if (permission === "denied") {
      setMessage(hi
        ? "Chrome में Site Settings → Notifications → Allow करें। इसके बाद STUDY HUB दोबारा खोलें।"
        : "In Chrome, open Site settings → Notifications → Allow, then reopen STUDY HUB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const key = publicKey || await loadPublicKey();
      // This call is made directly from the student's button tap, as required by browsers.
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setMessage(hi
          ? "अनुमति नहीं मिली। अगली Login पर फिर से पूछा जाएगा।"
          : "Permission was not granted. We will ask again at your next login.");
        return;
      }
      await saveBrowserSubscription(key);
      setShowPrompt(false);
    } catch (error) {
      setMessage(error?.message || (hi ? "Push Notification चालू नहीं हो पाया।" : "Could not enable push notifications."));
    } finally {
      setBusy(false);
    }
  };

  if (profile?.role !== "student" || permission === "unsupported" || isSubscribed || !showPrompt) return null;

  return (
    <div role="presentation" style={{
      position: "fixed", inset: 0, zIndex: 10050, display: "grid", placeItems: "center",
      padding: 18, background: "rgba(2,6,23,.78)", backdropFilter: "blur(7px)"
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="sh-webpush-title" style={{
        width: "min(100%, 420px)", padding: 22, borderRadius: 22,
        border: "1px solid #d4af37", color: "#f8fafc",
        background: "linear-gradient(145deg,#111827,#172554 58%,#312e81)",
        boxShadow: "0 24px 80px #000a", textAlign: "center"
      }}>
        <div style={{ fontSize: 38, marginBottom: 8 }}>🔔</div>
        <h2 id="sh-webpush-title" style={{ margin: "0 0 9px", fontSize: 21, color: "#fde68a" }}>
          {hi ? "तुरंत मोबाइल Notification पाएँ" : "Get instant mobile notifications"}
        </h2>
        <p style={{ margin: "0 0 16px", lineHeight: 1.55, color: "#e2e8f0", fontSize: 14 }}>
          {hi
            ? "नया Study Material, महत्वपूर्ण घोषणा और अन्य STUDY HUB Notifications आपके मोबाइल पर आएँगे—वेबसाइट बंद होने पर भी।"
            : "Get new study materials, important announcements and other STUDY HUB notifications—even when the website is closed."}
        </p>
        {configError && <p role="status" style={{ color: "#fca5a5", fontSize: 12, lineHeight: 1.5 }}>{configError}</p>}
        {message && <p role="status" style={{ color: "#fde68a", fontSize: 12, lineHeight: 1.5 }}>{message}</p>}
        {permission === "denied" ? (
          <p style={{ color: "#fecaca", fontSize: 13, lineHeight: 1.5 }}>
            {hi
              ? "इस Site की Permission पहले Block की गई है। Chrome की Site Settings में जाकर Notifications को Allow करें। Browser Block हटाए बिना वेबसाइट दोबारा System Permission Popup नहीं खोल सकती।"
              : "Notifications were previously blocked. Allow them in Chrome Site settings. The browser will not show its native permission prompt again until the block is removed."}
          </p>
        ) : (
          <button type="button" className="primary-btn" onClick={enableNotifications}
            disabled={busy || Boolean(configError)}
            style={{ width: "100%", marginTop: 8, minHeight: 46 }}>
            {busy ? (hi ? "कृपया प्रतीक्षा करें…" : "Please wait…")
              : hi ? "हाँ, Notification Allow करें" : "Allow notifications"}
          </button>
        )}
        <button type="button" onClick={() => setShowPrompt(false)} style={{
          width: "100%", marginTop: 10, padding: "10px 14px", borderRadius: 11,
          border: "1px solid #64748b", background: "#ffffff12", color: "#e2e8f0",
          fontWeight: 700, cursor: "pointer"
        }}>
          {hi ? "अभी नहीं" : "Not now"}
        </button>
      </section>
    </div>
  );
}
