import React, { useState, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { supabase } from "./lib/supabase";
import OwnerPdfEditor from "./OwnerPdfEditor";
import StudentProfile from "./StudentProfile";

async function uploadStorageFileWithProgress({ bucket, path, file, onProgress }) {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const accessToken = sessionData && sessionData.session && sessionData.session.access_token;
  if (!accessToken) throw new Error("आपका Login session समाप्त हो गया है। दोबारा Login करें।");
  const baseUrl = String(import.meta.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
  const apiKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!baseUrl || !apiKey) throw new Error("Supabase configuration उपलब्ध नहीं है।");
  const encodedPath = path.split("/").map(part => encodeURIComponent(part)).join("/");
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", baseUrl + "/storage/v1/object/" + encodeURIComponent(bucket) + "/" + encodedPath);
    xhr.setRequestHeader("apikey", apiKey);
    xhr.setRequestHeader("Authorization", "Bearer " + accessToken);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress && onProgress(Math.min(100, Math.round(event.loaded / event.total * 100)));
    };
    xhr.onerror = () => reject(new Error("Upload के दौरान Network Error आया। Internet जाँचकर दोबारा कोशिश करें।"));
    xhr.onabort = () => reject(new Error("Upload रद्द कर दिया गया।"));
    xhr.onload = () => {
      let body = {};
      try { body = JSON.parse(xhr.responseText || "{}"); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress && onProgress(100);
        resolve(body);
      } else {
        reject(new Error(body.message || body.error || "Storage Upload असफल रहा (HTTP " + xhr.status + ")"));
      }
    };
    xhr.send(file);
  });
}
import NotificationManagement from "./NotificationManagement";
import StudentNotificationCenter from "./StudentNotificationCenter";
import StudentNotificationsPage from "./StudentNotificationsPage";
import WebPushPrompt from "./WebPushPrompt";
import PremiumNotesCreator from "./PremiumNotesCreator";
import AudioNotes from "./AudioNotes";
import StudentAISupport from "./StudentAISupport";
import FestivalExperience from "./FestivalExperience";
import StudentCoinCenter from "./StudentCoinCenter";
import StudentMyPurchases from "./StudentMyPurchases";
import OwnerPremiumUnlockReports from "./OwnerPremiumUnlockReports";
import StudentMaterialRequest from "./StudentMaterialRequest";
import OwnerMaterialRequests from "./OwnerMaterialRequests";
import "./materialRequests.css";
import TurnstileCaptcha from "./TurnstileCaptcha";
import StaffStudentRegistration from "./StaffStudentRegistration";
import { translations } from "./translations";
import {
  GraduationCap, ShieldCheck, Crown, Lock,
  UploadCloud, FileText, Trash2, BookOpen,
  Search, Loader2
} from "lucide-react";
import "./index.css";

import { UPLOAD_COURSES as exams, CLASSES as classes, MEDIUMS as mediums, getSubjectsForCourse, getMaterialTypesFor, profileCourseForExam, UNIVERSAL_MATERIAL_TYPES } from "./courseCatalog";


const sections = ["UP Board", "Bihar Board", "CBSE", "JEE", "NEET", "NDA", "CUET", "UPSC"];
const boardClasses = classes.filter(value => value !== "12th Pass Out");

const COURSE_ACCENTS = {
  "UP Board": "#fbbf24", "Bihar Board": "#34d399", "CBSE": "#22d3ee",
  "Class 10 Special": "#a78bfa", "Class 12 Special": "#f472b6",
  "JEE": "#fb923c", "JEE Main": "#818cf8", "JEE Advanced": "#c084fc",
  "NEET": "#4ade80", "NDA": "#60a5fa", "CUET": "#fb7185", "UPSC": "#fbbf24"
};
const sectionVisuals = {
  "UP Board": ["📘", "gold", "UTTAR PRADESH BOARD"],
  "Bihar Board": ["📗", "emerald", "BIHAR SCHOOL EXAMINATION BOARD"],
  "CBSE": ["🌐", "cyan", "CENTRAL BOARD"],
  "Class 10 Special": ["🎓", "purple", "CLASS 10 LEARNING"],
  "Class 12 Special": ["🏅", "pink", "CLASS 12 LEARNING"],
  "JEE": ["🚀", "orange", "ENGINEERING ENTRANCE"],
  "JEE Main": ["⚡", "indigo", "JEE MAIN PREPARATION"],
  "JEE Advanced": ["🏆", "violet", "ADVANCED PREPARATION"],
  "NEET": ["🧬", "green", "MEDICAL ENTRANCE"],
  "NDA": ["🛡️", "blue", "DEFENCE ENTRANCE"],
  "CUET": ["🎯", "red", "UNIVERSITY ENTRANCE"],
  "UPSC": ["🏛️", "gold", "CIVIL SERVICES"]
};

function getSubjectVisual(subject = "") {
  const key = String(subject).toLowerCase();
  const map = [
    [/physics/, "⚛️"], [/chemistry/, "🧪"], [/math/, "📐"], [/biology|botany|zoology/, "🧬"],
    [/english/, "🔤"], [/hindi|sanskrit/, "📖"], [/history/, "🏛️"], [/geography/, "🌍"],
    [/political science|polity/, "⚖️"], [/economics/, "📈"], [/accountancy/, "🧾"],
    [/business/, "💼"], [/computer/, "💻"], [/science/, "🔬"], [/current affairs/, "📰"],
    [/reasoning|aptitude/, "🧠"]
  ];
  const found = map.find(([pattern]) => pattern.test(key));
  return { emoji: found?.[1] || "📚" };
}

function getMaterialVisual(type = "Notes") {
  const name = String(type).toLowerCase();
  const rules = [
    [["mind map"], ["🧠", "gold"]],
    [["definition"], ["📖", "purple"]],
    [["formula"], ["📐", "cyan"]],
    [["diagram"], ["🖼️", "pink"]],
    [["short notes", "quick revision"], ["📝", "emerald"]],
    [["practice sheet", "practice set", "dpp", "worksheet"], ["✍️", "orange"]],
    [["important theory", "important concept"], ["⭐", "red"]],
    [["law sheet", "articles and acts"], ["⚖️", "blue"]],
    [["previous year", "pyq"], ["🎯", "violet"]],
    [["numerical", "solved problem"], ["🔢", "indigo"]],
    [["revision"], ["🔄", "green"]],
    [["mcq", "question", "mock test", "sample paper", "model paper", "guess paper"], ["❓", "orange"]],
    [["flow chart", "chart", "table"], ["📊", "blue"]],
    [["reaction"], ["🧪", "purple"]],
    [["essay", "answer writing"], ["✍️", "emerald"]],
    [["notes"], ["📚", "gold"]]
  ];
  for (const [words, visual] of rules) {
    if (words.some(word => name.includes(word))) return { emoji: visual[0], tone: visual[1] };
  }
  return { emoji: "📘", tone: "gold" };
}

function isPasswordRecoveryUrl() {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return window.location.pathname === "/reset-password" || query.get("reset_password") === "true" || query.get("flow") === "password-reset" || hash.get("type") === "recovery";
}

export default function App() {
  const [chapterCatalogModule, setChapterCatalogModule] = useState(null);
  useEffect(() => {
    let active = true;
    import("./chapterCatalog").then(module => {
      if (active) setChapterCatalogModule(module);
    }).catch(error => console.error("Chapter catalog failed to load:", error));
    return () => { active = false; };
  }, []);
  const getChapterEntries = (options) => chapterCatalogModule?.getChapterEntries(options) || [];
  const getChapterLabel = (chapter, medium) => chapterCatalogModule?.getChapterLabel(chapter, medium) || `${chapter?.number || ""}. ${chapter?.en || chapter?.hi || ""}`;
  const getSubjectLabel = (subject, medium) => chapterCatalogModule?.getSubjectLabel(subject, medium) || subject;
  const getSubjectsForBoard = (boardName, classValue) => chapterCatalogModule?.getSubjectsForBoard(boardName, classValue) || getSubjectsForCourse("School", classValue);

  const [showSplash, setShowSplash] = useState(true);
  const [showStudentNotificationsPage, setShowStudentNotificationsPage] = useState(false);
  const [showCoinCenter, setShowCoinCenter] = useState(false);
  const [purchasedMaterialIds, setPurchasedMaterialIds] = useState([]);
  const [coinPurchaseLoadingId, setCoinPurchaseLoadingId] = useState("");
  const [language, setLanguage] = useState(
    () => localStorage.getItem("studyhub-language") || "hi"
  );

  const t = (key) =>
    translations[language]?.[key] || translations.en[key] || key;

  useEffect(() => {
    localStorage.setItem("studyhub-language", language);
  }, [language]);

  useEffect(() => {
    const splashTimer = setTimeout(() => setShowSplash(false), 2400);
    return () => clearTimeout(splashTimer);
  }, []);


  const [dark, setDark] = useState(true);
  const recoveryOnFirstRender = isPasswordRecoveryUrl();
  const [portal, setPortal] = useState(() => sessionStorage.getItem("studyhub-active-portal") || "student");
  const [mode, setMode] = useState(recoveryOnFirstRender ? "reset" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [name, setName] = useState("");
  const [board, setBoard] = useState("UP Board");
  const [mobile, setMobile] = useState("");
  const [className, setClassName] = useState("Class 12");
  const [course, setCourse] = useState("Class 11–12 Science");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [ownerPasskeys, setOwnerPasskeys] = useState([]);
  const [passkeyNotice, setPasskeyNotice] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [profile, setProfile] = useState(null);
  const [studentProfileOpenSignal, setStudentProfileOpenSignal] = useState(0);
  const [headerAvatarUrl, setHeaderAvatarUrl] = useState("");

  useEffect(() => {
    let active = true;
    const loadHeaderAvatar = async () => {
      if (!profile?.avatar_path || profile.role !== "student") { setHeaderAvatarUrl(""); return; }
      const { data, error } = await supabase.storage.from("profile-avatars").createSignedUrl(profile.avatar_path, 3600);
      if (active) setHeaderAvatarUrl(error ? "" : (data?.signedUrl || ""));
    };
    loadHeaderAvatar();
    return () => { active = false; };
  }, [profile?.avatar_path, profile?.role]);
const [adminName, setAdminName] = useState("");
const [adminEmail, setAdminEmail] = useState("");
const [adminPassword, setAdminPassword] = useState("");
const [admins, setAdmins] = useState([]);
const [adminLoading, setAdminLoading] = useState(false);
const [showAdmins, setShowAdmins] = useState(false);
const [showUploadForm, setShowUploadForm] = useState(false);
const [showNotesCreator, setShowNotesCreator] = useState(false);
const [showAudioNotes, setShowAudioNotes] = useState(false);
const [showCreateAdminForm, setShowCreateAdminForm] = useState(false);
const [showPremiumAccessPanel, setShowPremiumAccessPanel] = useState(false);

// Premium Access Management
const [students, setStudents] = useState([]);
const [premiumMaterials, setPremiumMaterials] = useState([]);
const [premiumGrants, setPremiumGrants] = useState([]);
const [selectedStudentId, setSelectedStudentId] = useState("");
const [selectedMaterialId, setSelectedMaterialId] = useState("");
const [grantAllPremium, setGrantAllPremium] = useState(false);
const [premiumAccessLoading, setPremiumAccessLoading] = useState(false);
const [studentSearch, setStudentSearch] = useState("");

// Student Management
const [studentManagementSearch, setStudentManagementSearch] = useState("");
const [studentActionLoading, setStudentActionLoading] = useState("");
const [studentClassFilter, setStudentClassFilter] = useState("All");
const [studentCourseFilter, setStudentCourseFilter] = useState("All");
const [studentBoardFilter, setStudentBoardFilter] = useState("All");
const [showRegisteredStudents, setShowRegisteredStudents] = useState(false);
const [showStudentManagementPage, setShowStudentManagementPage] = useState(false);
  const [selectedStudentProfile, setSelectedStudentProfile] = useState(null);
const [showNotificationManagementPage, setShowNotificationManagementPage] = useState(false);
const [showPremiumUnlockReports, setShowPremiumUnlockReports] = useState(false);
const [showStudentMaterialRequest, setShowStudentMaterialRequest] = useState(false);
const [showOwnerMaterialRequests, setShowOwnerMaterialRequests] = useState(false);
  const [materials, setMaterials] = useState([]);
const [previewUrls, setPreviewUrls] = useState({});
const [liveMaterial, setLiveMaterial] = useState(null);
const [pdfEditorItem, setPdfEditorItem] = useState(null);
const [liveViewSavingId, setLiveViewSavingId] = useState(null);
const [editingLiveMaterial, setEditingLiveMaterial] = useState(null);

const [editingMaterialId, setEditingMaterialId] = useState(null);
const [titleEditId, setTitleEditId] = useState(null);
const [titleEditValue, setTitleEditValue] = useState("");
const [titleSaving, setTitleSaving] = useState(false);
const [originalPriceInput, setOriginalPriceInput] = useState("");
const [discountPriceInput, setDiscountPriceInput] = useState("");
const [priceIsPremium, setPriceIsPremium] = useState(true);
const [priceSaving, setPriceSaving] = useState(false);
const [downloadEnabled, setDownloadEnabled] = useState(true);
const [downloadSavingId, setDownloadSavingId] = useState("");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("School");
  const [jeeLevel, setJeeLevel] = useState("JEE Main");
  const [selectedClass, setSelectedClass] = useState("Class 10");
  const [subject, setSubject] = useState("");
  const [selectedMedium, setSelectedMedium] = useState("Hindi");
  const [materialType, setMaterialType] = useState("Notes");
  const [selectedChapter, setSelectedChapter] = useState("");
  const [customChapterName, setCustomChapterName] = useState("");
  const [studentMedium, setStudentMedium] = useState("Hindi");
  const [studentSubject, setStudentSubject] = useState("");
  const [studentChapter, setStudentChapter] = useState("");
  const [studentMaterialType, setStudentMaterialType] = useState("");
  const [studentMaterialTypeSearch, setStudentMaterialTypeSearch] = useState("");
  const [showAllMaterialTypes, setShowAllMaterialTypes] = useState(false);
  const [studentStep, setStudentStep] = useState("section");
  const [studentAccessType, setStudentAccessType] = useState("All");

  const [selectedBoard, setSelectedBoard] = useState("UP Board");
  const [premium, setPremium] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState("");

  const effectiveUploadCourse = category === "JEE" ? jeeLevel : category;
  const uploadSubjects = category === "School" ? getSubjectsForBoard(selectedBoard, selectedClass) : getSubjectsForCourse(effectiveUploadCourse, selectedClass);
  const uploadClassOptions = category === "JEE" || category === "NEET"
    ? ["Class 11", "Class 12"]
    : category === "CUET" ? ["Class 12"] : category === "NDA" || category === "UPSC" ? ["12th Pass Out"] : boardClasses;
  const materialTypes = getMaterialTypesFor(effectiveUploadCourse, subject);
  const uploadChapterEntries = getChapterEntries({
    board: category === "School" ? selectedBoard : null,
    course: category === "JEE" ? "JEE" : effectiveUploadCourse,
    className: selectedClass,
    subject
  });
  const uploadChapterSuggestions = [...new Set(materials
    .filter(item => category === "School"
      ? item.board === selectedBoard && item.class_name === selectedClass
      : item.exam === effectiveUploadCourse)
    .filter(item => !subject || item.subject === subject)
    .filter(item => !item.medium || item.medium === selectedMedium)
    .map(item => String(item.chapter || "").trim())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, "hi"));

  const generatedChapterName = selectedChapter === "__other__"
    ? customChapterName.trim()
    : (uploadChapterEntries.find(ch => (ch.en || ch.hi) === selectedChapter)
        ? getChapterLabel(uploadChapterEntries.find(ch => (ch.en || ch.hi) === selectedChapter), selectedMedium)
        : selectedChapter);
  const generatedMaterialTitle = [
    premium ? "👑 𝐏𝐑𝐄𝐌𝐈𝐔𝐌" : "✦ 𝐅𝐑𝐄𝐄",
    category === "School" ? selectedBoard : effectiveUploadCourse,
    selectedClass,
    subject ? getSubjectLabel(subject, selectedMedium) : "",
    generatedChapterName ? generatedChapterName : "",
    materialType
  ].filter(Boolean).join("  •  ");

  useEffect(() => {
    if (!showUploadForm || !subject || !selectedChapter || !materialType) return;
    const chapterReady = selectedChapter !== "__other__" || Boolean(customChapterName.trim());
    if (!chapterReady) return;
    setTitle(generatedMaterialTitle.slice(0, 180));
  }, [showUploadForm, premium, category, effectiveUploadCourse, selectedBoard, selectedClass, subject, selectedMedium, selectedChapter, customChapterName, materialType]);

  const [query, setQuery] = useState("");
  const [adminMaterialQuery, setAdminMaterialQuery] = useState("");
  const [adminMaterialTypeFilter, setAdminMaterialTypeFilter] = useState("All");
  const [showAllOwnerMaterials, setShowAllOwnerMaterials] = useState(false);
  const [studentSection, setStudentSection] = useState("UP Board");
  const [studentClass, setStudentClass] = useState("Class 10");

  useEffect(() => {
    if (showNotificationManagementPage || showStudentManagementPage) {
      resetUploadForm(); setAdminMaterialQuery(""); setAdminMaterialTypeFilter("All"); setStudentManagementSearch(""); setStudentSearch("");
    }
  }, [showNotificationManagementPage, showStudentManagementPage]);

  const staff = profile && portal !== "student"
    ? ["owner", "admin"].includes(profile.role)
    : false;

  const filteredManagementStudents = students.filter((student) => {
    const q = studentManagementSearch.trim().toLowerCase();
    const matchesSearch = !q || Object.values(student)
      .filter(value => value !== null && value !== undefined)
      .some(value => String(value).toLowerCase().includes(q));

    return matchesSearch &&
      (studentBoardFilter === "All" || student.board === studentBoardFilter) &&
      (studentClassFilter === "All" || student.class_name === studentClassFilter) &&
      (studentCourseFilter === "All" || student.course === studentCourseFilter);
  });

  const hasStudentManagementCriteria =
    Boolean(studentManagementSearch.trim()) ||
    studentBoardFilter !== "All" ||
    studentClassFilter !== "All" ||
    studentCourseFilter !== "All";

  async function loadProfile(user) {
    // Never enter any dashboard while a password-recovery URL is active.
    if (isPasswordRecoveryUrl()) {
      setProfile(null);
      setPortal("student");
      setMode("reset");
      return;
    }
    const { data: accountStatus, error: accountStatusError } = await supabase.functions.invoke(
      "manage-students",
      { body: { action: "check_self" } }
    );
    if (!accountStatusError && accountStatus?.blocked) {
      await supabase.auth.signOut();
      setProfile(null);
      setMessage("यह Student Account Owner द्वारा Block किया गया है।");
      return;
    }
    const { data, error } = await supabase
      .from("profiles")
      .select("id,full_name,role,student_access,board,mobile,class_name,course,created_at")
      .eq("id", user.id)
      .single();

    if (error || !data) {
      await supabase.auth.signOut();
      setProfile(null);
      setMessage("Profile नहीं मिला।");
      return;
    }

    const expectedPortal = new URLSearchParams(window.location.search).get("auth_portal");
    const requestedPortal = expectedPortal || sessionStorage.getItem("studyhub-active-portal") || portal;
    const canUseStudentPortal = data.role === "student" || data.role === "owner" || (data.role === "admin" && data.student_access === true);
    const canUseAdminPortal = data.role === "admin" || data.role === "owner";
    const portalAllowed = requestedPortal === "student" ? canUseStudentPortal : requestedPortal === "admin" ? canUseAdminPortal : data.role === "owner";

    if (!portalAllowed) {
      await supabase.auth.signOut();
      setProfile(null);
      setMessage(requestedPortal === "student"
        ? "इस खाते को Student Login की अनुमति नहीं है।"
        : "इस Login Category की अनुमति नहीं है।");
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    setPortal(requestedPortal);
    sessionStorage.setItem("studyhub-active-portal", requestedPortal);
    if (expectedPortal === "student") window.history.replaceState({}, document.title, window.location.pathname);
    setProfile(data);
  }

  async function publishLiveMaterial(selection, html, existingId) {
    if (profile?.role !== "owner" && profile?.role !== "admin") throw new Error("केवल Owner/Admin Live Material Publish कर सकते हैं।");
    const payload = {
      title: selection.title || selection.chapter || "Live Study Material",
      description: selection.subject || "",
      board: selection.category === "School" ? selection.board : null,
      class_name: selection.className || null,
      medium: selection.medium || "Hindi",
      subject: selection.subject || null,
      chapter: selection.chapter || null,
      exam: selection.category === "School" ? null : selection.course,
      material_type: selection.materialType || "Live Notes",
      file_url: existingId ? undefined : ("live-html:" + Date.now() + "-" + Math.random().toString(36).slice(2, 8)),
      file_type: "text/html",
      is_premium: false,
      download_enabled: false,
      is_live_html: true,
      live_html_content: html,
      live_view_enabled: true,
      live_updated_at: new Date().toISOString()
    };
    if (existingId) delete payload.file_url;
    const query = existingId
      ? supabase.from("materials").update(payload).eq("id", existingId)
      : supabase.from("materials").insert(payload);
    const { data, error } = await query.select("*").single();
    if (error) throw error;
    setMaterials(current => existingId ? current.map(row => row.id === existingId ? data : row) : [data, ...current]);
    setEditingLiveMaterial(null);
    setShowNotesCreator(false);
    setMessage(existingId ? "Live Material अपडेट हो गया।" : "Live Study Material Publish हो गया।");
  }

  async function toggleLiveView(item) {
    if (profile?.role !== "owner") { setMessage("Live View केवल Owner बदल सकता है।"); return; }
    if (liveViewSavingId) return;
    const next = item.live_view_enabled !== true;
    setLiveViewSavingId(item.id);
    try {
      const { data, error } = await supabase
        .from("materials")
        .update({ live_view_enabled: next, live_updated_at: new Date().toISOString() })
        .eq("id", item.id)
        .eq("is_live_html", true)
        .select("id, live_view_enabled")
        .single();
      if (error) throw error;
      if (!data || data.live_view_enabled !== next) {
        throw new Error("Database ने Live View का नया status confirm नहीं किया।");
      }
      setMaterials(list => list.map(row => row.id === item.id ? { ...row, live_view_enabled: data.live_view_enabled } : row));
      if (!data.live_view_enabled && liveMaterial?.id === item.id) setLiveMaterial(null);
      setMessage(data.live_view_enabled
        ? "✅ Live View ON — अब Students और Admins इसे देख सकेंगे।"
        : "🔒 Live View OFF — अब Students और Admins इसे नहीं देख सकेंगे।");
    } catch (error) {
      setMessage("Live View बदल नहीं सका: " + (error?.message || "कृपया फिर कोशिश करें।"));
    } finally {
      setLiveViewSavingId(null);
    }
  }

  async function refreshMaterials() {
    const { data, error } = await supabase
      .from("materials")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setMaterials(data || []);
  }

  useEffect(() => {
    let mounted = true;

    const recoveryLink = isPasswordRecoveryUrl();
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return;

        if (event === "PASSWORD_RECOVERY") {
          setProfile(null);
          setPortal("student");
          setMode("reset");
          setPassword("");
          setConfirmPassword("");
          setMessage(t("createNewPassword"));
        }

        if (event === "SIGNED_OUT") {
          setProfile(null);
          setMaterials([]);
        }

        if (event === "SIGNED_IN" && session) {
          const recoveryLink = isPasswordRecoveryUrl();
          if (!recoveryLink) {
            setTimeout(() => {
              if (mounted) loadProfile(session.user);
            }, 0);
          }
        }
      }
    );

    // Attach the recovery listener before getSession() processes the email callback.
    // This prevents the PASSWORD_RECOVERY event from being missed.
    supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session && !recoveryLink) {
        loadProfile(data.session.user);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (profile?.id && portal === "student") {
      const coinIntroKey = `studyhub-coin-intro-opened-${profile.id}`;
      if (!localStorage.getItem(coinIntroKey)) {
        setShowCoinCenter(true);
        localStorage.setItem(coinIntroKey, "yes");
      }
      supabase.from("student_material_purchases").select("material_id").eq("user_id", profile.id)
        .then(({ data, error }) => { if (!error) setPurchasedMaterialIds((data || []).map(row => row.material_id)); });
    } else {
      setPurchasedMaterialIds([]);
      setShowCoinCenter(false);
    }
  }, [profile?.id, portal]);

  async function purchaseMaterialWithCoins(item) {
    if (!profile?.id || !item?.id || coinPurchaseLoadingId) return;
    const listedPrice = item.discount_price ?? item.original_price;
    const coinCost = Math.ceil(Number(listedPrice));
    if (listedPrice == null || !Number.isFinite(coinCost) || coinCost < 0) {
      setMessage("इस Premium Material की कीमत Owner ने अभी तय नहीं की है।");
      return;
    }
    const confirmed = window.confirm(
      `क्या आप “${item.title || "Premium Study Material"}” अनलॉक करना चाहते हैं?\n\nकीमत: ${coinCost} Premium Coins\n1 Coin = ₹1 Study Hub platform credit\n\nConfirm करने पर Coins आपके Wallet से कटेंगे।`
    );
    if (!confirmed) return;
    setCoinPurchaseLoadingId(item.id);
    setMessage("");
    try {
      const { data, error } = await supabase.rpc("purchase_premium_material_with_coins", { p_material_id: item.id });
      if (error) throw error;
      if (data?.insufficient_coins) {
        setMessage(`इस सामग्री के लिए ${data.required} Coins चाहिए। आपके पास ${data.balance} Coins हैं। Referral से Coins कमाएँ।`);
        setShowCoinCenter(true);
        return;
      }
      if (!data?.success) throw new Error("Purchase complete नहीं हुआ।");
      setPurchasedMaterialIds(ids => ids.includes(item.id) ? ids : [...ids, item.id]);
      window.dispatchEvent(new Event("studyhub-coins-updated"));
      setMessage("🎉 Premium Material सफलतापूर्वक Unlock हो गया!");
      await openMaterial(item);
    } catch (err) {
      setMessage(err?.message || "Premium Material unlock नहीं हुआ।");
    } finally {
      setCoinPurchaseLoadingId("");
    }
  }

  useEffect(() => {
    if (profile && mode !== "reset") {
      refreshMaterials();

      if (portal === "student" && (profile.role === "student" || profile.role === "owner" || profile.student_access === true)) {
        loadMyPremiumGrants();
      } else {
        setPremiumGrants([]);
      }
    } else {
      setPremiumGrants([]);
    }
  }, [profile, portal]);

  // Open the exact material card when a student taps its upload notification.
  useEffect(() => {
    if (!profile || portal !== "student" || !materials.length) return;
    const params = new URLSearchParams(window.location.search);
    const materialId = params.get("study_material_id");
    if (!materialId) return;
    const item = materials.find(row => String(row.id) === String(materialId));
    if (!item) return;

    const schoolBoard = ["UP Board", "Bihar Board", "CBSE"].includes(item.board) ? item.board : null;
    const section = schoolBoard || item.exam || "UP Board";
    setStudentSection(section);
    if (item.class_name) setStudentClass(item.class_name);
    if (item.medium) setStudentMedium(item.medium);
    setStudentSubject(item.subject || "");
    setStudentChapter(item.chapter || "");
    setStudentMaterialType(item.material_type || "");
    setStudentAccessType("All");
    setStudentMaterialTypeSearch("");
    setQuery("");
    setStudentStep("pdfs");

    params.delete("study_material_id");
    const cleanUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
    window.history.replaceState(window.history.state, "", cleanUrl);
    window.setTimeout(() => {
      document.getElementById("student-material-" + CSS.escape(String(item.id)))
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 350);
  }, [profile, portal, materials]);

  // Android Push Registration + Notification Interaction
  useEffect(() => {
    if (!profile || portal !== "student" || !(profile.role === "student" || profile.role === "owner" || profile.student_access === true)) return;
    if (Capacitor.getPlatform() !== "android") return;

    let active = true;
    let handles = [];

    async function setupPushNotifications() {
      try {
        const listenerPromises = [
          PushNotifications.addListener("registration", async (token) => {
            if (!active || !token?.value) return;

            const { error } = await supabase.functions.invoke(
              "register-device-token",
              {
                body: {
                  token: token.value,
                  platform: "android"
                }
              }
            );

            if (error && active) {
              console.warn("Device token registration failed:", error.message);
            }
          }),

          PushNotifications.addListener("registrationError", (error) => {
            if (active) console.warn("Push registration error:", error);
          }),

          PushNotifications.addListener("pushNotificationReceived", (notification) => {
            if (active) {
              console.info("Push notification received:", notification?.data || {});
            }
          }),

          PushNotifications.addListener(
            "pushNotificationActionPerformed",
            async (action) => {
              if (!active) return;
              if (action?.actionId && action.actionId !== "tap") return;

              const data = action?.notification?.data || {};
              const notificationId = data.notification_id;

              if (notificationId) {
                const { error } = await supabase
                  .from("notification_events")
                  .insert({
                    notification_id: notificationId,
                    student_id: profile.id,
                    event_type: "clicked"
                  });

                if (error && active) {
                  console.warn("Notification click tracking failed:", error.message);
                }
              }

              const actionUrl = data.action_url;
              if (typeof actionUrl === "string" && actionUrl.trim()) {
                try {
                  const target = new URL(actionUrl, window.location.origin);

                  // Only open links belonging to this app's own website.
                  if (target.origin === window.location.origin) {
                    window.location.assign(target.href);
                  }
                } catch (error) {
                  console.warn("Invalid notification action URL:", error);
                }
              }
            }
          )
        ];

        handles = await Promise.all(listenerPromises);

        if (!active) {
          await Promise.all(handles.map((handle) => handle.remove()));
          handles = [];
          return;
        }

        let permission = await PushNotifications.checkPermissions();

        if (permission.receive !== "granted") {
          permission = await PushNotifications.requestPermissions();
        }

        if (!active || permission.receive !== "granted") return;

        await PushNotifications.register();
      } catch (error) {
        if (active) console.warn("Push setup failed:", error);
      }
    }

    setupPushNotifications();

    return () => {
      active = false;
      handles.forEach((handle) => handle.remove());
      handles = [];
    };
  }, [profile?.id, profile?.role, profile?.student_access, portal]);

  async function refreshOwnerPasskeys() {
    if (profile?.role !== "owner") return;
    try {
      const { data, error } = await supabase.auth.passkey.list();
      if (error) throw error;
      setOwnerPasskeys(Array.isArray(data) ? data : []);
    } catch (error) {
      setPasskeyNotice(error?.message || "Passkey status अभी उपलब्ध नहीं है।");
    }
  }

  useEffect(() => {
    if (profile?.role === "owner") refreshOwnerPasskeys();
    else { setOwnerPasskeys([]); setPasskeyNotice(""); }
  }, [profile?.id, profile?.role]);

  async function handleOwnerPasskeyLogin() {
    if (portal !== "owner" || mode !== "login") return;
    if (!turnstileToken) {
      setMessage("पहले Security Verification / CAPTCHA पूरा करें।");
      return;
    }
    const passkeyCaptchaToken = turnstileToken;
    setTurnstileToken("");
    setTurnstileResetKey(value => value + 1);
    setPasskeyBusy(true);
    setMessage("");
    try {
      sessionStorage.setItem("studyhub-active-portal", "owner");
      setPortal("owner");
      const { data, error } = await supabase.auth.signInWithPasskey({
        options: { captchaToken: passkeyCaptchaToken }
      });
      if (error) throw error;
      const user = data?.user;
      if (!user) throw new Error("Passkey login से account verify नहीं हुआ।");
      const { data: ownerProfile, error: profileError } = await supabase
        .from("profiles").select("role").eq("id", user.id).single();
      if (profileError || ownerProfile?.role !== "owner") {
        await supabase.auth.signOut();
        throw new Error("यह Passkey किसी Owner account की नहीं है।");
      }
      await loadProfile(user);
      setMessage("Owner Passkey Login सफल!");
    } catch (error) {
      setMessage(error?.message || "Passkey Login असफल रहा। Manual Login करें।");
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleRegisterOwnerPasskey() {
    if (profile?.role !== "owner") return;
    setPasskeyBusy(true);
    setPasskeyNotice("");
    try {
      const current = await supabase.auth.getUser();
      if (current.error || current.data?.user?.id !== profile.id) throw new Error("Owner session verify नहीं हुआ। दोबारा Manual Login करें।");
      if (!window.confirm("इस डिवाइस पर Owner account की Passkey/Fingerprint जोड़ें? यह केवल इसी Owner account के लिए होगी।")) return;
      const { data, error } = await supabase.auth.registerPasskey();
      if (error) throw error;
      setPasskeyNotice("इस Owner account के लिए Passkey सुरक्षित रूप से register हो गई।");
      await refreshOwnerPasskeys();
    } catch (error) {
      setPasskeyNotice(error?.message || "Passkey register नहीं हो सकी।");
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (portal === "student") {
        if (mode === "reset") {
          if (password.length < 6) throw new Error("password_too_short");
          if (password !== confirmPassword) throw new Error("passwords_no_match");
          const { data: currentUserData, error: currentUserError } = await supabase.auth.getUser();
          if (currentUserError || !currentUserData?.user) throw new Error("reset_link_invalid");
          const { data: studentProfile, error: studentProfileError } = await supabase
            .from("profiles").select("role").eq("id", currentUserData.user.id).maybeSingle();
          if (studentProfileError || studentProfile?.role !== "student") {
            await supabase.auth.signOut();
            throw new Error("student_account_required");
          }
          const { data: updatedUser, error } = await supabase.auth.updateUser({ password });
          if (error) throw error;
          window.history.replaceState({}, document.title, "/");
          setPassword("");
          setConfirmPassword("");
          setMode("login");
          await loadProfile(updatedUser.user || currentUserData.user);
          setMessage(t("passwordUpdated"));
          return;
        }

        if (mode === "forgot") {
          if (!email.trim()) throw new Error("email_required");
          if (!turnstileToken) throw new Error("turnstile_required");
          const resetCaptchaToken = turnstileToken;
          setTurnstileToken("");
          setTurnstileResetKey(value => value + 1);
          const { data, error } = await supabase.functions.invoke("student-password-reset", {
            body: { email: email.trim(), captchaToken: resetCaptchaToken }
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setMessage(t("resetRequestSent"));
          return;
        }

        if (!email.trim()) throw new Error("email_required");
        if (password.length < 6) throw new Error("password_too_short");

        if (mode === "register") {
          if (!name.trim()) throw new Error("name_required");
          if (password !== confirmPassword) throw new Error("passwords_no_match");
          if (!turnstileToken) throw new Error("turnstile_required");
          const signupCaptchaToken = turnstileToken;
          const incomingReferralCode = new URLSearchParams(window.location.search).get("ref") || localStorage.getItem("studyhub-referral-code") || "";
          if (incomingReferralCode) localStorage.setItem("studyhub-referral-code", incomingReferralCode);
          setTurnstileToken("");
          setTurnstileResetKey(value => value + 1);
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              emailRedirectTo: "https://study-hub-cs4.pages.dev/?auth_portal=student",
              captchaToken: signupCaptchaToken,
              data: {
                full_name: name.trim(), board, mobile: mobile.trim(),
                class_name: className, course,
                turnstile_token: signupCaptchaToken
              }
            }
          });
          if (error) throw error;
          // Supabase may return an empty identities array for an email that is already registered.
          if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            setMode("login");
            setPassword("");
            setConfirmPassword("");
            setMessage(t("accountExists"));
          } else if (data.session) {
            await loadProfile(data.user);
            setMessage(t("registrationSuccess"));
          } else {
            setMessage(t("verificationSent"));
          }
        } else {
          if (!turnstileToken) throw new Error("turnstile_required");
          const loginCaptchaToken = turnstileToken;
          setTurnstileToken("");
          setTurnstileResetKey(value => value + 1);
          const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(), password, options: { captchaToken: loginCaptchaToken }
          });
          if (error) throw error;
          const { data: p, error: pe } = await supabase.from("profiles").select("role,student_access").eq("id", data.user.id).single();
          if (pe || !p || !(p.role === "student" || p.role === "owner" || (p.role === "admin" && p.student_access === true))) {
            await supabase.auth.signOut();
            throw new Error("student_account_required");
          }
          await loadProfile(data.user);
          setMessage(t("loginSuccess"));
        }
      } else {
        if (mode !== "login") throw new Error("authError");
        if (!turnstileToken) throw new Error("turnstile_required");
        const loginCaptchaToken = turnstileToken;
        setTurnstileToken("");
        setTurnstileResetKey(value => value + 1);
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(), password, options: { captchaToken: loginCaptchaToken }
        });
        if (error) throw error;
        const { data: p, error: pe } = await supabase
          .from("profiles").select("role").eq("id", data.user.id).single();
        if (pe || !p || !(p.role === portal || (portal === "admin" && p.role === "owner"))) {
          await supabase.auth.signOut();
          throw new Error("authError");
        }
        setMessage("Login सफल!");
      }
    } catch (err) {
      const reason = String(err?.message || "").toLowerCase();
      let notice = "authError";
      if (reason === "password_too_short") notice = "passwordTooShort";
      else if (reason === "passwords_no_match") notice = "passwordsNoMatch";
      else if (reason === "reset_link_invalid" || reason.includes("invalid or has expired")) notice = "resetLinkInvalid";
      else if (reason === "student_account_required") notice = "studentAccountRequired";
      else if (reason === "email_required") notice = "emailRequired";
      else if (reason === "name_required") notice = "nameRequired";
      else if (reason.includes("already registered") || reason.includes("user already exists")) notice = "accountExists";
      else if (reason.includes("invalid login credentials") || reason.includes("invalid email or password")) notice = "invalidCredentials";
      else if (reason.includes("email not confirmed")) notice = "emailNotVerified";
      else if (reason.includes("rate limit")) notice = "tryAgainLater";
      else if (reason.includes("turnstile")) {
        setMessage(reason === "turnstile_required" ? "पहले Cloudflare CAPTCHA पूरा करें।" : (err?.message || "CAPTCHA verify नहीं हुआ। दोबारा प्रयास करें।"));
        return;
      }
      setMessage(t(notice));
    } finally {
      setLoading(false);
    }
  }

async function createAdmin(e) {
  e.preventDefault();

  if (profile?.role !== "owner") {
    setMessage("केवल Owner Admin बना सकता है।");
    return;
  }

  setLoading(true);
  setMessage("");

  try {
    const { data, error } = await supabase.functions.invoke(
      "create-admin",
      {
        body: {
          name: adminName,
          email: adminEmail,
          password: adminPassword
        }
      }
    );

    if (error) {
      let details = error.message || "Unknown error";
      if (error.context) {
        try {
          const response = await error.context.json();
          details = response.error || response.message || JSON.stringify(response);
        } catch {}
      }
      throw new Error(details);
    }

    if (data?.error) throw new Error(data.error);

    setMessage("Admin account सफलतापूर्वक बन गया!");
    setAdminName("");
    setAdminEmail("");
    setAdminPassword("");
  } catch (err) {
    setMessage(err.message || "Admin बनाने में समस्या हुई।");
  } finally {
    setLoading(false);
  }
}

async function loadAdmins() {
  if (profile?.role !== "owner") return;

  setAdminLoading(true);
  setMessage("");

  try {
    const { data, error } = await supabase.functions.invoke(
      "manage-admins",
      { body: { action: "list" } }
    );

    if (error) {
      let details = error.message || "Unknown error";
      if (error.context) {
        try {
          const response = await error.context.json();
          details = response.error || response.message || JSON.stringify(response);
        } catch {}
      }
      throw new Error(details);
    }

    if (data?.error) throw new Error(data.error);
    setAdmins(data.admins || []);
  } catch (err) {
    setMessage(err.message || "Admin list नहीं मिली।");
  } finally {
    setAdminLoading(false);
  }
}

async function deleteAdmin(id) {
  if (profile?.role !== "owner") return;
  if (!window.confirm("क्या आप इस Admin को हटाना चाहते हैं?")) return;

  setAdminLoading(true);
  setMessage("");

  try {
    const { data, error } = await supabase.functions.invoke(
      "manage-admins",
      { body: { action: "delete", id } }
    );

    if (error) {
      let details = error.message || "Unknown error";
      if (error.context) {
        try {
          const response = await error.context.json();
          details = response.error || response.message || JSON.stringify(response);
        } catch {}
      }
      throw new Error(details);
    }

    if (data?.error) throw new Error(data.error);

    setMessage("Admin सफलतापूर्वक हटाया गया।");
    await loadAdmins();
  } catch (err) {
    setMessage(err.message || "Admin हटाने में समस्या हुई।");
  } finally {
    setAdminLoading(false);
  }
}


async function updateAdminPermissions(id, can_upload, can_delete, can_view_premium) {
  if (profile?.role !== "owner") return;

  setAdminLoading(true);
  setMessage("");

  try {
    const { data, error } = await supabase.functions.invoke(
      "manage-admins",
      {
        body: {
          action: "update_permissions",
          id,
          can_upload,
          can_delete,
          can_view_premium,
        },
      }
    );

    if (error) throw error;
    if (data?.error) throw new Error(data.error);

    setMessage("Admin Permissions अपडेट हो गईं।");
    await loadAdmins();
  } catch (err) {
    setMessage(err.message || "Permission अपडेट नहीं हुई।");
  } finally {
    setAdminLoading(false);
  }
}


  async function loadMyPremiumGrants() {
    if (!profile?.id || portal !== "student" || !(profile.role === "student" || profile.role === "owner" || profile.student_access === true)) return;

    const { data, error } = await supabase
      .from("premium_access_grants")
      .select("id,material_id,grant_all_premium")
      .eq("user_id", profile.id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setPremiumGrants(data || []);
  }

  async function changeStudentRole(student, nextRole) {
    if (profile?.role !== "owner" || !student?.id || nextRole !== "admin") return;
    const label = student.full_name || student.email || "this student";
    if (!window.confirm(`क्या ${label} को Admin बनाना चाहते हैं? Admin को Owner द्वारा दी गई Admin permissions मिलेंगी।`)) return;
    setStudentActionLoading(`role:${student.id}`);
    setMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("manage-admins", {
        body: { action: "set_role", id: student.id, role: nextRole },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setMessage(data?.message || "Student को Admin बना दिया गया।");
      await Promise.all([loadPremiumAccessData(), loadAdmins()]);
    } catch (err) {
      setMessage(err.message || "Student को Admin नहीं बनाया जा सका।");
    } finally {
      setStudentActionLoading("");
    }
  }

  async function demoteAdminToStudent(id, name) {
    if (profile?.role !== "owner" || !id) return;
    if (!window.confirm(`क्या ${name || "इस Admin"} को वापस Student बनाना चाहते हैं? उसकी Admin permissions हट जाएँगी।`)) return;
    setAdminLoading(true);
    setMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("manage-admins", {
        body: { action: "set_role", id, role: "student" },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setMessage(data?.message || "Admin को वापस Student बना दिया गया।");
      await Promise.all([loadAdmins(), loadPremiumAccessData()]);
    } catch (err) {
      setMessage(err.message || "Admin role update नहीं हुआ।");
    } finally {
      setAdminLoading(false);
    }
  }

  async function manageStudentAccount(student, action) {
    if (profile?.role !== "owner" || !student?.id) return;
    const label = student.full_name || student.email || "this student";
    const prompts = {
      block: `Block ${label}? They will no longer be able to sign in.`,
      unblock: `Unblock ${label} and allow sign-in again?`,
      delete: `Permanently delete ${label}'s registration? Their Auth account and profile will be removed. They can register again using the same email. This cannot be undone.`,
    };
    if (!window.confirm(prompts[action])) return;
    setStudentActionLoading(`${action}:${student.id}`);
    setMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("manage-students", {
        body: { action, id: student.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setMessage(data?.message || "Student account updated.");
      await loadPremiumAccessData();
    } catch (err) {
      setMessage(err.message || "Student account update failed.");
    } finally {
      setStudentActionLoading("");
    }
  }

  async function loadPremiumAccessData() {
    if (profile?.role !== "owner") return;

    setPremiumAccessLoading(true);
    setMessage("");

    try {
      const [studentsResult, materialsResult, grantsResult] =
        await Promise.all([
          supabase.functions.invoke("manage-students", { body: { action: "list" } }),

          supabase
            .from("materials")
            .select("id,title,board,class_name,subject")
            .eq("is_premium", true)
            .order("title"),

          supabase
            .from("premium_access_grants")
            .select("id,user_id,material_id,grant_all_premium,created_at")
        ]);

      if (studentsResult.error) throw studentsResult.error;
      if (studentsResult.data?.error) throw new Error(studentsResult.data.error);
      if (materialsResult.error) throw materialsResult.error;
      if (grantsResult.error) throw grantsResult.error;

      setStudents(studentsResult.data?.students || []);
      setPremiumMaterials(materialsResult.data || []);
      setPremiumGrants(grantsResult.data || []);

    } catch (err) {
      setMessage(err.message || "Premium Access Data लोड नहीं हुआ।");
    } finally {
      setPremiumAccessLoading(false);
    }
  }

  async function grantPremiumAccess() {
    if (profile?.role !== "owner") return;

    if (!selectedStudentId) {
      setMessage("पहले Student चुनें।");
      return;
    }

    if (!grantAllPremium && !selectedMaterialId) {
      setMessage("पहले Premium Material चुनें।");
      return;
    }

    setPremiumAccessLoading(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("premium_access_grants")
        .insert({
          user_id: selectedStudentId,
          material_id: grantAllPremium ? null : selectedMaterialId,
          grant_all_premium: grantAllPremium,
          created_by: profile.id
        });

      if (error) {
        if (error.code === "23505") {
          throw new Error("इस Student को यह Access पहले से मिला हुआ है।");
        }
        throw error;
      }

      setMessage("Premium Access सफलतापूर्वक दिया गया!");
      await loadPremiumAccessData();

    } catch (err) {
      setMessage(err.message || "Access देने में समस्या हुई।");
    } finally {
      setPremiumAccessLoading(false);
    }
  }

  async function revokePremiumAccess(grantId) {
    if (profile?.role !== "owner") return;

    if (!window.confirm("क्या आप यह Premium Access हटाना चाहते हैं?")) {
      return;
    }

    setPremiumAccessLoading(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("premium_access_grants")
        .delete()
        .eq("id", grantId);

      if (error) throw error;

      setMessage("Premium Access हटा दिया गया।");
      await loadPremiumAccessData();

    } catch (err) {
      setMessage(err.message || "Access हटाने में समस्या हुई।");
    } finally {
      setPremiumAccessLoading(false);
    }
  }

  function resetUploadForm() {
    setTitle(""); setCategory("School"); setJeeLevel("JEE Main"); setSelectedClass("Class 10");
    setSelectedBoard("UP Board"); setSubject(""); setSelectedChapter(""); setCustomChapterName(""); setSelectedMedium("Hindi");
    setMaterialType(getMaterialTypesFor("School", "")[0]); setAdminMaterialTypeFilter("All"); setSelectedFiles([]); setPremium(false); setDownloadEnabled(true);
    setOriginalPriceInput(""); setDiscountPriceInput(""); setMessage("");
    const fileInput = document.querySelector(".upload-form input[type='file']");
    if (fileInput) fileInput.value = "";
  }

  async function uploadMaterial(e) {
    e.preventDefault();
    const chapterToSave = selectedChapter === "__other__" ? customChapterName.trim() : selectedChapter.trim();
    if (!chapterToSave) {
      setMessage("पहले सही Chapter चुनें या नया Chapter लिखें।");
      return;
    }

    const filesToUpload = Array.from(selectedFiles || []);
    if (!filesToUpload.length) {
      setMessage("पहले एक या अधिक PDF या Image चुनें।");
      return;
    }

    const validFiles = [];
    const failedFiles = [];
    filesToUpload.forEach(file => {
      const isPDF = file.type === "application/pdf";
      const isImage = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
      if (!isPDF && !isImage) {
        failedFiles.push(file.name + ": केवल PDF, JPG, PNG और WEBP स्वीकार हैं।");
      } else if (file.size > (isPDF ? 50 * 1024 * 1024 : 15 * 1024 * 1024)) {
        failedFiles.push(file.name + (isPDF ? ": PDF 50 MB से बड़ी है।" : ": Image 15 MB से बड़ी है।"));
      } else {
        validFiles.push(file);
      }
    });

    if (!validFiles.length) {
      setMessage("कोई भी चुनी गई फाइल Upload की शर्तें पूरी नहीं करती। " + failedFiles.join(" "));
      return;
    }

    const uploadOriginalPrice = originalPriceInput.trim() === "" ? null : Number(originalPriceInput);
    const uploadDiscountPrice = discountPriceInput.trim() === "" ? null : Number(discountPriceInput);
    if (premium) {
      if (uploadOriginalPrice === null || !Number.isFinite(uploadOriginalPrice) || uploadOriginalPrice <= 0) {
        setMessage("Premium Material के लिए सही Original Price (₹) डालें।");
        return;
      }
      if (uploadDiscountPrice !== null && (!Number.isFinite(uploadDiscountPrice) || uploadDiscountPrice < 0 || uploadDiscountPrice > uploadOriginalPrice)) {
        setMessage("Discount Price, Original Price से अधिक नहीं हो सकती।");
        return;
      }
    }

    setUploading(true);
    setMessage("");
    setUploadProgress(0);

    const uploadedPaths = [];
    const materialRows = [];
    const successfulFileNames = [];

    try {
      for (let index = 0; index < validFiles.length; index += 1) {
        const file = validFiles[index];
        const isPDF = file.type === "application/pdf";
        const isImage = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
        const fileTimestamp = Date.now() + index;
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${profile.id}/${fileTimestamp}-${index}-${safeName}`;
        const filePaths = [];
        let previewPath = null;

        try {
          setUploadStage(`फाइल ${index + 1}/${validFiles.length}: ${file.name} Upload हो रही है...`);
          await uploadStorageFileWithProgress({
            bucket: "study-materials",
            path,
            file,
            onProgress: value => setUploadProgress(Math.min(90, Math.round(((index + value / 100) / validFiles.length) * 90)))
          });
          filePaths.push(path);

          if (isImage && premium) {
            setUploadStage(`फाइल ${index + 1}/${validFiles.length}: Premium Preview तैयार हो रहा है...`);
            const bitmap = await createImageBitmap(file);
            const scale = Math.min(1, 360 / Math.max(bitmap.width, bitmap.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            const context = canvas.getContext("2d");
            if (!context) {
              bitmap.close();
              throw new Error("Preview तैयार नहीं हो पाया।");
            }
            context.fillStyle = "#211536";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.filter = "blur(26px)";
            context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            context.filter = "none";
            bitmap.close();

            const previewBlob = await new Promise((resolve, reject) => {
              canvas.toBlob(
                blob => blob ? resolve(blob) : reject(new Error("Preview बनाने में समस्या हुई।")),
                "image/webp",
                0.65
              );
            });
            previewPath = `${profile.id}/${fileTimestamp}-${index}-preview.webp`;
            await uploadStorageFileWithProgress({
              bucket: "study-materials",
              path: previewPath,
              file: previewBlob
            });
            filePaths.push(previewPath);
          }

          const fileBaseName = file.name.replace(/\\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
          const materialTitle = (validFiles.length === 1 ? title : `${title} • ${fileBaseName}`).slice(0, 180);
          materialRows.push({
            title: materialTitle,
            description: subject,
            board: category === "School" ? selectedBoard : null,
            class_name: category === "School" ? selectedClass : null,
            medium: selectedMedium,
            subject,
            chapter: chapterToSave || null,
            exam: category === "School" ? null : effectiveUploadCourse,
            material_type: materialType,
            file_url: path,
            file_type: file.type,
            preview_file_url: previewPath,
            is_premium: premium,
            download_enabled: downloadEnabled,
            original_price: premium ? uploadOriginalPrice : null,
            discount_price: premium ? uploadDiscountPrice : null
          });
          uploadedPaths.push(...filePaths);
          successfulFileNames.push(file.name);
        } catch (fileError) {
          if (filePaths.length) {
            await supabase.storage.from("study-materials").remove(filePaths).catch(() => {});
          }
          failedFiles.push(file.name + ": " + (fileError.message || "Upload असफल रहा।"));
        }

        setUploadProgress(Math.min(90, Math.round(((index + 1) / validFiles.length) * 90)));
      }

      if (!materialRows.length) {
        throw new Error("कोई फाइल सफलतापूर्वक Upload नहीं हुई। " + failedFiles.join(" "));
      }

      setUploadStage(`${materialRows.length} Material की जानकारी Save हो रही है...`);
      const { data: insertedMaterials, error: dbError } = await supabase
        .from("materials")
        .insert(materialRows)
        .select("id");

      if (dbError) throw dbError;
      if (!insertedMaterials || insertedMaterials.length !== materialRows.length) {
        throw new Error("कुछ Materials की जानकारी Save नहीं हो पाई। कृपया Materials List जाँचें।");
      }

      insertedMaterials.forEach((materialData, index) => {
        const materialTitle = materialRows[index].title;
        void (async () => {
          try {
            const { data: ownerSettings, error: settingsError } = await supabase
              .from("owner_notification_settings")
              .select("material_alerts, course_alerts")
              .eq("owner_id", profile.id)
              .maybeSingle();
            if (settingsError) throw settingsError;
            const alertsEnabled = category === "School"
              ? (ownerSettings && ownerSettings.material_alerts != null ? ownerSettings.material_alerts : true)
              : (ownerSettings && ownerSettings.course_alerts != null ? ownerSettings.course_alerts : true);
            if (!alertsEnabled) return;
            const targetType = category === "School" ? "board_class" : "course";
            const notificationCourse = category === "School" ? null : profileCourseForExam(effectiveUploadCourse);
            const notificationPayload = {
              action: "create",
              title_hi: "नया स्टडी मटेरियल उपलब्ध है",
              title_en: "New Study Material Available",
              body_hi: materialTitle + " - " + subject + (chapterToSave ? ", " + chapterToSave : "") + " (" + materialType + ")" + (category === "School" ? ", " + selectedBoard + ", " + selectedClass : ", " + effectiveUploadCourse) + " अब उपलब्ध है।",
              body_en: materialTitle + " - " + subject + (chapterToSave ? ", " + chapterToSave : "") + " (" + materialType + ")" + (category === "School" ? ", " + selectedBoard + ", " + selectedClass : ", " + effectiveUploadCourse) + " is now available.",
              category: "material",
              target_type: targetType,
              target_board: category === "School" ? selectedBoard : null,
              target_class: category === "School" ? selectedClass : null,
              target_course: notificationCourse,
              action_url: "/?study_material_id=" + encodeURIComponent(materialData.id),
              is_automatic: true,
              dedupe_key: "material:" + materialData.id
            };
            const { data: created, error: createError } = await supabase.functions.invoke("manage-notifications", { body: notificationPayload });
            if (createError) throw createError;
            if (created && (created.error || !created.notification || !created.notification.id)) throw new Error((created && created.error) || "Notification create failed");
            const { data: sent, error: sendError } = await supabase.functions.invoke("manage-notifications", {
              body: { action: "send", notification_id: created.notification.id }
            });
            if (sendError || (sent && sent.error)) throw sendError || new Error(sent.error);
          } catch (notificationError) {
            console.error("Automatic material notification failed:", notificationError);
          }
        })();
      });

      setSelectedFiles([]);
      setTitle("");
      setSubject("");
      setSelectedChapter("");
      setCustomChapterName("");
      setPremium(false);
      setDownloadEnabled(true);
      setOriginalPriceInput("");
      setDiscountPriceInput("");
      const fileInput = document.querySelector(".upload-form input[type='file']");
      if (fileInput) fileInput.value = "";
      setUploadProgress(100);
      setUploadStage("Batch Upload पूरा! Materials List अपडेट हो रही है...");
      setMessage(`${materialRows.length} फाइलें सफलतापूर्वक Upload हुईं।${failedFiles.length ? " " + failedFiles.length + " फाइलें असफल रहीं: " + failedFiles.join(" ") : ""}`);
      void refreshMaterials().catch(error => console.error("Materials refresh failed:", error));
    } catch (err) {
      if (uploadedPaths.length) {
        await supabase.storage.from("study-materials").remove(uploadedPaths);
      }
      setMessage(err.message || "Upload असफल रहा।");
    } finally {
      setUploading(false);
      setUploadStage("");
      window.setTimeout(() => setUploadProgress(0), 900);
    }
  }

  async function saveMaterialTitle(item) {
    if (profile?.role !== "owner") {
      setMessage("केवल Owner Study Material का नाम बदल सकता है।");
      return;
    }
    const nextTitle = titleEditValue.trim();
    if (!nextTitle) {
      setMessage("Material का नाम खाली नहीं हो सकता।");
      return;
    }
    if (nextTitle.length > 180) {
      setMessage("Material का नाम 180 अक्षरों से कम रखें।");
      return;
    }
    setTitleSaving(true);
    try {
      const { error } = await supabase
        .from("materials")
        .update({ title: nextTitle })
        .eq("id", item.id);
      if (error) throw error;
      setMaterials(current => current.map(row => row.id === item.id ? { ...row, title: nextTitle } : row));
      setTitleEditId(null);
      setTitleEditValue("");
      setMessage("✅ Study Material का नाम सफलतापूर्वक Update हो गया।");
      await refreshMaterials();
    } catch (err) {
      setMessage("नाम Update नहीं हो सका: " + (err?.message || "कृपया दोबारा कोशिश करें।"));
    } finally {
      setTitleSaving(false);
    }
  }

  async function saveMaterialPrice(item) {
    if (profile?.role !== "owner") {
      setMessage("केवल Owner कीमत बदल सकता है।");
      return;
    }

    const originalText = String(originalPriceInput ?? "").trim();
    const discountText = String(discountPriceInput ?? "").trim();
    const original = originalText === "" ? null : Number(originalText);
    const discount = discountText === "" ? null : Number(discountText);

    if (priceIsPremium) {
      if (original === null || !Number.isFinite(original) || original <= 0) {
        setMessage("Premium Material के लिए सही Original Price डालें।");
        return;
      }
      if (discount !== null && (!Number.isFinite(discount) || discount < 0 || discount > original)) {
        setMessage("Discount Price, Original Price से अधिक नहीं हो सकती।");
        return;
      }
    }

    setPriceSaving(true);
    try {
      const { error } = await supabase
        .from("materials")
        .update({
          original_price: priceIsPremium ? original : null,
          discount_price: priceIsPremium ? discount : null,
          is_premium: priceIsPremium
        })
        .eq("id", item.id);

      if (error) throw error;

      setMessage("Material की कीमत सफलतापूर्वक Update हो गई।");
      setEditingMaterialId(null);
      await refreshMaterials();
    } catch (err) {
      setMessage(err.message || "कीमत Update नहीं हो सकी।");
    } finally {
      setPriceSaving(false);
    }
  }

  async function deleteMaterial(item) {
    if (!window.confirm(`क्या "${item.title}" Delete करना चाहते हैं?`)) {
      return;
    }

    const { error } = await supabase
      .from("materials")
      .delete()
      .eq("id", item.id);

    if (error) {
      setMessage(error.message);
      return;
    }

    const filesToRemove = [item.file_url, item.preview_file_url].filter(Boolean);
    const { error: storageError } = await supabase.storage
      .from("study-materials")
      .remove(filesToRemove);

    if (storageError) {
      setMessage(
        "Record हट गया, लेकिन PDF हटाने में समस्या हुई: " +
        storageError.message
      );
    } else {
      setMessage("Material Delete हो गया।");
    }

    await refreshMaterials();
  }

  async function toggleMaterialDownload(item) {
    if (profile?.role !== "owner") {
      setMessage("केवल Owner Download Permission बदल सकता है।");
      return;
    }
    const nextEnabled = !Boolean(item.download_enabled);
    setDownloadSavingId(item.id);
    try {
      const { data, error } = await supabase
        .from("materials")
        .update({ download_enabled: nextEnabled })
        .eq("id", item.id)
        .select("id,download_enabled")
        .single();

      if (error) throw error;
      if (!data || data.download_enabled !== nextEnabled) {
        throw new Error("Database में Download Permission Update नहीं हुई। कृपया Owner Login और Permission जाँचें।");
      }

      setMaterials(current => current.map(material =>
        material.id === item.id
          ? { ...material, download_enabled: data.download_enabled }
          : material
      ));
      setMessage(data.download_enabled
        ? "Download ON कर दिया गया।"
        : "Download OFF कर दिया गया।");
    } catch (error) {
      setMessage(error.message || "Download setting update नहीं हुई।");
      await refreshMaterials();
    } finally {
      setDownloadSavingId("");
    }
  }

  async function downloadMaterial(item) {
    if (!item.download_enabled) {
      setMessage("इस Material का Download Owner ने बंद किया है।");
      return;
    }
    if (item.is_live_html) {
      setMessage("Live Notes को Download नहीं किया जा सकता।");
      return;
    }
    if (item.is_premium && profile?.role !== "owner") {
      const hasPurchase = purchasedMaterialIds.includes(item.id);
      const hasOwnerAccess = premiumGrants.some(grant =>
        grant.grant_all_premium === true || String(grant.material_id) === String(item.id)
      );
      if (!hasPurchase && !hasOwnerAccess) {
        setMessage("इस Premium Material को Download करने के लिए पहले Unlock करें या Owner Access लें।");
        return;
      }
    }
    const { data, error } = await supabase.storage
      .from("study-materials")
      .createSignedUrl(item.file_url, 60, { download: item.title || true });
    if (error || !data?.signedUrl) {
      setMessage(item.is_premium
        ? "Premium Access आवश्यक है।"
        : (error?.message || "Download नहीं हो सका।"));
      return;
    }
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.download = item.title || "study-material";
    document.body.appendChild(link);
    link.click();
    link.remove();

    if (profile?.id && portal === "student") {
      const { error: activityError } = await supabase
        .from("student_material_downloads")
        .insert({ user_id: profile.id, material_id: item.id });
      if (activityError && activityError.code !== "23505") {
        console.warn("Could not record material download:", activityError.message);
      } else {
        window.dispatchEvent(new Event("studyhub-material-activity-updated"));
      }
    }
  }

  async function openMaterial(item) {
    const { data, error } = await supabase.storage
      .from("study-materials")
      .createSignedUrl(item.file_url, 60);

    if (error || !data?.signedUrl) {
      setMessage(
        item.is_premium
          ? "यह Premium Material है। इसे खोलने के लिए Premium Access आवश्यक है।"
          : (error?.message || "Material खोलने में समस्या हुई।")
      );
      return;
    }

    const opened = window.open(data.signedUrl, "_blank", "noopener,noreferrer");

    if (!opened) {
      setMessage("Browser ने नया tab खोलने से रोका। कृपया pop-ups की अनुमति दें।");
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    sessionStorage.removeItem("studyhub-active-portal");
    setPortal("student");
    setProfile(null);
    setEmail("");
    setPassword("");
    setMessage(language === "hi" ? "आप Logout हो गए हैं।" : "You have logged out.");
  }

  const studentBaseMaterials = materials.filter((m) => {
    if (studentSection === "UP Board" || studentSection === "Bihar Board" || studentSection === "CBSE") {
      if (m.board !== studentSection || m.class_name !== studentClass) {
        return false;
      }
    } else if (studentSection === "Class 10 Special") {
      if (m.class_name !== "Class 10") return false;
    } else if (studentSection === "Class 12 Special") {
      if (m.class_name !== "Class 12") return false;
    } else if (m.exam !== studentSection && !(["JEE Main", "JEE Advanced"].includes(studentSection) && m.exam === "JEE")) {
      return false;
    }

    if (m.medium && m.medium !== studentMedium) return false;

    const subjectValues = [studentSubject, getSubjectLabel(studentSubject, "Hindi"), getSubjectLabel(studentSubject, "English")];
    if (studentSubject && !subjectValues.includes(m.subject) && !(studentSection === "NEET" && studentSubject === "Biology" && ["Botany", "Zoology"].includes(m.subject))) return false;
    return true;
  });

  const studentCourseKey = studentSection === "JEE Main" || studentSection === "JEE Advanced" ? "JEE" : studentSection;
  const studentMaterialCourseKey = ["UP Board", "Bihar Board", "CBSE"].includes(studentSection) ? "School" : studentSection;
  const studentCatalogChapters = getChapterEntries({
    board: ["UP Board", "Bihar Board", "CBSE"].includes(studentSection) ? studentSection : null,
    course: ["UP Board", "Bihar Board", "CBSE"].includes(studentSection) ? null : studentCourseKey,
    className: studentClass,
    subject: studentSubject
  });
  const catalogChapterValues = new Set(studentCatalogChapters.flatMap(ch => [ch.en, ch.hi]).filter(Boolean));
  const selectedChapterEntry = studentCatalogChapters.find(ch => [ch.en, ch.hi].includes(studentChapter));
  const selectedChapterValues = new Set([studentChapter, selectedChapterEntry?.en, selectedChapterEntry?.hi].filter(Boolean));
  const availableStudentChapters = [
    ...studentCatalogChapters.map(ch => ({ ...ch, value: ch.en || ch.hi })),
    ...[...new Set(studentBaseMaterials.map(item => String(item.chapter || "").trim()).filter(Boolean))]
      .filter(value => !catalogChapterValues.has(value))
      .map((value, index) => ({ number: studentCatalogChapters.length + index + 1, en: value, hi: value, value }))
  ];

  const studentMaterials = studentBaseMaterials.filter((m) => {
    if (studentChapter === "__none__" && String(m.chapter || "").trim()) return false;
    if (studentChapter && studentChapter !== "__none__" && !selectedChapterValues.has(String(m.chapter || "").trim())) return false;
    if (studentMaterialType && (m.material_type || "Notes") !== studentMaterialType) return false;
    const searchText = [m.title || "", m.subject || "", m.chapter || "", m.material_type || "", m.description || ""].join(" ").toLowerCase();
    return searchText.includes(query.toLowerCase());
  });

  const visibleStudentMaterials = studentMaterials.filter(
    item => (studentAccessType === "All" || Boolean(item.is_premium) === (studentAccessType === "Premium")) &&
      (item.is_live_html !== true || item.live_view_enabled === true)
  );

  const adminSearchMatches = materials.filter((m) => {
    const searchText = [
      m.title, m.board, m.exam, m.class_name, m.medium,
      m.subject, m.chapter, m.material_type, m.description,
      m.is_premium ? "premium subscription paid" : "free"
    ].filter(Boolean).join(" ").toLowerCase();

    return searchText.includes(adminMaterialQuery.trim().toLowerCase()) &&
      (adminMaterialTypeFilter === "All" || (m.material_type || "Notes") === adminMaterialTypeFilter);
  });

  const adminSearchSuggestions = adminMaterialQuery.trim()
    ? adminSearchMatches.slice(0, 6)
    : [];

  useEffect(() => {
    let active = true;

    async function loadPreviewUrls() {
      const premiumImages = materials.filter(item =>
        item.is_premium &&
        item.preview_file_url &&
        ((item.file_type || "").startsWith("image/") ||
          /\.(png|jpe?g|webp)$/i.test(item.file_url || ""))
      );

      const entries = await Promise.all(premiumImages.map(async item => {
        const { data, error } = await supabase.storage
          .from("study-materials")
          .createSignedUrl(item.preview_file_url, 600);
        return error || !data ? null : [item.id, data.signedUrl];
      }));

      if (active) setPreviewUrls(Object.fromEntries(entries.filter(Boolean)));
    }

    loadPreviewUrls();
    return () => { active = false; };
  }, [materials]);


  const handleAppBack = () => {
    // Close the deepest currently open page first; keep form values intact.
    if (showStudentNotificationsPage) { setShowStudentNotificationsPage(false); window.history.replaceState({}, document.title, "/"); return; }
    if (pdfEditorItem) { setPdfEditorItem(null); return; }
    if (liveMaterial) { setLiveMaterial(null); return; }
    if (showStudentMaterialRequest) { setShowStudentMaterialRequest(false); return; }
    if (showOwnerMaterialRequests) { setShowOwnerMaterialRequests(false); return; }
    if (showPremiumUnlockReports) { setShowPremiumUnlockReports(false); return; }
    if (showCoinCenter) { setShowCoinCenter(false); return; }
    if (showAudioNotes) { setShowAudioNotes(false); return; }
    if (showNotesCreator) { setShowNotesCreator(false); setEditingLiveMaterial(null); return; }
    if (showNotificationManagementPage) { setShowNotificationManagementPage(false); return; }
    if (showStudentManagementPage) { setShowStudentManagementPage(false); return; }
    if (showUploadForm) { setShowUploadForm(false); return; }
    if (showCreateAdminForm) { setShowCreateAdminForm(false); return; }
    if (showPremiumAccessPanel) { setShowPremiumAccessPanel(false); return; }
    if (showRegisteredStudents) { setShowRegisteredStudents(false); return; }
    if (showAdmins) { setShowAdmins(false); return; }
    if (studentStep !== 'section') {
      const previous = { pdfs: 'materials', materials: 'chapters', chapters: 'subject', subject: 'section', 'jee-level': 'section', class: 'section' };
      setStudentStep(previous[studentStep] || 'section'); return;
    }
    if (mode === 'register' || mode === 'forgot' || mode === 'reset') { setMode('login'); setMessage(''); setTurnstileToken(''); return; }
  };

  useEffect(() => {
    const onPopState = () => { handleAppBack(); window.history.pushState({ studyHubBackGuard: true }, '', window.location.href); };
    window.history.pushState({ studyHubBackGuard: true }, '', window.location.href);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [showStudentNotificationsPage, pdfEditorItem, liveMaterial, showStudentMaterialRequest, showOwnerMaterialRequests, showPremiumUnlockReports, showCoinCenter, showNotesCreator, showAudioNotes, showNotificationManagementPage, showStudentManagementPage, showUploadForm, showCreateAdminForm, showPremiumAccessPanel, showRegisteredStudents, showAdmins, studentStep, mode]);



  if (showSplash) {
    return (
      <div className="golden-splash">
        <div className="splash-glow" />
        <div className="logo-assembly" aria-label="STUDY HUB logo assembling">
          {Array.from({ length: 9 }, (_, i) => <span key={i} className={`logo-piece piece-${i + 1}`} />)}
          <img className="assembled-logo" src="/brand-logo.svg?v=b23c4fd" alt="STUDY HUB Crown Logo" />
        </div>
        <h1>STUDY <span>HUB</span></h1>
        <p>LEARN • GROW • SUCCEED</p>
        <div className="splash-loader"><span /></div>
        <small>YOUR PREMIUM LEARNING DESTINATION</small>
      </div>
    );
  }

  if ((showStudentNotificationsPage || window.location.pathname === "/notifications") && profile?.role === "student") {
    return (
      <>
        <button type="button" className="studyhub-global-back" onClick={handleAppBack} aria-label="Go back" title="Back">‹ <span>Back</span></button>
        <StudentNotificationsPage profile={profile} language={language} onBack={handleAppBack} />
      </>
    );
  }

  if (profile) {
    return (
      <div className={dark ? "app dark" : "app light"}>
      <button type="button" className="studyhub-global-back" onClick={handleAppBack} aria-label="Go back" title="Back">‹ <span>Back</span></button>
        <header className="navbar">
          {portal === "student" && <button type="button" aria-label="Open Student Profile" title="Student Profile" onClick={() => { setStudentProfileOpenSignal(value => value + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} style={{ position: "absolute", right: 14, top: 10, zIndex: 5, width: 43, height: 43, padding: 0, borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center", border: "2px solid #e9c46a", background: "linear-gradient(135deg,#6d28d9,#0f766e)", color: "#fff", fontSize: 18, fontWeight: 900, boxShadow: "0 0 14px #e9c46a55", cursor: "pointer" }}>{headerAvatarUrl ? <img src={headerAvatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (profile?.full_name || "S").trim().charAt(0).toUpperCase()}</button>}
          <div className="brand">
            <div className="brand-icon">
              <img src="/brand-logo.svg?v=b23c4fd" alt="STUDY HUB" />
            </div>
            <div>
              <h2>STUDY <span>HUB</span></h2>
              <small>{portal.toUpperCase()} PANEL</small>
            </div>
          </div>

          <div>
            <button
              className="icon-btn"
              onClick={() => setLanguage(language === "hi" ? "en" : "hi")}
            >
              {language === "hi" ? "English" : "हिन्दी"}
            </button>
            <button
              className="icon-btn"
              onClick={() => setDark(!dark)}
            >
              {dark ? "☀️" : "🌙"}
            </button>
            <button className="icon-btn" onClick={logout}>
              <span>{t("logout")}</span>
            </button>
          </div>
        </header>

        {profile.role === "owner" && (
          <section aria-label="Owner Passkey Security" style={{margin:"12px 14px",padding:"14px",border:"1px solid #34d39988",borderRadius:14,background:"linear-gradient(120deg,#06281f,#102b25)",color:"#ecfdf5"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
              <span style={{fontSize:26}}>🔐</span>
              <div style={{flex:1,minWidth:160}}>
                <b>OWNER PASSKEY SECURITY</b>
                <div style={{fontSize:12,opacity:.85}}>केवल Owner account • Fingerprint / Face unlock / Device PIN</div>
              </div>
              <button type="button" disabled={passkeyBusy} onClick={handleRegisterOwnerPasskey} style={{border:0,borderRadius:9,padding:"10px 13px",fontWeight:800,background:"#a7f3d0",color:"#052e24"}}>
                {passkeyBusy ? "Please wait…" : ownerPasskeys.length ? "Add another Passkey" : "Set Fingerprint"}
              </button>
            </div>
            <div style={{fontSize:12,marginTop:8,opacity:.9}}>
              {ownerPasskeys.length ? `Registered passkeys: ${ownerPasskeys.length}` : "अभी इस account में कोई Passkey register नहीं है।"}
              {passkeyNotice && <div role="status" style={{marginTop:6}}>{passkeyNotice}</div>}
            </div>
          </section>
        )}
        <main className={profile.role === "owner" ? "owner-main" : ""}>
          {showAudioNotes ? (
            <AudioNotes profile={profile} onBack={() => setShowAudioNotes(false)} />
          ) : staff && showNotesCreator ? (
            <PremiumNotesCreator
              onBack={() => { setShowNotesCreator(false); setEditingLiveMaterial(null); }}
              initialLiveMaterial={editingLiveMaterial}
              onPublishLive={publishLiveMaterial}
              getChapterEntries={getChapterEntries}
              getChapterLabel={getChapterLabel}
              getSubjectsForBoard={getSubjectsForBoard}
              onOpenUpload={(selection, generatedFile) => {
                setCategory(selection.category);
                if (selection.category === "JEE") setJeeLevel(selection.course);
                setSelectedBoard(selection.board || "UP Board");
                setSelectedClass(selection.className);
                setSubject(selection.subject);
                setSelectedMedium(selection.medium);
                setMaterialType(selection.materialType);
                setTitle(selection.title || "");
                if (generatedFile) setPdf(generatedFile);
                const entries = getChapterEntries({ board: selection.category === "School" ? selection.board : null, course: selection.category === "JEE" ? "JEE" : selection.course, className: selection.className, subject: selection.subject });
                const match = entries.find(ch => [ch.en, ch.hi, getChapterLabel(ch, selection.medium)].filter(Boolean).includes(selection.chapter));
                if (match) { setSelectedChapter(match.en || match.hi); setCustomChapterName(""); }
                else { setSelectedChapter("__other__"); setCustomChapterName(selection.chapter || ""); }
                setShowNotesCreator(false);
                setShowUploadForm(true);
              }}
            />
          ) : portal === "student" && showStudentMaterialRequest ? (
            <StudentMaterialRequest profile={profile} language={language} onBack={() => setShowStudentMaterialRequest(false)} />
          ) : staff && showOwnerMaterialRequests ? (
            <OwnerMaterialRequests onBack={() => setShowOwnerMaterialRequests(false)} />
          ) : profile.role === "owner" && showPremiumUnlockReports ? (
            <OwnerPremiumUnlockReports onBack={() => setShowPremiumUnlockReports(false)} />
          ) : profile.role === "owner" && showNotificationManagementPage ? (
            <NotificationManagement profile={profile} language={language} dark={dark} onBack={() => setShowNotificationManagementPage(false)} />
          ) : profile.role === "owner" && showStudentManagementPage ? (
            <section className="student-management-page">
              {selectedStudentProfile && <StudentProfile profile={selectedStudentProfile} language={language} viewAsOwner onBack={() => setSelectedStudentProfile(null)} />}
              <div className="student-page-header">
                <button
                  type="button"
                  className="student-back-btn"
                  onClick={() => setShowStudentManagementPage(false)}
                >
                  ← Back to Owner Panel
                </button>
                <div className="student-page-heading">
                  <span>✦ OWNER EXCLUSIVE</span>
                  <h1>Student <strong>Management</strong></h1>
                  <p>Manage and view your registered learning community.</p>
                </div>
                <button
                  type="button"
                  className="student-refresh-btn"
                  onClick={loadPremiumAccessData}
                  disabled={premiumAccessLoading}
                >
                  {premiumAccessLoading ? "Loading..." : "↻ Refresh Students"}
                </button>
              </div>

              <StaffStudentRegistration profile={profile} onCreated={loadPremiumAccessData} />

              <div className="student-stats-grid">
                <div className="student-stat-card">
                  <span>Total Students</span>
                  <strong>{students.length}</strong>
                  <small>Registered accounts</small>
                </div>
                <div className="student-stat-card">
                  <span>UP Board</span>
                  <strong>{students.filter(s => s.board === "UP Board").length}</strong>
                  <small>UP Board students</small>
                </div>
                <div className="student-stat-card">
                  <span>Bihar Board</span>
                  <strong>{students.filter(s => s.board === "Bihar Board").length}</strong>
                  <small>Bihar Board students</small>
                </div>
                <div className="student-stat-card">
                  <span>CBSE</span>
                  <strong>{students.filter(s => s.board === "CBSE").length}</strong>
                  <small>CBSE students</small>
                </div>
              </div>

              <div className="student-filter-panel">
                <h3>Search & Filter Students</h3>
                <input
                  className="auth-input"
                  value={studentManagementSearch}
                  onChange={e => { setStudentManagementSearch(e.target.value); setShowRegisteredStudents(true); }}
                  placeholder="Search name, mobile or Student ID..."
                />
                <div className="student-filter-grid">
                  <select className="auth-input" value={studentBoardFilter}
                    onChange={e => { setStudentBoardFilter(e.target.value); setShowRegisteredStudents(true); }}>
                    <option value="All">All Boards</option>
                    <option value="UP Board">UP Board</option>
                    <option value="Bihar Board">Bihar Board</option>
                    <option value="CBSE">CBSE</option>
                  </select>
                  <select className="auth-input" value={studentClassFilter}
                    onChange={e => { setStudentClassFilter(e.target.value); setShowRegisteredStudents(true); }}>
                    <option value="All">All Classes</option>
                    {classes.map(option => <option key={option}>{option}</option>)}
                  </select>
                  <select className="auth-input" value={studentCourseFilter}
                    onChange={e => { setStudentCourseFilter(e.target.value); setShowRegisteredStudents(true); }}>
                    <option value="All">All Courses</option>
                    <option>Class 6–8 Foundation</option>
                    <option>Class 9–10 Foundation</option>
                    <option>Class 11–12 Science</option>
                    <option>Class 11–12 Commerce</option>
                    <option>Class 11–12 Humanities</option>
                    <option>JEE Preparation</option>
                    <option>NEET Preparation</option>
                    <option>NDA Preparation</option>
                    <option>CUET Preparation</option>
                    <option>UPSC</option>
                  </select>
                </div>
              </div>

              <div className="student-results-heading">
                <div>
                  <h3>Registered Students</h3>
                  <small className="student-results-hint">
                    {hasStudentManagementCriteria
                      ? "Search / Filter के अनुसार matching students"
                      : "पूरी Registered Students List"}
                  </small>
                </div>
                <span>{filteredManagementStudents.length} / {students.length} Students</span>
              </div>

              <button
                type="button"
                className="student-list-toggle"
                aria-expanded={showRegisteredStudents}
                onClick={() => setShowRegisteredStudents(value => !value)}
              >
                <span>
                  {showRegisteredStudents
                    ? "🔽 Hide Registered Students"
                    : "👨‍🎓 View Registered Students"}
                </span>
                <strong>{showRegisteredStudents ? "−" : "+"}</strong>
              </button>

              {showRegisteredStudents && (
                <div className="student-profile-grid">
                  {filteredManagementStudents.length > 0 ? (
                    filteredManagementStudents.map(s => (
                      <article className="student-profile-card" key={s.id}>
                        <div className="student-profile-top">
                          <div className="student-avatar">{(s.full_name || "S").charAt(0).toUpperCase()}</div>
                          <div>
                            <h4>{s.full_name || "Student"}</h4>
                            <small>Registered Student</small>
                          </div>
                        </div>
                        <p><b>Email:</b> {s.email || "Unavailable"}</p>
                        <p><b>Mobile:</b> {s.mobile || "Not provided"}</p>
                        <p><b>Board:</b> {s.board || "Not provided"}</p>
                        <p><b>Class:</b> {s.class_name || "Not provided"}</p>
                        <p><b>Course:</b> {s.course || "Not provided"}</p>
                        <p><b>Registered:</b> {s.created_at ? new Date(s.created_at).toLocaleDateString() : "N/A"}</p>
                        <span className={s.status === "Blocked" ? "student-account-status blocked" : "student-account-status"}>
                          {s.status === "Blocked" ? "⛔ BLOCKED" : s.status === "Unknown" ? "STATUS UNKNOWN" : "✓ ACTIVE"}
                        </span>
                        <small className="student-id-text">Student ID: {s.id}</small>
                        <button type="button" className="primary-btn" style={{ width: "100%", margin: "10px 0" }} onClick={() => setSelectedStudentProfile(s)}>👤 View Full Student Profile</button>
                        <div className="student-account-actions">
                          <button type="button" className="primary-btn"
                            disabled={studentActionLoading === `role:${s.id}` || s.status === "Unknown"}
                            onClick={() => changeStudentRole(s, "admin")}>
                            {studentActionLoading === `role:${s.id}` ? "Making Admin..." : "Make Admin"}
                          </button>
                          {s.status === "Blocked" ? (
                            <button type="button" className="student-unblock-btn"
                              disabled={studentActionLoading.endsWith(s.id)}
                              onClick={() => manageStudentAccount(s, "unblock")}>
                              {studentActionLoading === `unblock:${s.id}` ? "Please wait..." : "Unblock"}
                            </button>
                          ) : (
                            <button type="button" className="student-block-btn"
                              disabled={studentActionLoading.endsWith(s.id) || s.status === "Unknown"}
                              onClick={() => manageStudentAccount(s, "block")}>
                              {studentActionLoading === `block:${s.id}` ? "Please wait..." : "Block"}
                            </button>
                          )}
                          <button type="button" className="student-delete-btn"
                            disabled={studentActionLoading.endsWith(s.id)}
                            onClick={() => manageStudentAccount(s, "delete")}>
                            {studentActionLoading === `delete:${s.id}` ? "Deleting..." : "Delete Registration"}
                          </button>
                        </div>
                      </article>
                    ))
                  ) : (
                    <p className="student-empty-state">
                      {students.length === 0
                        ? (premiumAccessLoading ? "Loading students..." : "अभी Student List लोड नहीं हुई है। Refresh दबाएँ।")
                        : "इस Search / Filter से कोई Registered Student नहीं मिला।"}
                    </p>
                  )}
                </div>
              )}
              {students.length === 0 && (
                <p className="student-empty-state">
                  {premiumAccessLoading ? "Loading students..." : "अभी Student List लोड नहीं हुई है। Refresh दबाएँ।"}
                </p>
              )}
            </section>
          ) : (
            <>
          {portal !== "student" && (
          <section className="hero">
            <div className="hero-content">
              <div className="welcome">
                ✦ {t("secureCenter")}
              </div>
              <h1>
                {t("welcome")},{" "}
                <span>
                  {profile.role === "owner"
                    ? "Owner"
                    : profile.role === "admin"
                    ? "Admin"
                    : "Student"}
                </span>
              </h1>
              <p>STUDY HUB {t("learningSystem")}</p>
            </div>
          </section>
          )}

          {portal === "student" && <StudentProfile profile={profile} language={language} openSignal={studentProfileOpenSignal} />}

          {staff ? (
            <>
              <section className="quick-stats">
                <div>
                  <BookOpen />
                  <span>
                    <b>{materials.length}</b>
                    <small>{t("totalMaterials")}</small>
                  </span>
                </div>

                <div>
                  <Crown />
                  <span>
                    <b>{materials.filter(m => m.is_premium).length}</b>
                    <small>{t("premiumPDFs")}</small>
                  </span>
                </div>

                <div>
                  <FileText />
                  <span>
                    <b>{materials.filter(m => !m.is_premium).length}</b>
                    <small>{t("freePDFs")}</small>
                  </span>
                </div>
              </section>

              {profile.role === "admin" && (
                <StaffStudentRegistration profile={profile} />
              )}

              <section className="section-area pnc-launcher audio-notes-launcher">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">✦ OWNER & ADMIN • AUDIO STUDIO</span>
                    <h2>Audio Notes Creator</h2>
                    <p className="upload-section-subtitle">Audio files publish करें और Student Audio Library manage करें।</p>
                  </div>
                  <button type="button" className="primary-btn" onClick={() => setShowAudioNotes(true)}>🎧 Open Audio Studio</button>
                </div>
              </section>

              <section className="section-area pnc-launcher">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">✦ OWNER & ADMIN • AI CONTENT CREATOR</span>
                    <h2>AI Premium Study Material Creator</h2>
                    <p className="upload-section-subtitle">Notes को professional study book में बदलें, preview करें और PDF बनाएँ।</p>
                  </div>
                  <button type="button" className="primary-btn" onClick={() => setShowNotesCreator(true)}>✦ Open AI Content Creator</button>
                </div>
              </section>

              <section className="section-area">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">{t("contentManagement")}</span>
                    <h2>{t("uploadMaterial")}</h2>
                    <p className="upload-section-subtitle">Study materials को सुरक्षित तरीके से upload और manage करें।</p>
                  </div>
                  <button
                    type="button"
                    className="owner-material-toggle upload-material-toggle"
                    onClick={() => setShowUploadForm(value => !value)}
                    aria-expanded={showUploadForm}
                  >
                    <span>{showUploadForm ? "▲ Hide Upload Form" : "＋ Open Upload Form"}</span>
                    <strong>{showUploadForm ? "−" : "+"}</strong>
                  </button>
                  <UploadCloud />
                </div>

                {showUploadForm && (
                <form
                  className="category-card upload-form"
                  onSubmit={uploadMaterial}
                >
                  <div className="upload-form-tools"><span>Upload Details</span><button type="button" onClick={resetUploadForm}>↻ Reset Form</button></div>
                  <label>{t("materialTitle")} *</label>
                  <input
                    className="auth-input upload-auto-title"
                    required
                    maxLength={180}
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="आपके चयन के अनुसार नाम अपने-आप बनेगा"
                  />
                  <small className="upload-auto-title-hint">✨ Board/Course • Class • Subject • Chapter • Material Type • FREE/PREMIUM से Stylish नाम अपने-आप तैयार होगा। चाहें तो Upload से पहले इसे edit भी कर सकते हैं।</small>

                  <label>{t("category")} *</label>
                  <select
                    className="auth-input"
                    value={category}
                    onChange={e => {
                      const nextCategory = e.target.value;
                      setCategory(nextCategory);
                      setJeeLevel("JEE Main");
                      setSelectedClass(nextCategory === "JEE" || nextCategory === "NEET" ? "Class 11" : nextCategory === "CUET" ? "Class 12" : nextCategory === "NDA" || nextCategory === "UPSC" ? "12th Pass Out" : "Class 10");
                      setSubject("");
                      setSelectedChapter("");
                      setMaterialType(getMaterialTypesFor(nextCategory === "JEE" ? "JEE Main" : nextCategory, "")[0]);
                    }}
                  >
                    {exams.map(x => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>

                  {category === "School" && (
                    <>
                      <label>{t("board")} *</label>
                      <select
                        className="auth-input"
                        value={selectedBoard}
                        onChange={e => { setSelectedBoard(e.target.value); setSubject(""); setSelectedChapter(""); setMaterialType(getMaterialTypesFor("School", "")[0]); }}
                      >
                        <option>UP Board</option>
                        <option>Bihar Board</option>
                        <option>CBSE</option>
                      </select>

                      <label>{t("class")} *</label>
                      <select
                        className="auth-input"
                        value={selectedClass}
                        onChange={e => { setSelectedClass(e.target.value); setSubject(""); setSelectedChapter(""); setMaterialType(getMaterialTypesFor("School", "")[0]); }}
                      >
                        {boardClasses.map(x => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </>
                  )}

                  {category !== "School" && (
                    <>
                      <label>Class / स्तर *</label>
                      <select className="auth-input" value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSubject(""); setSelectedChapter(""); setMaterialType(getMaterialTypesFor(effectiveUploadCourse, "")[0]); }}>
                        {uploadClassOptions.map(x => <option key={x} value={x}>{x}</option>)}
                      </select>
                    </>
                  )}

                  {category === "JEE" && (
                    <>
                      <label>JEE Level / परीक्षा चुनें *</label>
                      <select className="auth-input" value={jeeLevel} onChange={e => { setJeeLevel(e.target.value); setSubject(""); setSelectedChapter(""); setMaterialType(getMaterialTypesFor(e.target.value, "")[0]); }}>
                        <option value="JEE Main">JEE Main</option>
                        <option value="JEE Advanced">JEE Advanced</option>
                      </select>
                    </>
                  )}

                  <label>Medium / भाषा *</label>
                  <select
                    className="auth-input"
                    value={selectedMedium}
                    onChange={e => { setSelectedMedium(e.target.value); setSelectedChapter(""); }}
                    required
                  >
                    {mediums.map(x => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                  </select>

                  <label>{t("subject")} *</label>
                  <select
                    className="auth-input"
                    required
                    value={subject}
                    onChange={e => { setSubject(e.target.value); setSelectedChapter(""); setMaterialType(getMaterialTypesFor(effectiveUploadCourse, e.target.value)[0]); }}
                  >
                    <option value="">Subject चुनें</option>
                    {uploadSubjects.map(x => (
                      <option key={x} value={x}>{getSubjectLabel(x, selectedMedium)}</option>
                    ))}
                  </select>

                  <label>Chapter / अध्याय *</label>
                  <select className="auth-input" value={selectedChapter} onChange={e => { setSelectedChapter(e.target.value); setCustomChapterName(""); }} required>
                    <option value="">अध्याय चुनें</option>
                    {uploadChapterEntries.map(ch => {
                      const value = ch.en || ch.hi;
                      return <option key={`${ch.number}-${value}`} value={value}>{getChapterLabel(ch, selectedMedium)}</option>;
                    })}
                    {uploadChapterSuggestions.filter(value => !uploadChapterEntries.some(ch => (ch.en || ch.hi) === value)).map((value, index) => <option key={value} value={value}>{uploadChapterEntries.length + index + 1}. {value}</option>)}
                    <option value="__other__">Other / नया Chapter लिखें</option>
                  </select>
                  {selectedChapter === "__other__" && <input className="auth-input" value={customChapterName} onChange={e => setCustomChapterName(e.target.value.slice(0,180))} placeholder={selectedMedium === "Hindi" ? "नए अध्याय का नाम लिखें" : "Enter chapter name"} maxLength={180} required />}
                  <small>पहले चुने गए Subject के अध्याय ही दिखेंगे। सूची में न हो तो Other चुनकर नाम लिखें।</small>

                  <label>Material Type *</label>
                  <select
                    className="auth-input"
                    value={materialType}
                    onChange={e => setMaterialType(e.target.value)}
                  >
                    {materialTypes.map(x => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                  </select>

                  <label className="file-picker">
                    <UploadCloud size={24} />
                    <span>
                      {selectedFiles.length
                        ? `${selectedFiles.length} फाइलें चुनी गईं / Files Selected`
                        : "एक साथ कई PDF या Image चुनें / Select Multiple Files"}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={e => setSelectedFiles(Array.from(e.target.files || []))}
                    />
                  </label>
                  {selectedFiles.length > 0 && (
                    <div style={{margin:"8px 0 14px",padding:"10px 12px",borderRadius:12,border:"1px solid rgba(212,175,55,.35)",background:"rgba(212,175,55,.07)"}}>
                      <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",fontWeight:800,marginBottom:7}}>
                        <span>📁 चुनी गई फाइलें: {selectedFiles.length}</span>
                        <button type="button" className="form-reset-mini" onClick={() => {setSelectedFiles([]); const input=document.querySelector(".upload-form input[type='file']"); if(input) input.value="";}}>सभी हटाएँ</button>
                      </div>
                      <div style={{maxHeight:150,overflowY:"auto",fontSize:12,lineHeight:1.7}}>
                        {selectedFiles.map((file,index) => <div key={file.name+"-"+file.size+"-"+index} style={{display:"flex",justifyContent:"space-between",gap:8}}><span style={{overflowWrap:"anywhere"}}>{index+1}. {file.name}</span><span style={{whiteSpace:"nowrap",opacity:.75}}>{(file.size/1024/1024).toFixed(1)} MB</span></div>)}
                      </div>
                      <small style={{display:"block",marginTop:7,opacity:.8}}>हर PDF की अधिकतम सीमा 50 MB और हर Image की 15 MB है। फाइलें एक-एक करके सुरक्षित रूप से Upload होंगी।</small>
                    </div>
                  )}

                  <label className="premium-check">
                    <input
                      type="checkbox"
                      checked={premium}
                      onChange={e => setPremium(e.target.checked)}
                    />
                    <Crown size={18} />
                    {t("premiumMaterial")}
                  </label>

                  {profile.role === "owner" ? (
                    <div className="upload-download-control"><FileText size={18}/><span>Student Download Permission</span><div className="upload-download-actions"><button type="button" className={downloadEnabled ? "active" : ""} onClick={() => setDownloadEnabled(true)}>ON</button><button type="button" className={!downloadEnabled ? "active off" : ""} onClick={() => setDownloadEnabled(false)}>OFF</button></div></div>
                  ) : <p className="upload-download-note">Download permission Owner controls after upload.</p>}

                  {premium && (
                    <div className="upload-price-fields">
                      <div className="upload-price-heading">👑 Premium Material Price (INR ₹)</div>
                      <label>Original Price (₹) *</label>
                      <input
                        className="auth-input"
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={originalPriceInput}
                        onChange={e => setOriginalPriceInput(e.target.value)}
                        placeholder="जैसे 499"
                      />
                      <label>Discount / Selling Price (₹) — Optional</label>
                      <input
                        className="auth-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={discountPriceInput}
                        onChange={e => setDiscountPriceInput(e.target.value)}
                        placeholder="खाली छोड़ें तो Original Price लागू होगी"
                      />
                      <small>Discount Price, Original Price से अधिक नहीं हो सकती।</small>
                    </div>
                  )}

                  {uploading && (
                    <div role="status" aria-live="polite" style={{margin:"12px 0",padding:"12px",borderRadius:12,background:"rgba(214,166,60,.10)",border:"1px solid rgba(214,166,60,.35)"}}>
                      <div style={{display:"flex",justifyContent:"space-between",gap:12,marginBottom:8,fontWeight:700}}>
                        <span>{uploadStage || "Upload हो रहा है..."}</span><span>{uploadProgress}%</span>
                      </div>
                      <div style={{height:10,overflow:"hidden",borderRadius:20,background:"rgba(148,163,184,.22)"}}>
                        <div style={{height:"100%",width:uploadProgress + "%",borderRadius:20,background:"linear-gradient(90deg,#22c55e,#06b6d4,#fbbf24)",transition:"width .18s ease"}} />
                      </div>
                      <small style={{display:"block",marginTop:7,opacity:.8}}>कृपया Upload पूरा होने तक पेज बंद न करें।</small>
                    </div>
                  )}
                  {selectedFiles.length > 0 && (
                    <button
                      type="submit"
                      className="primary-btn"
                      disabled={uploading}
                      style={{
                        width: "100%",
                        justifyContent: "center",
                        marginTop: 8
                      }}
                    >
                      {uploading
                        ? <Loader2 className="spin" />
                        : <UploadCloud />}
                      {uploading
                        ? t("uploading")
                        : `Upload ${selectedFiles.length} File${selectedFiles.length === 1 ? "" : "s"} / फाइलें Upload करें`}
                    </button>
                  )}
                </form>
                )}
              </section>

              {profile.role === "owner" && (
                <section className="premium-banner">
                  <ShieldCheck size={30} />
                  <div>
                    <h3>{t("ownerActive")}</h3>
                    <p>
                      </p>
                   
<div className="category-card owner-fold-section">
  <button
    type="button"
    className="owner-material-toggle admin-list-toggle"
    onClick={() => setShowCreateAdminForm(value => !value)}
    aria-expanded={showCreateAdminForm}
  >
    <span>{showCreateAdminForm ? "▲ Hide Create New Admin" : "＋ Create New Admin"}</span>
    <strong>{showCreateAdminForm ? "−" : "+"}</strong>
  </button>
  {showCreateAdminForm && (
  <form onSubmit={createAdmin} className="category-card owner-create-admin-form">
  <h3>➕ {t("createAdmin")}</h3>

  <label>{t("adminName")}</label>
  <input
    className="auth-input"
    required
    value={adminName}
    onChange={e => setAdminName(e.target.value)}
    placeholder={t("adminName")}
  />

  <label>{t("adminEmail")}</label>
  <input
    className="auth-input"
    type="email"
    required
    value={adminEmail}
    onChange={e => setAdminEmail(e.target.value)}
    placeholder={t("adminEmail")}
  />

  <label>{t("temporaryPassword")}</label>
  <div className="password-field">
    <input
      className="auth-input"
      type={showAdminPassword ? "text" : "password"}
      required
      minLength={8}
      value={adminPassword}
      onChange={e => setAdminPassword(e.target.value)}
      placeholder={language === "hi" ? "कम से कम 8 अक्षर" : "Minimum 8 characters"}
    />
    <button className="password-toggle" type="button" onClick={() => setShowAdminPassword(v => !v)} aria-label={showAdminPassword ? "Hide password" : "Show password"}>{showAdminPassword ? "Hide" : "Show"}</button>
  </div>

  <button
    className="primary-btn"
    type="submit"
    disabled={loading}
  >
    {loading ? t("creatingAdmin") : t("createAdmin")}
  </button>
  </form>
  )}
</div>

<div className="category-card">
  <h3>👥 {t("adminManagement")}</h3>

  <button
    type="button"
    className="owner-material-toggle admin-list-toggle"
    onClick={() => {
      if (!showAdmins) loadAdmins();
      setShowAdmins(value => !value);
    }}
    disabled={adminLoading}
    aria-expanded={showAdmins}
  >
    <span>{adminLoading ? t("loading") : showAdmins ? "▲ Hide All Admins" : "▼ View All Admins"}</span>
    <strong>{showAdmins ? "−" : "+"}</strong>
  </button>

  {showAdmins && (
  <>
  {admins.length === 0 && !adminLoading && (
    <p>{t("noAdmin")}</p>
  )}

  {admins.map((admin) => (
    <div key={admin.id} className="category-card">
      <h4>{admin.full_name || "Admin"}</h4>
      <p>Email: {admin.email || t("available")}</p>
      <p>ID: {admin.id}</p>
      <p>{t("created")}: {admin.created_at ? new Date(admin.created_at).toLocaleDateString() : "उपलब्ध नहीं"}</p>

      <label>
        <input
          type="checkbox"
          checked={admin.can_upload ?? false}
          disabled={adminLoading}
          onChange={(e) =>
            updateAdminPermissions(
              admin.id,
              e.target.checked,
              admin.can_delete ?? false,
              admin.can_view_premium ?? false
            )
          }
        />
        {t("uploadPermission")}
      </label>

      <br />

      <label>
        <input
          type="checkbox"
          checked={admin.can_delete ?? false}
          disabled={adminLoading}
          onChange={(e) =>
            updateAdminPermissions(
              admin.id,
              admin.can_upload ?? false,
              e.target.checked,
              admin.can_view_premium ?? false
            )
          }
        />
        {t("deletePermission")}
      </label>

      <br />

      <label>
        <input
          type="checkbox"
          checked={admin.can_view_premium ?? false}
          disabled={adminLoading}
          onChange={(e) =>
            updateAdminPermissions(
              admin.id,
              admin.can_upload ?? false,
              admin.can_delete ?? false,
              e.target.checked
            )
          }
        />
        Allow Admin to View Premium PDFs
      </label>

      <br />

      <button
        type="button"
        className="primary-btn"
        disabled={adminLoading}
        onClick={() => demoteAdminToStudent(admin.id, admin.full_name)}
      >
        Make Student
      </button>
      <button
        type="button"
        className="primary-btn"
        disabled={adminLoading}
        onClick={() => deleteAdmin(admin.id)}
      >
        {t("deleteAdmin")}
      </button>
    </div>
  ))}
  </>
  )}
</div>

<div className="category-card student-management-launch">
  <h3>👨‍🎓 Student Management</h3>
  <p>सभी Registered Students को अलग सुरक्षित पेज पर देखें और manage करें।</p>
  <button
    type="button"
    className="primary-btn"
    onClick={() => {
      setShowStudentManagementPage(true);
      loadPremiumAccessData();
    }}
  >
    Open Student Management →
  </button>
</div>

<button type="button" className="notification-launch-card" onClick={() => { setShowStudentManagementPage(false); setShowPremiumUnlockReports(true); }}>
  <span className="notification-launch-icon">👑</span>
  <span className="notification-launch-copy"><b>Premium Unlock Reports</b><small>किस Student ने कौन-सा Premium Material unlock किया, देखें</small></span>
  <span className="notification-launch-arrow">Open →</span>
</button>

<button type="button" className="notification-launch-card" onClick={() => { setShowStudentManagementPage(false); setShowOwnerMaterialRequests(true); }}>
  <span className="notification-launch-icon">📩</span>
  <span className="notification-launch-copy"><b>Student Material Requests</b><small>Students की material मांगें देखें और status update करें</small></span>
  <span className="notification-launch-arrow">Open →</span>
</button>

<button type="button" className="notification-launch-card" onClick={() => { setShowStudentManagementPage(false); setShowNotificationManagementPage(true); }}>
  <span className="notification-launch-icon">🔔</span>
  <span className="notification-launch-copy"><b>Notification Management</b><small>Send, schedule and manage student notifications</small></span>
  <span className="notification-launch-arrow">Open →</span>
</button>

<div className="category-card owner-fold-section">
  <button
    type="button"
    className="owner-material-toggle admin-list-toggle"
    onClick={() => setShowPremiumAccessPanel(value => !value)}
    aria-expanded={showPremiumAccessPanel}
  >
    <span>{showPremiumAccessPanel ? "▲ Hide Premium Access Management" : "🔐 Open Premium Access Management"}</span>
    <strong>{showPremiumAccessPanel ? "−" : "+"}</strong>
  </button>
  {showPremiumAccessPanel && (
  <>
  <h3>🔐 Premium Access Management</h3>
  <p>किसी Student को एक PDF या सभी Premium PDFs का Access दें।</p>

  <button
    type="button"
    className="primary-btn"
    onClick={loadPremiumAccessData}
    disabled={premiumAccessLoading}
  >
    {premiumAccessLoading ? "Loading..." : "Load Students & Access"}
  </button>

  <label>Search Student</label>
  <input
    className="auth-input"
    value={studentSearch}
    onChange={e => setStudentSearch(e.target.value)}
    placeholder="Student का नाम या ID खोजें"
  />

  <label>Select Student</label>
  <select
    className="auth-input"
    value={selectedStudentId}
    onChange={e => setSelectedStudentId(e.target.value)}
  >
    <option value="">-- Student चुनें --</option>
    {students
      .filter(s =>
        (s.full_name || "").toLowerCase().includes(studentSearch.toLowerCase()) ||
        s.id.toLowerCase().includes(studentSearch.toLowerCase())
      )
      .map(s => (
        <option key={s.id} value={s.id}>
          {(s.full_name || "Student") + " | " + (s.board || "Board N/A") + " | " + s.id.slice(0, 8)}
        </option>
      ))}
  </select>

  <label>
    <input
      type="checkbox"
      checked={grantAllPremium}
      onChange={e => setGrantAllPremium(e.target.checked)}
    />
    सभी Premium Materials का Access दें
  </label>

  {!grantAllPremium && (
    <>
      <label>Select Premium Material</label>
      <select
        className="auth-input"
        value={selectedMaterialId}
        onChange={e => setSelectedMaterialId(e.target.value)}
      >
        <option value="">-- Material चुनें --</option>
        {premiumMaterials.map(m => (
          <option key={m.id} value={m.id}>
            {m.title} | {m.board || m.class_name || ""}
          </option>
        ))}
      </select>
    </>
  )}

  <button
    type="button"
    className="primary-btn"
    onClick={grantPremiumAccess}
    disabled={premiumAccessLoading}
  >
    Grant Premium Access
  </button>

  <h3>📋 Current Access Grants</h3>

  {premiumGrants.length === 0 && (
    <p>अभी कोई Premium Access Grant नहीं है।</p>
  )}

  {premiumGrants.map(g => {
    const student = students.find(s => s.id === g.user_id);
    const material = premiumMaterials.find(m => m.id === g.material_id);

    return (
      <div className="category-card" key={g.id}>
        <b>{student?.full_name || "Student"}</b>
        <p>
          {g.grant_all_premium
            ? "All Premium Materials"
            : material?.title || "Premium Material"}
        </p>
        <small>Student ID: {g.user_id.slice(0, 8)}</small>
        <button
          type="button"
          className="primary-btn"
          onClick={() => revokePremiumAccess(g.id)}
          disabled={premiumAccessLoading}
        >
          Revoke Access
        </button>
      </div>
    );
  })}
  </>
  )}
</div>

                  </div>
                </section>
              )}

              <section className="section-area owner-material-manager">
                <div className="section-heading owner-material-heading">
                  <div>
                    <span className="eyebrow">CONTENT LIBRARY</span>
                    <h2>{t("manageMaterials")}</h2>
                    <small>{materials.length} uploaded materials • सुरक्षित प्रबंधन</small>
                  </div>
                  <BookOpen />
                </div>
                <button
                  type="button"
                  className="owner-material-toggle"
                  onClick={() => setShowAllOwnerMaterials(value => !value)}
                  aria-expanded={showAllOwnerMaterials}
                >
                  <span>{showAllOwnerMaterials ? "▲ कम दिखाएँ" : "▼ सभी Materials देखें"}</span>
                  <strong>{materials.length}</strong>
                </button>

                {showAllOwnerMaterials && (
                <>
                <div className="search-box admin-material-search">
                  <Search />
                  <input
                    value={adminMaterialQuery}
                    onChange={e => setAdminMaterialQuery(e.target.value)}
                    placeholder="Search all materials: Title, Subject, Board, Exam, Type..."
                  />
                  {adminMaterialQuery && (
                    <button type="button" onClick={() => setAdminMaterialQuery("")}>
                      Clear
                    </button>
                  )}
                </div>
                <label className="sr-only" htmlFor="owner-material-type-filter">Filter by study material type</label>
                <select id="owner-material-type-filter" className="auth-input" value={adminMaterialTypeFilter} onChange={e => setAdminMaterialTypeFilter(e.target.value)}>
                  <option value="All">All Study Material Types</option>
                  {UNIVERSAL_MATERIAL_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>

                {adminSearchSuggestions.length > 0 && (
                  <div className="admin-search-suggestions">
                    {adminSearchSuggestions.map(item => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setAdminMaterialQuery(item.title || "")}
                      >
                        <span>{item.title}</span>
                        <small>
                          {item.subject || item.exam || item.board || ""}
                          {" • "}
                          {item.is_premium ? "👑 Premium" : "Free"}
                        </small>
                      </button>
                    ))}
                  </div>
                )}
                </>
                )}

                {showAllOwnerMaterials && (
                <>
                <div className="owner-material-results-count">
                  <span>📚 Showing {adminSearchMatches.length} of {materials.length} materials</span>
                  <span>{adminMaterialQuery ? "🔎 Filtered Results" : "✨ Complete Library"}</span>
                </div>

                <div className="material-list">
                  {adminSearchMatches.map(item => (
                    <article className="material-item" key={item.id}>
                      <FileText size={24} />
                      <div className="material-info">
                        {profile?.role === "owner" && titleEditId === item.id ? (
                          <div className="owner-title-editor">
                            <label htmlFor={`material-title-${item.id}`}>Study Material का नया नाम</label>
                            <input
                              id={`material-title-${item.id}`}
                              value={titleEditValue}
                              maxLength={180}
                              onChange={event => setTitleEditValue(event.target.value)}
                              onKeyDown={event => { if (event.key === "Enter") saveMaterialTitle(item); }}
                              placeholder="नया नाम लिखें"
                            />
                            <div className="owner-title-actions">
                              <button type="button" className="primary-btn" disabled={titleSaving} onClick={() => saveMaterialTitle(item)}>
                                {titleSaving ? "Saving..." : "Save Name"}
                              </button>
                              <button type="button" className="icon-btn" disabled={titleSaving} onClick={() => { setTitleEditId(null); setTitleEditValue(""); }}>Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <b>{item.title}</b>
                        )}
                        <small>
                          {item.board || item.exam || ""}
                          {" • "}
                          {item.class_name || ""}
                          {item.medium ? ` • ${item.medium}` : ""}
                          {item.subject ? ` • ${item.subject}` : ""}
                          {item.chapter ? ` • ${item.chapter}` : ""}
                          {` • ${item.material_type || "Notes"}`}
                        </small>
                        <span className={item.is_premium ? "premium-label" : "free-label"}>
                          {item.is_premium ? t("premium") : t("free")}
                        </span>
                        {profile?.role === "owner" && item.created_at && (
                          <small>
                            {t("uploaded")}: {new Date(item.created_at).toLocaleString("en-IN", {
                              timeZone: "Asia/Kolkata",
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true
                            })} IST
                          </small>
                        )}
                      </div>
                      {profile?.role === "owner" && titleEditId !== item.id && (
                        <button
                          type="button"
                          className="icon-btn owner-title-edit-btn"
                          onClick={() => { setTitleEditId(item.id); setTitleEditValue(item.title || ""); }}
                          title="Edit Study Material Name"
                        >
                          ✏️ Edit Name
                        </button>
                      )}
                      {profile?.role === "owner" && !item.is_live_html && String(item.file_url || "").toLowerCase().includes(".pdf") ? (
                        <>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setPdfEditorItem(item)}
                            title="Open PDF in Study Hub Editor"
                          >
                            <FileText size={17} /> Edit PDF
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openMaterial(item)}
                            title="Open PDF normally"
                          >
                            <FileText size={17} /> Open PDF
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => item.is_live_html ? setLiveMaterial(item) : openMaterial(item)}
                          title={item.is_live_html ? "View Live Notes" : "View PDF"}
                        >
                          <FileText size={17} />
                          {item.is_live_html ? "View Live Notes" : "View PDF"}
                        </button>
                      )}
                      {!item.is_live_html && item.download_enabled && (
                        <button type="button" className="icon-btn" onClick={() => downloadMaterial(item)}>
                          ⬇ Download
                        </button>
                      )}
                      {item.is_live_html && profile?.role === "owner" && (
                        <>
                        <button type="button" className="icon-btn" onClick={() => { setEditingLiveMaterial(item); setShowNotesCreator(true); }}>
                          ✎ Edit Code
                        </button>
                        <button type="button" className="icon-btn" disabled={liveViewSavingId === item.id} onClick={() => toggleLiveView(item)}>
                          {liveViewSavingId === item.id ? "Saving…" : item.live_view_enabled === true ? "👁️ Live View ON · Turn OFF" : "🚫 Live View OFF · Turn ON"}
                        </button>
                        </>
                      )}
                      {profile?.role === "owner" && !item.is_live_html && (
                        <div className="owner-price-editor">
                          <button type="button" className="icon-btn" disabled={downloadSavingId === item.id} onClick={() => toggleMaterialDownload(item)}>
                            {downloadSavingId === item.id ? "Saving..." : item.download_enabled ? "Download: ON · Turn OFF" : "Download: OFF · Turn ON"}
                          </button>
                          <div className="price-current">
                            <b>{item.is_premium ? "Premium" : "Free"}</b>
                            {item.is_premium && (
                              <span>
                                ₹{item.discount_price ?? item.original_price ?? "Price not set"}
                                {item.discount_price != null && item.original_price != null && (
                                  <del> ₹{item.original_price}</del>
                                )}
                              </span>
                            )}
                          </div>
                          {editingMaterialId === item.id ? (
                            <div className="price-edit-fields">
                              <label>
                                Access Type
                                <select
                                  value={priceIsPremium ? "premium" : "free"}
                                  onChange={(e) => setPriceIsPremium(e.target.value === "premium")}
                                >
                                  <option value="premium">Premium</option>
                                  <option value="free">Free</option>
                                </select>
                              </label>
                              {priceIsPremium && (
                                <>
                                  <label>
                                    Original Price (₹)
                                    <input
                                      type="number"
                                      min="0.01"
                                      step="0.01"
                                      value={originalPriceInput}
                                      onChange={(e) => setOriginalPriceInput(e.target.value)}
                                      placeholder="जैसे 499"
                                    />
                                  </label>
                                  <label>
                                    Discount Price (₹)
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={discountPriceInput}
                                      onChange={(e) => setDiscountPriceInput(e.target.value)}
                                      placeholder="जैसे 199"
                                    />
                                  </label>
                                </>
                              )}
                              <button
                                type="button"
                                className="primary-btn"
                                disabled={priceSaving}
                                onClick={() => saveMaterialPrice(item)}
                              >
                                {priceSaving ? "Saving..." : "Save Price"}
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                disabled={priceSaving}
                                onClick={() => setEditingMaterialId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => {
                                setEditingMaterialId(item.id);
                                setPriceIsPremium(Boolean(item.is_premium));
                                setOriginalPriceInput(item.original_price ?? "");
                                setDiscountPriceInput(item.discount_price ?? "");
                              }}
                            >
                              Edit Price
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => deleteMaterial(item)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </article>
                  ))}

                  {materials.length === 0 && (
                    <p className="empty">
                      {t("noMaterials")}
                    </p>
                  )}
                </div>
                </>
                )}
              </section>
            </>
          ) : (
            <section className="section-area student-dashboard-festival-surface">
              {studentStep === "section" && (
              <>
              <FestivalExperience language={language} />
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    {t("studentSpace")}
                  </span>
                  <h2>{t("myDashboard")}</h2>
                  <p>{t("successStart")}</p>
                </div>
                <GraduationCap size={32} />
              </div>

              <div className="student-welcome student-welcome-premium">
                <span className="student-welcome-kicker">✦ STUDY HUB • STUDENT EXCELLENCE PORTAL ✦</span>
                <div className="student-welcome-heading-row">
                  <h2>
                    WELCOME, FUTURE ACHIEVER, <strong>{profile.full_name || t("student")}</strong> ✨
                  </h2>
                  <div className="student-welcome-notification">
                    <StudentNotificationCenter profile={profile} language={language} onOpen={() => { setShowStudentNotificationsPage(true); window.history.pushState({ studyHubNotifications: true }, "", "/notifications"); }} />
                  </div>
                </div>
                <p>
                  {language === "hi"
                    ? "आपकी सफलता की नई उड़ान यहीं से शुरू होती है। आज सीखें, आगे बढ़ें और अपने लक्ष्य हासिल करें।"
                    : "Your journey to excellence starts here. Learn, grow and achieve your goals every day."}
                </p>
                <span className="student-welcome-motto">LEARN • GROW • SUCCEED</span>
              </div>

              <button type="button" className="sh-request-entry" onClick={() => setShowAudioNotes(true)}>
                <span>🎧</span><b>STUDENT AUDIO LIBRARY</b><small>अपनी Study Audio Notes सुनें</small><strong>OPEN →</strong>
              </button>
              <button type="button" className="sh-request-entry" onClick={() => setShowStudentMaterialRequest(true)}>
                <span>📩</span><b>REQUEST A MATERIAL</b><small>अपनी ज़रूरत का Study Material मँगाएँ</small><strong>OPEN →</strong>
              </button>
              <WebPushPrompt profile={profile} language={language} />
              </>
              )}
              {showCoinCenter && <StudentCoinCenter profile={profile} language={language} onClose={() => setShowCoinCenter(false)} />}

              {studentStep !== "section" && (
                <nav aria-label="Study navigation" style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:6,margin:"10px 0 16px",padding:"9px 10px",borderRadius:14,background:"rgba(214,166,60,.10)",border:"1px solid rgba(214,166,60,.35)"}}>
                  <button type="button" onClick={() => { if (studentSection === "JEE Main" || studentSection === "JEE Advanced") setStudentSection("JEE"); setStudentSubject(""); setStudentChapter(""); setStudentMaterialType(""); setStudentStep("section"); }} style={{border:0,borderRadius:20,padding:"7px 10px",background:"#1e293b",color:"#fbbf24",fontWeight:800}}>{studentMedium === "Hindi" ? "कोर्स" : "Course"}: {studentSection}</button>
                  {studentStep !== "jee-level" && <><span>›</span><button type="button" onClick={() => { setStudentSubject(""); setStudentChapter(""); setStudentMaterialType(""); setStudentStep(["UP Board","Bihar Board","CBSE"].includes(studentSection) ? "class" : "subject"); }} style={{border:0,borderRadius:20,padding:"7px 10px",background:"#1e293b",color:"#fff"}}>{studentMedium === "Hindi" ? "कक्षा" : "Class"}: {studentClass}</button></>}
                  {studentSubject && <><span>›</span><button type="button" onClick={() => { setStudentChapter(""); setStudentMaterialType(""); setStudentStep("subject"); }} style={{border:0,borderRadius:20,padding:"7px 10px",background:"#1e293b",color:"#fff"}}>{getSubjectLabel(studentSubject,studentMedium)}</button></>}
                  {studentChapter && studentChapter !== "__none__" && <><span>›</span><button type="button" onClick={() => { setStudentMaterialType(""); setStudentStep("chapters"); }} style={{border:0,borderRadius:20,padding:"7px 10px",background:"#1e293b",color:"#fff",maxWidth:180,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{selectedChapterEntry ? getChapterLabel(selectedChapterEntry, studentMedium) : studentChapter}</button></>}
                  {studentMaterialType && <><span>›</span><button type="button" onClick={() => setStudentStep("materials")} style={{border:0,borderRadius:20,padding:"7px 10px",background:"#1e293b",color:"#fff"}}>{studentMaterialType}</button></>}
                </nav>
              )}
              {studentStep !== "section" && (
                <button
                  className="primary-btn"
                  type="button"
                  onClick={() => {
                    if (studentStep === "class" || studentStep === "jee-level") setStudentStep("section");
                    else if (studentStep === "subject") {
                      const fromJee = studentSection === "JEE Main" || studentSection === "JEE Advanced";
                      setStudentStep(
                        studentSection === "UP Board" || studentSection === "Bihar Board" || studentSection === "CBSE"
                          ? "class"
                          : fromJee ? "jee-level" : "section"
                      );
                      if (fromJee) setStudentSection("JEE");
                    } else if (studentStep === "chapters") setStudentStep("subject");
                    else if (studentStep === "materials") setStudentStep("chapters");
                    else if (studentStep === "pdfs") setStudentStep("materials");
                  }}
                >
                  ← Back
                </button>
              )}

              {studentStep === "section" && (
              <>
              <h3>{t("exploreSections")}</h3>

              <div className="student-grid">
                {sections.map((item, index) => (
                  <button
                    key={item}
                    className={
                      studentSection === item
                        ? "student-card student-course-card selected"
                        : "student-card student-course-card"
                    }
                    style={{ "--material-accent": COURSE_ACCENTS[item] || "#d6a63c" }}
                    onClick={() => {
                      setStudentSection(item);
                      setStudentSubject("");
                      setStudentChapter("");
                      setStudentMaterialType("");
                      setStudentMaterialTypeSearch("");
                      setShowAllMaterialTypes(false);
                      setQuery("");
                      if (item === "UP Board" || item === "Bihar Board" || item === "CBSE") {
                        setStudentStep("class");
                      } else if (item === "JEE") {
                        setStudentClass("Class 11");
                        setStudentStep("jee-level");
                      } else {
                        setStudentClass(item === "NEET" ? "Class 11" : item === "CUET" ? "Class 12" : "12th Pass Out");
                        setStudentStep("subject");
                      }
                    }}
                  >
                    <span className="student-course-glow" aria-hidden="true" />
                    <span className="student-course-emoji" aria-hidden="true">
                      {sectionVisuals[item]?.[0] || "📚"}
                    </span>
                    <b>{item}</b>
                    <small className="student-course-caption">{sectionVisuals[item]?.[2] || "EXPLORE STUDY MATERIALS"}</small>
                    <span className="student-course-cta">EXPLORE NOW <span aria-hidden="true">→</span></span>
                  </button>
                ))}
              </div>
              </>
              )}

              {studentStep === "jee-level" && studentSection === "JEE" && (
                <>
                  <h3>Choose Your JEE Preparation</h3>
                  <div className="student-grid">
                    {["JEE Main", "JEE Advanced"].map(level => (
                      <button
                        key={level}
                        type="button"
                        className="student-card student-course-card"
                        style={{ "--material-accent": COURSE_ACCENTS[level] || "#c084fc" }}
                        onClick={() => {
                          setStudentSection(level);
                          setStudentSubject("");
                          setStudentMaterialType("");
                          setQuery("");
                          setStudentStep("subject");
                        }}
                      >
                        <span className="student-course-glow" aria-hidden="true" />
                        <span className="student-course-emoji" aria-hidden="true">
                          {sectionVisuals[level]?.[0]}
                        </span>
                        <b>{level}</b>
                        <small className="student-course-caption">
                          {level === "JEE Main" ? "MAIN EXAM PREPARATION" : "ADVANCED EXAM PREPARATION"}
                        </small>
                        <span className="student-course-cta">EXPLORE NOW <span aria-hidden="true">→</span></span>
                      </button>
                    ))}
                  </div>
                </>
              )}


              {studentStep === "class" &&
               (studentSection === "UP Board" ||
                studentSection === "Bihar Board" ||
                studentSection === "CBSE") && (
                <>
                  <h3>{t("selectClass")}</h3>
                  <div className="class-grid">
                    {boardClasses.map(c => (
                      <button
                        key={c}
                        className={
                          studentClass === c
                            ? "class-btn active"
                            : "class-btn"
                        }
                        onClick={() => {
                          setStudentClass(c);
                          setStudentSubject("");
                          setStudentChapter("");
                          setStudentMaterialType("");
                          setQuery("");
                          setStudentStep("subject");
                        }}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {studentStep === "subject" &&
               (studentSection === "UP Board" ||
                studentSection === "Bihar Board" ||
                studentSection === "CBSE") && (
                <>
                  {true && (
                    <>
                      <h3>Medium / माध्यम</h3>
                      <div className="class-grid">
                        {mediums.map(m => (
                          <button
                            key={m}
                            className={studentMedium === m ? "class-btn active" : "class-btn"}
                            onClick={() => {
                              setStudentMedium(m);
                              setStudentSubject("");
                              setStudentChapter("");
                              setStudentMaterialType("");
                            }}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <h3>Subject / विषय चुनें</h3>
                  <div className="student-grid">
                    {getSubjectsForBoard(studentSection, studentClass).map(sub => (
                      <button
                        key={sub}
                        className={studentSubject === sub ? "student-card student-subject-card selected" : "student-card student-subject-card"}
                        onClick={() => {
                          setStudentSubject(sub);
                          setStudentChapter("");
                          setStudentMaterialType("");
                          setStudentMaterialTypeSearch("");
                          setShowAllMaterialTypes(false);
                          setStudentStep("chapters");
                        }}
                      >
                        <span className="student-emoji student-subject-emoji">{getSubjectVisual(sub).emoji}</span>
                        <b>{getSubjectLabel(sub, studentMedium)}</b>
                        <small className="student-subject-caption">EXPLORE SUBJECT</small>
                        <span className="student-subject-arrow" aria-hidden="true">↗</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {studentStep === "subject" &&
               !["UP Board", "Bihar Board", "CBSE"].includes(studentSection) && (
                  <>
                    <h3>Medium / माध्यम</h3>
                    <div className="class-grid">
                      {mediums.map(m => (
                        <button
                          key={m}
                          className={studentMedium === m ? "class-btn active" : "class-btn"}
                          onClick={() => {
                            setStudentMedium(m);
                            setStudentSubject("");
                            setStudentChapter("");
                            setStudentMaterialType("");
                          }}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    <h3>{studentMedium === "Hindi" ? "कक्षा चुनें" : "Choose Class"}</h3>
                    <div className="class-grid">
                      {(studentSection === "JEE Main" || studentSection === "JEE Advanced" || studentSection === "NEET" ? ["Class 11", "Class 12"] : studentSection === "CUET" ? ["Class 12"] : ["12th Pass Out"]).map(level => (
                        <button type="button" key={level} className={studentClass === level ? "class-btn active" : "class-btn"} onClick={() => { setStudentClass(level); setStudentSubject(""); setStudentChapter(""); setStudentMaterialType(""); }}>{level}</button>
                      ))}
                    </div>

                    <h3>Subject / विषय चुनें</h3>
                    <div className="student-grid">
                      {getSubjectsForCourse(studentSection).map(sub => (
                        <button
                          key={sub}
                          className={studentSubject === sub ? "student-card student-subject-card selected" : "student-card student-subject-card"}
                          onClick={() => {
                            setStudentSubject(sub);
                            setStudentChapter("");
                            setStudentMaterialType("");
                            setStudentStep("chapters");
                          }}
                        >
                          <span className="student-emoji">📚</span>
                          <b>{getSubjectLabel(sub, studentMedium)}</b>
                          <small>Study Materials</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}

              {studentStep === "chapters" && studentSubject && (
                <>
                  <div className="study-section-title"><span>📖 CHOOSE YOUR CHAPTER</span><h3>{studentMedium === "Hindi" ? "अध्याय चुनें" : "Choose a Chapter"}</h3><p>{studentMedium === "Hindi" ? "अध्याय संख्या और नाम के अनुसार चुनें।" : "Select a numbered chapter for this subject."}</p></div>
                  <div className="student-grid">
                    {studentBaseMaterials.some(item => !String(item.chapter || "").trim()) && <button type="button" className="student-card student-subject-card" onClick={() => { setStudentChapter("__none__"); setStudentMaterialType(""); setStudentStep("materials"); }}><span className="student-emoji">📚</span><b>{studentMedium === "Hindi" ? "अध्याय निर्धारित नहीं" : "General / No Chapter"}</b><small>{studentMedium === "Hindi" ? "सामान्य सामग्री देखें" : "View general materials without a chapter"}</small></button>}
                    {availableStudentChapters.map(chapter => <button type="button" key={`${chapter.number}-${chapter.value}`} className="student-card student-subject-card" onClick={() => { setStudentChapter(chapter.value); setStudentMaterialType(""); setStudentStep("materials"); }}><span className="student-emoji">📘</span><b>{getChapterLabel(chapter, studentMedium)}</b><small>{studentMedium === "Hindi" ? "अध्याय-वार सामग्री" : "Chapter-wise materials"}</small></button>)}
                  </div>
                  {availableStudentChapters.length === 0 && <p className="empty">{studentMedium === "Hindi" ? "इस विषय की अध्याय सूची अभी उपलब्ध नहीं है।" : "The chapter list for this subject is not available yet."}</p>}
                </>
              )}

              {studentStep === "materials" && studentSubject && (
                <>
                  <div className="study-section-title"><span>✨ YOUR PERSONAL LEARNING SPACE</span><h3>📚 Explore Study Collections</h3><p>हर ज़रूरत के लिए शानदार Study Resources — अपनी पसंद चुनें और सीखना शुरू करें।</p></div>
                  <div className="material-type-browser">
                    <div className="material-type-search">
                      <Search size={19} />
                      <input
                        type="search"
                        value={studentMaterialTypeSearch}
                        onChange={e => {
                          setStudentMaterialTypeSearch(e.target.value);
                          setShowAllMaterialTypes(Boolean(e.target.value.trim()));
                        }}
                        placeholder="Search study material type... जैसे Notes, Formula Sheet, Mind Map"
                        aria-label="Search study material types"
                      />
                      {studentMaterialTypeSearch && (
                        <button type="button" className="material-type-search-clear" onClick={() => {
                          setStudentMaterialTypeSearch("");
                          setShowAllMaterialTypes(false);
                        }}>✕</button>
                      )}
                    </div>
                    {(() => {
                      const allTypes = getMaterialTypesFor(studentMaterialCourseKey === "JEE Main" || studentMaterialCourseKey === "JEE Advanced" ? studentMaterialCourseKey : studentMaterialCourseKey, studentSubject);
                      const searchText = studentMaterialTypeSearch.trim().toLowerCase();
                      const matchingTypes = allTypes.filter(type => type.toLowerCase().includes(searchText));
                      const displayedTypes = matchingTypes;
                      return (
                        <>
                          <div className="material-type-foldable-list">
                            {displayedTypes.map(type => {
                              const visual = getMaterialVisual(type);
                              return (
                                <button
                                  key={type}
                                  className={`material-type-card tone-${visual.tone}${studentMaterialType === type ? " selected" : ""}`}
                                  onClick={() => {
                                    setStudentMaterialType(type);
                                    // A material-type selection must show both Free and Premium items.
                                    setStudentAccessType("All");
                                    setStudentStep("pdfs");
                                  }}
                                >
                                  <span className="material-type-emoji" aria-hidden="true">{visual.emoji}</span>
                                  <b>{type}</b>
                                  <small className="material-type-caption">EXPLORE RESOURCE</small>
                                  <span className="material-type-chevron">›</span>
                                </button>
                              );
                            })}
                            {displayedTypes.length === 0 && <p className="empty material-type-empty">कोई मिलता-जुलता Study Material Type नहीं मिला। दूसरा शब्द खोजें।</p>}
                          </div>
                          {false && !searchText && matchingTypes.length > 6 && (
                            <button type="button" className="material-type-toggle" onClick={() => setShowAllMaterialTypes(value => !value)}>
                              {showAllMaterialTypes ? "Show Less ▲" : `Show All ${matchingTypes.length - 6} More ▼`}
                            </button>
                          )}
                          {searchText && matchingTypes.length > 0 && (
                            <p className="material-type-result-count">{matchingTypes.length} matching material types</p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </>
              )}

              {studentStep === "pdfs" && (
                <div className="student-study-library">
              <div className="study-section-title">
                <span>✨ YOUR PERSONAL LEARNING SPACE</span>
                <h3>📚 Explore Study Collections</h3>
                <p>अपनी पसंद के Study Materials खोजें, सीखें और अपनी तैयारी को बेहतर बनाएँ।</p>
              </div>
              <div className="class-grid student-access-tabs" style={{ marginBottom: 18 }}>
                <button
                  type="button"
                  className={studentAccessType === "All" ? "class-btn active" : "class-btn"}
                  onClick={() => setStudentAccessType("All")}
                >
                  ✨ All Materials
                </button>
                <button
                  type="button"
                  className={studentAccessType === "Free" ? "class-btn active" : "class-btn"}
                  onClick={() => setStudentAccessType("Free")}
                >
                  Free Materials
                </button>
                <button
                  type="button"
                  className={studentAccessType === "Premium" ? "class-btn active" : "class-btn"}
                  onClick={() => setStudentAccessType("Premium")}
                >
                  👑 Premium Materials
                </button>
              </div>

              <div className="section-heading">
                <div>
                  <span className="eyebrow">{t("yourLibrary")}</span>
                  <h2>{studentSection} {t("studyMaterials")}</h2>
                </div>
                <BookOpen size={27} />
              </div>

              <div className="search-box">
                <Search />
                <input
                  placeholder={t("search")}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                />
              </div>

              <div className="material-list">
                {visibleStudentMaterials.map(item => {
                  const isImage = (item.file_type || "").startsWith("image/") ||
                    /\.(png|jpe?g|webp)$/i.test(item.file_url || "");
                  const isPremiumImage = item.is_premium && isImage && item.preview_file_url;
                  const visual = getMaterialVisual(item.material_type || item.type || item.title || "Notes");

                  return (
                    <article id={`student-material-${item.id}`} className={`material-item student-material-card tone-${visual.tone}${isPremiumImage ? " premium-image-card" : ""}${item.is_premium ? " premium-featured-card" : ""}`} key={item.id}>
                      {isPremiumImage ? (
                        <div className="premium-image-preview">
                          {previewUrls[item.id]
                            ? <img src={previewUrls[item.id]} alt="Blurred Premium Preview" />
                            : <div className="preview-placeholder"><Lock size={34} /></div>}
                          <span className="preview-crown">👑 PREMIUM</span>
                          <span className="preview-unlock">🔒 UNLOCK PREMIUM</span>
                        </div>
                      ) : <div className="student-material-icon" aria-hidden="true">{visual.emoji}</div>}

                      <div className="material-info">
                        {item.is_premium && <span className="premium-exclusive-ribbon">👑 EXCLUSIVE PREMIUM MATERIAL</span>}
                        <b>{item.title}</b>
                        <small>{item.board || item.exam || ""} {" • "} {item.class_name || ""} {item.subject ? ` • ${item.subject}` : ""} {item.chapter ? ` • ${item.chapter}` : ""}</small>
                        <span className={item.is_premium ? "premium-label" : "free-label"}>
                          {item.is_premium ? t("premium") : t("free")}
                        </span>
                        {item.is_premium && (item.original_price != null || item.discount_price != null) && (
                          <div className="student-premium-pricing">
                            <div className="student-premium-offer">
                              <small>आज की कीमत</small>
                              <strong>₹{Number(item.discount_price ?? item.original_price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong>
                            </div>
                            {item.original_price != null && item.discount_price != null && Number(item.original_price) > Number(item.discount_price) && (
                              <>
                                <del>₹{Number(item.original_price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</del>
                                <b className="student-premium-discount">{Math.round((1 - Number(item.discount_price) / Number(item.original_price)) * 100)}% OFF</b>
                              </>
                            )}
                          </div>
                        )}
                        {item.is_premium && (item.discount_price != null || item.original_price != null) && (
                          <small className="student-coin-cost">🪙 Unlock cost: {Math.ceil(Number(item.discount_price ?? item.original_price))} Premium Coins</small>
                        )}
                      </div>

                      {(() => {
                        const hasOwnerAccess = premiumGrants.some(grant =>
                          grant.grant_all_premium === true || String(grant.material_id) === String(item.id)
                        );
                        const isUnlocked = purchasedMaterialIds.includes(item.id) || hasOwnerAccess;
                        return item.is_premium && profile?.role !== "owner" && !isUnlocked ? (
                          <div className="student-premium-unlock-actions">
                            <button
                              type="button"
                              className="locked-btn student-unlock-coins-btn"
                              disabled={coinPurchaseLoadingId === item.id || (item.discount_price == null && item.original_price == null)}
                              onClick={() => purchaseMaterialWithCoins(item)}
                            >
                              {coinPurchaseLoadingId === item.id ? "Unlocking…" : item.discount_price == null && item.original_price == null ? "PRICE NOT SET" : <>🪙 UNLOCK WITH COINS · {Math.ceil(Number(item.discount_price ?? item.original_price))}</>}
                            </button>
                            <button
                              type="button"
                              className="student-unlock-access-btn"
                              onClick={() => {
                                if (hasOwnerAccess) openMaterial(item);
                                else setMessage("इस सामग्री के लिए अभी Owner Access नहीं मिला है। Owner से Premium Access मिलने पर यह विकल्प काम करेगा। Payment Method का विकल्प भविष्य में जोड़ा जा सकेगा।");
                              }}
                            >
                              🔓 UNLOCK WITH ACCESS
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => item.is_live_html ? (item.live_view_enabled ? setLiveMaterial(item) : setMessage("यह Live Material अभी Owner ने बंद किया है।")) : openMaterial(item)}
                            >
                              {item.is_live_html ? "✨ LIVE NOTES खोलें" : item.is_premium && profile?.role === "owner"
                                ? "VIEW ORIGINAL"
                                : item.is_premium && isUnlocked
                                  ? "✅ OPEN UNLOCKED"
                                  : isImage ? "Image देखें" : t("viewPDF")}
                            </button>
                            {!item.is_live_html && item.download_enabled === true && (
                              <button
                                type="button"
                                className="icon-btn student-material-download-btn"
                                onClick={() => downloadMaterial(item)}
                              >
                                ⬇ DOWNLOAD
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </article>
                  );
                })}

                {visibleStudentMaterials.length === 0 && (
                  <p className="empty">
                    {t("noSectionMaterial")}
                  </p>
                )}
              </div>
                </div>
              )}
              {studentStep === "section" && (
              <>
              <div id="study-hub-ai" className="student-ai-launcher-root"><StudentAISupport profile={profile} language={language} /></div>
              <StudentMyPurchases
                profile={profile}
                language={language}
                materials={materials}
                onOpenMaterial={openMaterial}
              />
              <a
                href="https://wa.me/918004576643?text=Namaste%2C%20mujhe%20STUDY%20HUB%20support%20chahiye."
                target="_blank"
                rel="noreferrer"
                aria-label={language === "hi" ? "WhatsApp पर Owner Support से संपर्क करें" : "Contact Owner Support on WhatsApp"}
                style={{display:"flex",alignItems:"center",justifyContent:"center",gap:7,width:"100%",minHeight:30,boxSizing:"border-box",margin:"12px 0 5px",padding:"5px 9px",border:"1px solid #25d36688",borderRadius:8,background:"linear-gradient(90deg,#102d25,#123b32)",color:"#b9ffd3",fontSize:11,fontWeight:850,lineHeight:1.2,textDecoration:"none",boxShadow:"0 2px 9px #25d36618"}}
              >
                <span aria-hidden="true">🟢</span>
                <span>{language === "hi" ? "DIRECT CONTACT WITH OWNER · WhatsApp Support" : "DIRECT CONTACT WITH OWNER · WhatsApp Support"}</span>
                <span aria-hidden="true">↗</span>
              </a>
              <div className="student-coin-entry-wrap">
                <button type="button" className="student-coin-entry" onClick={() => setShowCoinCenter(true)}>
                  <span className="student-coin-entry-icon">🪙</span>
                  <span><b>PREMIUM COIN & REFER & EARN</b><small>{language === "hi" ? "5 Free Welcome Coins • दोस्तों को Invite करें • Premium Material Unlock करें" : "5 Free Welcome Coins • Invite Friends • Unlock Premium Material"}</small></span>
                  <strong>OPEN →</strong>
                </button>
              </div>
              <footer className="student-support-footer">
                <div className="student-footer-brand">
                  <span>✦ STUDY HUB ✦</span>
                  <small>{language === "hi" ? "आपकी पढ़ाई, आपकी सफलता" : "YOUR LEARNING • YOUR SUCCESS"}</small>
                </div>
                <div className="student-support-links">
                  <a href="mailto:stuhub.Support@gmail.com">✉ Email Support</a>
                  <a href="https://wa.me/918004576643" target="_blank" rel="noreferrer">◉ WhatsApp Support</a>
                  <a href="https://t.me/allroundstudyhub4july" target="_blank" rel="noreferrer">➤ Telegram Channel</a>
                  <a href="https://t.me/addlist/nOwaKdUH9Aw3NWRl" target="_blank" rel="noreferrer">✦ Study Community</a>
                </div>
                <div className="student-terms">
                  <b>Terms & Conditions</b> · <a href="/privacy-policy.html" target="_blank" rel="noreferrer">Privacy Policy / गोपनीयता नीति</a>
                  <p>STUDY HUB is for personal learning purposes only. Do not share your account or copy, redistribute, or resell any paid study materials without prior permission. All content remains the property of its respective owners. You are responsible for maintaining the security of your account and using the platform responsibly. All purchases of Premium Study Materials are final and non-refundable. No refunds will be issued after purchase. Premium access is subject to the terms displayed on the platform. For assistance, please contact our support team.</p>
                  <small>© {new Date().getFullYear()} STUDY HUB. All rights reserved.</small>
                </div>
              </footer>
              </>
              )}
            </section>
          )}

          {pdfEditorItem && profile?.role === "owner" && (
            <OwnerPdfEditor item={pdfEditorItem} supabase={supabase} onClose={() => setPdfEditorItem(null)} onSaved={async () => { await refreshMaterials(); setMessage("PDF उसी Material पर अपडेट हो गई।"); }} />
          )}

          {liveMaterial && (
          <div role="dialog" aria-modal="true" aria-label="Live Study Material" style={{position:"fixed",inset:0,zIndex:99999,background:"#070b16",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"12px 16px",background:"linear-gradient(110deg,#151d35,#39264d)",color:"#fff",borderBottom:"1px solid #c49a42"}}>
              <div><b>✦ STUDY HUB</b><div style={{fontSize:12,opacity:.8}}>{liveMaterial.title}</div></div>
              <button type="button" onClick={()=>setLiveMaterial(null)} style={{border:0,borderRadius:9,padding:"10px 14px",fontWeight:800,background:"#e8c779",color:"#211a28"}}>✕ Close</button>
            </div>
            <iframe title={liveMaterial.title || "Live Study Material"} sandbox="allow-scripts" srcDoc={liveMaterial.live_html_content || "<h2>Material unavailable</h2>"} style={{width:"100%",height:"100%",border:0,background:"#fff"}} />
          </div>
        )}
        
          {message && (
            <p className="status-message auth-status-message" role="status" aria-live="polite">{message}</p>
          )}
          </>)}
        </main>
      </div>
    );
  }

  return (
    <div className={dark ? "app dark" : "app light"}>
      <button type="button" className="studyhub-global-back" onClick={handleAppBack} aria-label="Go back" title="Back">‹ <span>Back</span></button>
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <img src="/brand-logo.svg?v=b23c4fd" alt="STUDY HUB" />
          </div>
          <div>
            <h2>STUDY <span>HUB</span></h2>
            <small>LEARN • GROW • SUCCEED</small>
          </div>
        </div>

        <div>
          <button
            className="icon-btn"
            onClick={() => setLanguage(language === "hi" ? "en" : "hi")}
          >
            {language === "hi" ? "English" : "हिन्दी"}
          </button>
          <button
            className="icon-btn"
            onClick={() => setDark(!dark)}
          >
            {dark ? "☀️" : "🌙"}
          </button>
        </div>
      </header>

      <main>
        {mode !== "reset" && <section className="hero">
          <div className="hero-content">
            <div className="welcome">
              {language === "hi" ? "✦ आपकी सीखने की मंजिल" : "✦ YOUR LEARNING DESTINATION"}
            </div>
            <h1 className="sh-rainbow-welcome" aria-label={t("welcomeTo")}>
              {language === "hi" ? (
                <>
                  <span className="sh-welcome-line sh-welcome-gradient">STUDY HUB</span>
                  <span className="sh-welcome-line sh-welcome-gold">में आपका स्वागत है</span>
                </>
              ) : (
                <>
                  <span className="sh-welcome-line sh-welcome-gold">Welcome to</span>
                  <span className="sh-welcome-line sh-welcome-gradient">STUDY HUB</span>
                </>
              )}
            </h1>
            <p>{t("yourStudySuccess")}</p>
          </div>
        </section>}

        <section className={`section-area auth-panel${mode === "reset" ? " reset-password-page" : ""}`}>
          {mode === "reset" && <div className="reset-page-heading"><span>🔐 SECURE ACCOUNT RECOVERY</span><p>Reset your STUDY HUB password</p></div>}
          <h2>
            {mode === "reset"
              ? "Create New Password / नया Password बनाएँ"
              : mode === "login"
                ? t("loginAccount")
                : t("createAccount")}
          </h2>
          {mode === "reset" && <p className="reset-page-description">अपना नया Password और Confirm Password भरें। Password सफलतापूर्वक बदलने के बाद Student Panel अपने-आप खुलेगा।</p>}

          {mode !== "reset" && <div className="filters">
            {["student", "admin", "owner"].map(r => (
              <button
                key={r}
                className={
                  portal === r ? "filter active" : "filter"
                }
                onClick={() => {
                  setPortal(r);
                  sessionStorage.setItem("studyhub-active-portal", r);
                  setMode("login");
                  setMessage("");
                }}
              >
                {t(r)}
              </button>
            ))}
          </div>}

          {portal === "owner" && mode === "login" && (
            <button type="button" className="primary-btn" disabled={passkeyBusy || loading} onClick={handleOwnerPasskeyLogin} style={{width:"100%",margin:"0 0 14px",background:"linear-gradient(100deg,#064e3b,#047857)",border:"1px solid #34d399",color:"#ecfdf5",display:"flex",justifyContent:"center",alignItems:"center",gap:10}}>
              <span aria-hidden="true" style={{fontSize:22}}>◎</span>
              {passkeyBusy ? "Verifying…" : "OWNER FINGERPRINT / PASSKEY LOGIN"}
            </button>
          )}
          <form
            className="category-card"
            onSubmit={handleAuth}
          >
            {mode === "register" && (
              <>
                <label>{t("fullName")}</label>
                <input
                  className="auth-input"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                />

                <label>{t("board")}</label>
                <select
                  className="auth-input"
                  value={board}
                  onChange={e => setBoard(e.target.value)}
                >
                  <option>UP Board</option>
                  <option>Bihar Board</option>
                  <option>CBSE</option>
                </select>

                <label>Mobile Number / मोबाइल नंबर</label>
                <input
                  className="auth-input"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="10 digit mobile number"
                  required
                  value={mobile}
                  onChange={e => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />

                <label>Class / कक्षा</label>
                <select
                  className="auth-input"
                  required
                  value={className}
                  onChange={e => setClassName(e.target.value)}
                >
                  {classes.map(option => <option key={option}>{option}</option>)}
                </select>

                <label>Course / कोर्स</label>
                <select
                  className="auth-input"
                  required
                  value={course}
                  onChange={e => setCourse(e.target.value)}
                >
                  <option>Class 6–8 Foundation</option>
                  <option>Class 9–10 Foundation</option>
                  <option>Class 11–12 Science</option>
                  <option>Class 11–12 Commerce</option>
                  <option>Class 11–12 Humanities</option>
                  <option>JEE Preparation</option>
                  <option>NEET Preparation</option>
                  <option>NDA Preparation</option>
                  <option>CUET Preparation</option>
                  <option>UPSC</option>
                </select>
              </>
            )}

            {mode !== "reset" && (
              <>
                <label>{t("email")}</label>
                <input
                  className="auth-input"
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </>
            )}

            {(portal !== "student" || mode === "login" || mode === "register" || mode === "reset") && mode !== "forgot" && (
              <>
                <label>{mode === "reset" ? "New Password / नया Password" : mode === "register" ? "Create Password / नया Password" : t("password")}</label>
                <div className="password-field"><input className="auth-input" type={showPassword ? "text" : "password"} required minLength={6} value={password} onChange={e => setPassword(e.target.value)} /><button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div>
                {(portal === "student" && (mode === "register" || mode === "reset")) && (
                  <>
                    <label>Confirm Password / Password दोबारा लिखें</label>
                    <div className="password-field">
                      <input className="auth-input" type={showConfirmPassword ? "text" : "password"} required minLength={6} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
                      <button className="password-toggle" type="button" onClick={() => setShowConfirmPassword(v => !v)} aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}>{showConfirmPassword ? "Hide" : "Show"}</button>
                    </div>
                  </>
                )}
              </>
            )}

            {(mode === "login" || (portal === "student" && (mode === "register" || mode === "forgot"))) && (
              <div className="turnstile-registration-check">
                <label>Website Security Verification / सुरक्षा जाँच</label>
                <TurnstileCaptcha
                  key={portal + "-" + mode + "-" + turnstileResetKey}
                  siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
                  action={mode === "register" ? "signup" : mode === "forgot" ? "password-reset" : "login"}
                  onVerify={setTurnstileToken}
                />
                <small>{mode === "register"
                  ? "नया account बनाने से पहले verification जरूरी है।"
                  : mode === "forgot"
                    ? "Password reset link भेजने से पहले verification जरूरी है।"
                    : "Login और वेबसाइट की सुरक्षा के लिए verification जरूरी है।"}</small>
              </div>
            )}

            <button className="primary-btn" disabled={loading}>
              {loading ? t("pleaseWait") : portal !== "student" ? t("loginNow") : mode === "login" ? "Student Login" : mode === "register" ? "Create Student Account" : mode === "forgot" ? "Send Reset Link" : "Update Password"}
            </button>
            <button type="button" className="form-reset-mini" disabled={loading} onClick={() => { setEmail(""); setPassword(""); setConfirmPassword(""); setName(""); setMobile(""); setBoard("UP Board"); setClassName("Class 12"); setCourse("Class 11–12 Science"); setMessage(""); const form=document.querySelector(".auth-card form"); if(form) form.reset(); }}>↻ Reset</button>
          </form>
          <p style={{textAlign:"center",fontSize:12,margin:"12px 0",color:"var(--muted,#cbd5e1)"}}><a href="/privacy-policy.html" target="_blank" rel="noreferrer" style={{color:"inherit",textDecoration:"underline"}}>Privacy Policy / गोपनीयता नीति</a></p>

          {portal === "student" && mode === "login" && (
            <button className="open-btn" type="button" onClick={() => { setMode("forgot"); setTurnstileToken(""); setTurnstileResetKey(value => value + 1); setMessage(""); }}>
              Forgot Password?
            </button>
          )}

          {portal === "student" && (mode === "login" || mode === "register") && (
            <button className="open-btn" type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setPassword(""); setConfirmPassword(""); setMessage(""); }}>
              {mode === "login" ? t("newStudent") : t("alreadyRegistered")}
            </button>
          )}

          {portal === "student" && mode === "forgot" && (
            <button className="open-btn" type="button" onClick={() => { setMode("login"); setMessage(""); }}>
              Back to Login
            </button>
          )}

          {message && (
            <p className="status-message">{message}</p>
          )}
        </section>
      </main>
    </div>
  );
}
