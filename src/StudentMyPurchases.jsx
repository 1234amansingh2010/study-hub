import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FolderOpen, History, X } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./StudentMyPurchases.css";

export default function StudentMyPurchases({ profile, language = "hi", materials = [], onOpenMaterial }) {
  const [downloads, setDownloads] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [grants, setGrants] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const hi = language === "hi";

  const loadActivity = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true);
    const [downloadResult, purchaseResult, grantResult] = await Promise.all([
      supabase.from("student_material_downloads").select("material_id,downloaded_at").eq("user_id", profile.id).order("downloaded_at", { ascending: false }),
      supabase.from("student_material_purchases").select("material_id,coin_amount,created_at").eq("user_id", profile.id).order("created_at", { ascending: false }),
      supabase.from("premium_access_grants").select("material_id,grant_all_premium,created_at").eq("user_id", profile.id)
    ]);
    if (!downloadResult.error) setDownloads(downloadResult.data || []);
    if (!purchaseResult.error) setPurchases(purchaseResult.data || []);
    if (!grantResult.error) setGrants(grantResult.data || []);
    setLoading(false);
  }, [profile?.id]);

  useEffect(() => {
    loadActivity();
    const refresh = () => loadActivity();
    window.addEventListener("studyhub-material-activity-updated", refresh);
    window.addEventListener("studyhub-coins-updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("studyhub-material-activity-updated", refresh);
      window.removeEventListener("studyhub-coins-updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [loadActivity]);

  const entries = useMemo(() => {
    const downloadMap = new Map(downloads.map(row => [String(row.material_id), row]));
    const purchaseMap = new Map(purchases.map(row => [String(row.material_id), row]));
    const accessMap = new Map();
    for (const grant of grants) {
      if (grant.grant_all_premium) {
        for (const material of materials) if (material.is_premium) accessMap.set(String(material.id), grant);
      } else if (grant.material_id) accessMap.set(String(grant.material_id), grant);
    }

    return materials.filter(material => {
      if (!material || material.download_enabled !== true || material.is_live_html === true) return false;
      const id = String(material.id);
      return downloadMap.has(id) || purchaseMap.has(id) || accessMap.has(id);
    }).map(material => {
      const id = String(material.id);
      return {
        material,
        downloaded: downloadMap.get(id) || null,
        purchase: purchaseMap.get(id) || null,
        ownerAccess: accessMap.get(id) || null
      };
    }).sort((a, b) => {
      const at = Math.max(new Date(a.downloaded?.downloaded_at || 0).getTime(), new Date(a.purchase?.created_at || 0).getTime(), new Date(a.ownerAccess?.created_at || 0).getTime());
      const bt = Math.max(new Date(b.downloaded?.downloaded_at || 0).getTime(), new Date(b.purchase?.created_at || 0).getTime(), new Date(b.ownerAccess?.created_at || 0).getTime());
      return bt - at;
    });
  }, [materials, downloads, purchases, grants]);

  if (!profile?.id) return null;

  return (
    <>
      <div className="student-my-purchases-wrap">
        <button type="button" className="student-my-purchases-bar" onClick={() => { setOpen(true); loadActivity(); }}>
          <span className="student-my-purchases-icon"><FolderOpen size={19}/></span>
          <span className="student-my-purchases-copy">
            <b>MY PURCHASES & DOWNLOADS</b>
            <small>{hi ? "आपकी खरीदी, अनलॉक और डाउनलोड की गई सामग्री" : "Your purchased, unlocked and downloaded materials"}</small>
          </span>
          <span className="student-my-purchases-count">{loading ? "…" : entries.length}</span>
          <span className="student-my-purchases-arrow">VIEW →</span>
        </button>
      </div>
      {open && (
        <div className="student-my-purchases-backdrop" role="dialog" aria-modal="true" aria-label="My purchases and downloads">
          <section className="student-my-purchases-panel">
            <header>
              <div><span><History size={15}/> STUDY HUB LIBRARY</span><h2>MY PURCHASES</h2><p>{hi ? "Owner द्वारा Download ON की गई सामग्री ही यहाँ दिखाई जाएगी।" : "Only materials with Owner-enabled downloads appear here."}</p></div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close"><X size={20}/></button>
            </header>
            <div className="student-my-purchases-list">
              {entries.length === 0 ? <p className="student-my-purchases-empty">{loading ? (hi ? "लोड हो रहा है…" : "Loading…") : (hi ? "अभी कोई डाउनलोड-योग्य खरीदी या डाउनलोड की गई सामग्री नहीं है।" : "No downloadable purchases or downloads yet.")}</p> : entries.map(({ material, downloaded, purchase, ownerAccess }) => (
                <article key={material.id}>
                  <div className="student-my-purchases-item-icon">{material.is_premium ? "👑" : "📘"}</div>
                  <div className="student-my-purchases-item-copy">
                    <b>{material.title}</b>
                    <small>{[material.subject, material.chapter, material.material_type].filter(Boolean).join(" • ")}</small>
                    <div className="student-my-purchases-tags">
                      {purchase && <span className="coin">🪙 {hi ? "Coins से Unlock" : "Coin unlocked"}</span>}
                      {ownerAccess && <span className="access">🔓 {hi ? "Owner Access" : "Owner access"}</span>}
                      {downloaded && <span className="downloaded"><Download size={11}/> {hi ? "डाउनलोड किया" : "Downloaded"}</span>}
                    </div>
                  </div>
                  <button type="button" className="student-my-purchases-open" onClick={() => onOpenMaterial?.(material)}>{hi ? "खोलें" : "Open"}</button>
                </article>
              ))}
            </div>
            <footer>🔒 {hi ? "Download उपलब्धता Owner की सेटिंग के अनुसार है।" : "Download availability follows the Owner's setting."}</footer>
          </section>
        </div>
      )}
    </>
  );
}
