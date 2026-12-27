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
  const [busy, setBusy] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [message, setMessage] = useState("");
  const [pushUnavailable, setPushUnavailable] = useState(false);
  const hi = language === "hi";

  const subscribe = useCallback(async () => {
    if (!profile?.id || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setMessage(hi ? "इस ब्राउज़र में Push Notification उपलब्ध नहीं है।" : "Push notifications are not supported in this browser.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data: keyData, error: keyError } = await supabase.functions.invoke(
        "manage-web-push-subscription",
        { body: { action: "public-key" } }
      );
      if (keyError) throw keyError;
      if (keyData?.configured === false || !keyData?.publicKey) {
        setPushUnavailable(true);
        setIsSubscribed(false);
        setMessage(keyData?.message || (hi ? "मोबाइल Push सेवा अभी उपलब्ध नहीं है। Website की सूचनाएँ चलती रहेंगी।" : "Mobile push is not configured yet. In-site notifications will continue working."));
        return;
      }
      setPushUnavailable(false);

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeBase64Url(keyData.publicKey)
        });
      }

      const { error: saveError } = await supabase.functions.invoke(
        "manage-web-push-subscription",
        { body: { action: "subscribe", subscription: subscription.toJSON() } }
      );
      if (saveError) throw saveError;
      setIsSubscribed(true);
      setPermission("granted");
      setMessage(hi ? "मोबाइल Push Notification चालू हो गया है।" : "Mobile push notifications are enabled.");
    } catch (error) {
      setIsSubscribed(false);
      setMessage(error?.message || (hi ? "Push Notification चालू नहीं हो पाया।" : "Could not enable push notifications."));
    } finally {
      setBusy(false);
    }
  }, [profile?.id, hi]);

  // If permission was granted earlier, silently register this browser again after login.
  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      subscribe();
    }
  }, [subscribe]);

  if (profile?.role !== "student" || permission === "unsupported") return null;
  if (permission === "denied") {
    return <aside className="category-card" style={{ margin: "14px 0", border: "1px solid #dc2626" }}>
      <strong>🔕 {hi ? "Push Notification Block है" : "Push notifications are blocked"}</strong>
      <p>{hi ? "मोबाइल ब्राउज़र की Site Settings में जाकर Notifications को Allow करें।" : "Allow notifications in your mobile browser's site settings."}</p>
    </aside>;
  }

  return <aside className="category-card" style={{ margin: "14px 0", border: "1px solid #d4af37" }}>
    <strong>🔔 {hi ? "मोबाइल पर तुरंत सूचना पाएँ" : "Get instant mobile notifications"}</strong>
    <p>{hi ? "नई क्लास, नोट्स और जरूरी घोषणाओं की सूचना मोबाइल पर पाने के लिए अनुमति दें।" : "Allow notifications for new lessons, notes and important announcements."}</p>
    {message && <p role="status">{message}</p>}
    {!pushUnavailable && (permission !== "granted" || !isSubscribed) && <button className="primary-btn" type="button" onClick={async () => {
      if (typeof Notification === "undefined") return;
      setBusy(true);
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        // Subscribe in the same user action so mobile browsers retain user activation.
        await subscribe();
      } else {
        setBusy(false);
        setMessage(hi ? "Permission नहीं मिली। आप ब्राउज़र Settings में इसे बाद में Allow कर सकते हैं।" : "Permission was not granted. You can allow it later in browser settings.");
      }
    }} disabled={busy}>
      {busy ? "…" : permission === "granted" ? (hi ? "फिर से कोशिश करें" : "Try again") : hi ? "मोबाइल Notification चालू करें" : "Enable mobile notifications"}
    </button>}
  </aside>;
}
