import React, { useEffect, useRef, useState } from "react";

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// Turnstile widget supports signup and password-reset verification.
export default function TurnstileCaptcha({ siteKey, onVerify, action = "signup" }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!siteKey) {
      setStatus("Turnstile Site Key configure नहीं है।");
      onVerify("");
      return undefined;
    }

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current !== null) {
        try { window.turnstile.remove(widgetIdRef.current); } catch {}
      }
      containerRef.current.innerHTML = "";
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "auto",
        action,
        callback: token => { setStatus(""); onVerify(token); },
        "expired-callback": () => { onVerify(""); setStatus("Verification expire हो गई। दोबारा verify करें।"); },
        "error-callback": () => { onVerify(""); setStatus("CAPTCHA load नहीं हुआ। Internet जाँचकर फिर प्रयास करें।"); }
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.querySelector('script[data-studyhub-turnstile="true"]');
      if (!script) {
        script = document.createElement("script");
        script.src = SCRIPT_URL;
        script.async = true;
        script.defer = true;
        script.dataset.studyhubTurnstile = "true";
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderWidget);
      script.addEventListener("error", () => setStatus("Cloudflare CAPTCHA script load नहीं हुई।"));
      const poll = window.setInterval(() => {
        if (window.turnstile) {
          window.clearInterval(poll);
          renderWidget();
        }
      }, 150);
      return () => {
        cancelled = true;
        window.clearInterval(poll);
        script.removeEventListener("load", renderWidget);
        if (widgetIdRef.current !== null && window.turnstile) {
          try { window.turnstile.remove(widgetIdRef.current); } catch {}
        }
      };
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch {}
      }
    };
  }, [siteKey, onVerify, action]);

  return (
    <div className="turnstile-widget-wrap">
      <div ref={containerRef} />
      {status && <small role="status">{status}</small>}
    </div>
  );
}
