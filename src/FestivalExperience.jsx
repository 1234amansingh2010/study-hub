import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const FESTIVAL_THEMES = [
  { key: "new-year", match: ["new year"], month: 1, day: 1, hi: "नववर्ष की हार्दिक शुभकामनाएँ", en: "Happy New Year", emoji: "🎆", subtitleHi: "नई उम्मीदें • नए लक्ष्य • नई सफलता", subtitleEn: "New hopes • New goals • New success" },
  { key: "youth-day", match: ["national youth day"], month: 1, day: 12, hi: "राष्ट्रीय युवा दिवस", en: "National Youth Day", emoji: "🚀", subtitleHi: "युवा शक्ति • उज्ज्वल भविष्य", subtitleEn: "Young minds • Bright future" },
  { key: "republic-day", match: ["republic day"], month: 1, day: 26, hi: "गणतंत्र दिवस की हार्दिक शुभकामनाएँ", en: "Happy Republic Day", emoji: "🇮🇳", subtitleHi: "संविधान • एकता • गौरव", subtitleEn: "Constitution • Unity • Pride" },
  { key: "womens-day", match: ["international womens day", "international women's day"], month: 3, day: 8, hi: "अंतरराष्ट्रीय महिला दिवस", en: "International Women's Day", emoji: "💜", subtitleHi: "सम्मान • समानता • सशक्तिकरण", subtitleEn: "Respect • Equality • Empowerment" },
  { key: "independence-day", match: ["independence day"], month: 8, day: 15, hi: "स्वतंत्रता दिवस की हार्दिक शुभकामनाएँ", en: "Happy Independence Day", emoji: "🇮🇳", subtitleHi: "आजादी • एकता • जिम्मेदारी", subtitleEn: "Freedom • Unity • Responsibility" },
  { key: "teachers-day", match: ["teachers day", "teacher's day"], month: 9, day: 5, hi: "शिक्षक दिवस की शुभकामनाएँ", en: "Happy Teachers' Day", emoji: "📚", subtitleHi: "ज्ञान देने वाले सभी गुरुओं को नमन", subtitleEn: "Honouring every teacher who inspires" },
  { key: "gandhi-jayanti", match: ["gandhi jayanti"], month: 10, day: 2, hi: "गांधी जयंती", en: "Gandhi Jayanti", emoji: "🕊️", subtitleHi: "सत्य • अहिंसा • शांति", subtitleEn: "Truth • Non-violence • Peace" },
  { key: "childrens-day", match: ["childrens day", "children's day"], month: 11, day: 14, hi: "बाल दिवस की शुभकामनाएँ", en: "Happy Children's Day", emoji: "🎈", subtitleHi: "सीखो • खेलो • आगे बढ़ो", subtitleEn: "Learn • Play • Grow" },
  { key: "constitution-day", match: ["constitution day india", "constitution day"], month: 11, day: 26, hi: "संविधान दिवस", en: "Constitution Day", emoji: "📜", subtitleHi: "हमारा संविधान • हमारा गौरव", subtitleEn: "Our Constitution • Our Pride" },
  { key: "christmas", match: ["christmas day"], month: 12, day: 25, hi: "क्रिसमस की शुभकामनाएँ", en: "Merry Christmas", emoji: "🎄", subtitleHi: "खुशियाँ • शांति • सद्भाव", subtitleEn: "Joy • Peace • Goodwill" }
];

function indiaDateParts() {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "numeric",
    day: "numeric"
  }).formatToParts(new Date());
  return {
    month: Number(parts.find(part => part.type === "month")?.value),
    day: Number(parts.find(part => part.type === "day")?.value)
  };
}

function getThemeKey(name) {
  const normalized = String(name || "").trim().toLowerCase();
  return FESTIVAL_THEMES.find(item => item.match.includes(normalized))?.key || "";
}

export default function FestivalExperience({ language = "hi" }) {
  const [festival, setFestival] = useState(null);

  useEffect(() => {
    let active = true;
    let timer;
    const checkFestival = async () => {
      const { month, day } = indiaDateParts();
      let enabledRows = null;
      try {
        const { data, error } = await supabase
          .from("festival_schedule")
          .select("name_hi,name_en,title_hi,title_en,month,day,enabled")
          .eq("enabled", true);
        if (!error && Array.isArray(data)) enabledRows = data;
      } catch (error) {
        console.warn("Festival schedule unavailable; using built-in dates.", error);
      }

      const scheduled = enabledRows
        ? enabledRows.find(row => Number(row.month) === month && Number(row.day) === day && getThemeKey(row.name_en))
        : null;
      const fallback = FESTIVAL_THEMES.find(item => item.month === month && item.day === day);
      const themeKey = scheduled ? getThemeKey(scheduled.name_en) : (enabledRows ? "" : fallback?.key);
      const theme = FESTIVAL_THEMES.find(item => item.key === themeKey) || null;
      if (active) setFestival(theme);
    };

    checkFestival();
    timer = window.setInterval(checkFestival, 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const theme = festival?.key || "";
    if (theme) {
      document.body.dataset.studyhubFestival = theme;
      document.documentElement.dataset.studyhubFestival = theme;
    } else {
      delete document.body.dataset.studyhubFestival;
      delete document.documentElement.dataset.studyhubFestival;
    }
    return () => {
      delete document.body.dataset.studyhubFestival;
      delete document.documentElement.dataset.studyhubFestival;
    };
  }, [festival]);

  if (!festival) return null;
  const hindi = language === "hi";
  return (
    <div className={`sh-festival-banner sh-festival-${festival.key}`} role="status" aria-live="polite">
      <span className="sh-festival-orbit sh-festival-orbit-one" aria-hidden="true">{festival.emoji}</span>
      <span className="sh-festival-orbit sh-festival-orbit-two" aria-hidden="true">✦</span>
      <div className="sh-festival-banner-copy">
        <span className="sh-festival-eyebrow">✦ STUDY HUB • FESTIVE EDITION ✦</span>
        <strong>{hindi ? festival.hi : festival.en} {festival.emoji}</strong>
        <small>{hindi ? festival.subtitleHi : festival.subtitleEn}</small>
      </div>
      <span className="sh-festival-stamp" aria-hidden="true">✦</span>
    </div>
  );
}
