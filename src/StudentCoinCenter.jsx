import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { Coins, Gift, Copy, History, ArrowLeft, Sparkles, Crown, Users } from "lucide-react";
import "./StudentCoinCenter.css";

export default function StudentCoinCenter({ profile, language = "hi", onClose, onPurchase }) {
  const hi = language === "hi";
  const [wallet, setWallet] = useState({ balance: 0, referral_code: "", welcome_required: false });
  const [referrals, setReferrals] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [tab, setTab] = useState("home");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true); setError("");
    try {
      const { data: userData } = await supabase.auth.getUser();
      const referralCode = userData?.user?.user_metadata?.referral_code || localStorage.getItem("studyhub-referral-code") || new URLSearchParams(window.location.search).get("ref") || null;
      const { data: init, error: initError } = await supabase.rpc("initialize_student_coin_wallet", { p_referral_code: referralCode });
      if (initError) throw initError;
      setWallet(init || { balance: 0, referral_code: "" });
      if (init?.welcome_required) setWelcome(true);
      localStorage.removeItem("studyhub-referral-code");
      const [r, t, p] = await Promise.all([
        supabase.from("student_referrals").select("id,referred_id,reward_coins,status,created_at").eq("referrer_id", profile.id).order("created_at", { ascending: false }),
        supabase.from("student_coin_transactions").select("id,amount,transaction_type,description,created_at").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(100),
        supabase.from("student_material_purchases").select("id,material_id,coin_amount,rupee_value,created_at,materials(title,subject,chapter,material_type)").eq("user_id", profile.id).order("created_at", { ascending: false })
      ]);
      if (r.error) throw r.error; if (t.error) throw t.error; if (p.error) throw p.error;
      setReferrals(r.data || []); setTransactions(t.data || []); setPurchases(p.data || []);
    } catch (e) { setError(e?.message || (hi ? "Coin जानकारी लोड नहीं हुई।" : "Could not load coin details.")); }
    finally { setLoading(false); }
  }, [profile?.id, hi]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const refresh = () => load();
    window.addEventListener("studyhub-coins-updated", refresh);
    return () => window.removeEventListener("studyhub-coins-updated", refresh);
  }, [load]);

  const referralUrl = wallet.referral_code ? `${window.location.origin}/?ref=${encodeURIComponent(wallet.referral_code)}` : "";
  async function shareReferral() {
    if (!referralUrl) return;
    const shareText = (hi ? "Study Hub पर जुड़ो और पढ़ाई करो: " : "Join Study Hub and start learning: ") + referralUrl;
    if (navigator.share) { try { await navigator.share({ title: "Study Hub Referral", text: shareText, url: referralUrl }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    window.open("https://wa.me/?text=" + encodeURIComponent(shareText), "_blank", "noopener,noreferrer");
  }

  async function copyReferral() {
    if (!referralUrl) return;
    try { await navigator.clipboard.writeText(referralUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setError(hi ? "लिंक कॉपी नहीं हुआ।" : "Could not copy the link."); }
  }

  if (!profile?.id) return null;
  return (
    <section className="sh-coin-page">
      <header className="sh-coin-hero">
        <div className="sh-coin-hero-top">
          <span className="sh-coin-kicker"><Sparkles size={15}/> STUDY HUB REWARDS</span>
          {onClose && <button type="button" className="sh-coin-close" onClick={onClose}>✕ {hi ? "बंद करें" : "Close"}</button>}
        </div>
        <div className="sh-coin-title-row"><div><h2>{hi ? "प्रीमियम कॉइन वॉलेट" : "Premium Coin Wallet"}</h2><p>{hi ? "पहली बार स्वागत पर 5 Free Coins पाएँ, दोस्तों को आमंत्रित करके और Coins कमाएँ।" : "Get 5 free welcome coins on your first visit, then earn more by inviting friends."}</p></div><div className="sh-coin-emblem"><Coins size={34}/></div></div>
        <div className="sh-coin-balance"><span>{hi ? "आपका बैलेंस" : "YOUR BALANCE"}</span><strong>🪙 {loading ? "…" : Number(wallet.balance || 0).toLocaleString("en-IN")}</strong><small>1 Coin = ₹1 non-cash Study Hub credit · No withdrawal or transfer</small></div>
      </header>
      <nav className="sh-coin-tabs">
        <button className={tab === "home" ? "active" : ""} onClick={() => setTab("home")}><Coins size={16}/>{hi ? "वॉलेट" : "Wallet"}</button>
        <button className={tab === "refer" ? "active" : ""} onClick={() => setTab("refer")}><Gift size={16}/>{hi ? "रेफर करें" : "Refer"}</button>
        <button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}><History size={16}/>{hi ? "Coin History" : "Coin History"}</button>
        <button className={tab === "purchases" ? "active" : ""} onClick={() => setTab("purchases")}><Crown size={16}/>{hi ? "खरीदारी" : "Purchases"}</button>
      </nav>
      {error && <p className="sh-coin-error">{error}</p>}
      {tab === "home" && <div className="sh-coin-content">
        <div className="sh-coin-info-grid">
          <article><Users/><b>{referrals.length}</b><span>{hi ? "सफल रेफरल" : "Successful referrals"}</span></article>
          <article><Crown/><b>{purchases.length}</b><span>{hi ? "अनलॉक सामग्री" : "Materials unlocked"}</span></article>
        </div>
        <div className="sh-coin-rule"><h3>🎁 {hi ? "कॉइन कैसे मिलेंगे?" : "How to earn coins"}</h3><p>{hi ? "अपना Referral Link दोस्त को भेजें। दोस्त आपके लिंक से नया Student Account बनाए और पहली बार सफलतापूर्वक Login करे, तभी आपको 3 Premium Coins मिलेंगे।" : "Share your referral link. When a friend registers through it and successfully logs in for the first time, you earn 3 Premium Coins."}</p></div>
        <div className="sh-coin-rule"><h3>👑 {hi ? "Premium सामग्री कैसे अनलॉक करें?" : "How to unlock premium material"}</h3><p>{hi ? "हर 1 Coin = ₹1 का non-cash Study Hub credit है। Coins निकाल या दूसरे account में भेज नहीं सकते। सामग्री की Discount Price के बराबर Coins होने पर उसे अनलॉक कर सकते हैं। कीमत पूरी संख्या में Coins में बदली जाएगी।" : "Each coin is ₹1 in non-cash Study Hub credit. Coins cannot be withdrawn or transferred. Unlock a material when your balance covers its displayed discount price; fractional prices are rounded up to whole coins."}</p></div>
        <button className="sh-coin-primary" onClick={() => setTab("refer")}>🚀 {hi ? "दोस्तों को Invite करें" : "Invite friends"}</button>
      </div>}
      {tab === "refer" && <div className="sh-coin-content">
        <h3>🎉 {hi ? "आपका खास Referral Link" : "Your personal referral link"}</h3>
        <p>{hi ? "इसे दोस्तों के साथ शेयर करें। एक योग्य नए Student के पहली बार Login करने पर आपको 3 Coins मिलेंगे।" : "Share this with friends. Earn 3 coins when an eligible new student logs in for the first time."}</p>
        <div className="sh-coin-link"><span>{referralUrl || (loading ? "Loading…" : "—")}</span><button onClick={copyReferral} disabled={!referralUrl}><Copy size={16}/>{copied ? (hi ? "कॉपी हो गया" : "Copied") : (hi ? "कॉपी" : "Copy")}</button></div>
        <div className="sh-coin-share-actions">
          <button className="sh-coin-primary" disabled={!referralUrl} onClick={shareReferral}>🚀 {hi ? "दोस्त को Invite करें — Share करें" : "Invite a friend — Share"}</button>
          <button type="button" disabled={!referralUrl} onClick={() => window.open("https://wa.me/?text=" + encodeURIComponent((hi ? "Study Hub पर पढ़ाई करें और Premium सामग्री अनलॉक करें: " : "Join Study Hub: ") + referralUrl), "_blank", "noopener,noreferrer")}>WhatsApp</button>
          <button type="button" disabled={!referralUrl} onClick={() => window.open("https://t.me/share/url?url=" + encodeURIComponent(referralUrl) + "&text=" + encodeURIComponent(hi ? "Study Hub पर जुड़ो!" : "Join Study Hub!"), "_blank", "noopener,noreferrer")}>Telegram</button>
          <button type="button" disabled={!referralUrl} onClick={() => window.location.href = "sms:?body=" + encodeURIComponent((hi ? "Study Hub पर जुड़ो: " : "Join Study Hub: ") + referralUrl)}>SMS</button>
        </div>
        <div className="sh-coin-rule"><b>{hi ? "ध्यान दें" : "Please note"}</b><p>{hi ? "एक नए अकाउंट पर केवल एक बार reward मिलेगा। खुद के लिंक से खुद को refer करना मान्य नहीं है।" : "Only one reward is issued per new account. Self-referrals are not eligible."}</p></div>
      </div>}
      {tab === "history" && <div className="sh-coin-content">
        <h3>{hi ? "आपकी Coin Activity" : "Your coin activity"}</h3>
        {transactions.length === 0 && <p className="sh-coin-empty">{hi ? "अभी कोई Coin Activity नहीं है।" : "No coin activity yet."}</p>}
        {transactions.map(x => <article className="sh-coin-history-row" key={x.id}><div><b>{x.description}</b><small>{new Date(x.created_at).toLocaleString()}</small></div><strong className={x.amount >= 0 ? "positive" : "negative"}>{x.amount > 0 ? "+" : ""}{x.amount} 🪙</strong></article>)}
      </div>}
      {tab === "purchases" && <div className="sh-coin-content">
        <h3>{hi ? "आपकी अनलॉक की गई सामग्री" : "Your unlocked materials"}</h3>
        {purchases.length === 0 && <p className="sh-coin-empty">{hi ? "अभी कोई सामग्री अनलॉक नहीं की।" : "No materials unlocked yet."}</p>}
        {purchases.map(x => <article className="sh-coin-history-row" key={x.id}><div><b>{x.materials?.title || "Premium Study Material"}</b><small>{x.materials?.subject || ""} {x.materials?.chapter || ""} · {new Date(x.created_at).toLocaleDateString()}</small></div><strong>{x.coin_amount} 🪙</strong></article>)}
      </div>}
      {welcome && <div className="sh-coin-modal-backdrop" role="dialog" aria-modal="true"><div className="sh-coin-modal"><span>🎊 FIRST LOGIN REWARD GUIDE</span><h2>{hi ? "Premium Coin System में आपका स्वागत है!" : "Welcome to Premium Coins!"}</h2><p>{hi ? "Study Hub में पहली बार आने पर आपको 5 Free Coins मिलते हैं। फिर अपना Referral Link दोस्तों को भेजें—हर योग्य नए दोस्त के पहली बार सफल Login पर आपको 3 Coins मिलेंगे। Coins से Premium Study Material अनलॉक करें।" : "You receive 5 free coins the first time you open the Coin Center. Then invite friends with your referral link: earn 3 coins when each eligible new friend logs in successfully for the first time. Use coins to unlock premium study material."}</p><div className="sh-coin-modal-reward">🎁 🪙 +5 FREE COINS <small>{hi ? "पहली बार स्वागत बोनस — एक बार" : "one-time first-visit welcome bonus"}</small></div><div className="sh-coin-rule"><b>{hi ? "और Coins कैसे कमाएँ?" : "Want to earn more?"}</b><p>{hi ? "हर योग्य नए दोस्त के पहली बार सफल Login पर आपको 3 अतिरिक्त Coins मिलेंगे।" : "Earn 3 additional coins when each eligible new friend completes their first successful login."}</p></div><button className="sh-coin-primary" onClick={() => { setWelcome(false); setTab("refer"); }}> {hi ? "समझ गया — Referral Link देखें" : "Got it — Show my link"} </button><button className="sh-coin-dismiss" onClick={() => setWelcome(false)}>{hi ? "अभी नहीं" : "Not now"} ✕</button></div></div>}
    </section>
  );
}
