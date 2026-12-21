import React, { useEffect, useMemo, useState } from "react";

const defaults = [
  { id: "revise", text: "आज का पढ़ा हुआ दोहराएँ", done: false },
  { id: "practice", text: "कम-से-कम 5 प्रश्न हल करें", done: false },
  { id: "learn", text: "एक नया टॉपिक समझें", done: false }
];

function todayKey() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

export default function StudentDashboardBoost({ profile, language = "hi", onBrowse }) {
  const hi = language === "hi";
  const storageKey = `studyhub-daily-plan-${profile?.id || "student"}`;
  const [tasks, setTasks] = useState(defaults);
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (saved?.date === todayKey() && Array.isArray(saved.tasks)) setTasks(saved.tasks);
      else setTasks(defaults);
    } catch {
      setTasks(defaults);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ date: todayKey(), tasks }));
    } catch (error) {
      console.warn("Daily plan could not be saved:", error);
    }
  }, [storageKey, tasks]);

  const completed = tasks.filter(task => task.done).length;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hi) return hour < 12 ? "शुभ प्रभात" : hour < 17 ? "शुभ दोपहर" : "शुभ संध्या";
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  }, [hi]);

  function addTask(event) {
    event.preventDefault();
    const value = newTask.trim();
    if (!value || tasks.length >= 8) return;
    setTasks(current => [...current, { id: `task-${Date.now()}`, text: value.slice(0, 90), done: false }]);
    setNewTask("");
  }

  return (
    <section className="sh-student-boost" aria-label={hi ? "आपका पढ़ाई डैशबोर्ड" : "Your study dashboard"}>
      <style>{`
        .sh-student-boost{margin:18px 0 22px;color:#f8fafc}
        .sh-boost-top{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(180px,.8fr);gap:12px}
        .sh-boost-card{border:1px solid rgba(226,190,103,.35);border-radius:18px;padding:16px;background:linear-gradient(135deg,#101b35,#20213b 58%,#30213b);box-shadow:0 10px 28px #02061735}
        .sh-boost-kicker{font-size:10px;letter-spacing:1.4px;font-weight:900;color:#f6d58a}
        .sh-boost-title{font-size:clamp(19px,4vw,26px);font-weight:950;line-height:1.2;margin:7px 0}
        .sh-boost-sub{font-size:13px;line-height:1.55;color:#dbe4f4;margin:0}
        .sh-boost-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
        .sh-boost-actions button{border:1px solid #d9b866;border-radius:11px;padding:9px 12px;background:#f3d58d;color:#20182b;font-weight:900;cursor:pointer}
        .sh-boost-actions button.secondary{background:#ffffff12;color:#fff;border-color:#ffffff45}
        .sh-boost-progress{display:flex;align-items:center;gap:14px;height:100%}
        .sh-boost-ring{width:76px;height:76px;flex:0 0 76px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#f3c969 var(--progress),#ffffff20 0);position:relative}
        .sh-boost-ring:before{content:"";position:absolute;inset:7px;border-radius:50%;background:#18213a}
        .sh-boost-ring strong{position:relative;font-size:17px}
        .sh-boost-progress h3{font-size:16px;margin:0 0 5px}
        .sh-boost-progress p{font-size:12px;color:#cbd5e1;margin:0;line-height:1.5}
        .sh-boost-plan{margin-top:12px}
        .sh-boost-plan-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
        .sh-boost-plan-head h3{font-size:16px;margin:0}
        .sh-boost-plan-head span{font-size:11px;color:#f6d58a;font-weight:800}
        .sh-boost-task-list{display:grid;gap:8px;margin:12px 0}
        .sh-boost-task{display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:12px;background:#ffffff0b;border:1px solid #ffffff16}
        .sh-boost-task input{width:18px;height:18px;accent-color:#e9bd5f;flex:0 0 auto}
        .sh-boost-task label{font-size:13px;line-height:1.4;flex:1;overflow-wrap:anywhere;cursor:pointer}
        .sh-boost-task.done label{text-decoration:line-through;color:#9ca3af}
        .sh-boost-remove{border:0;background:transparent;color:#cbd5e1;font-size:17px;padding:3px 6px;cursor:pointer}
        .sh-boost-add{display:flex;gap:8px}
        .sh-boost-add input{min-width:0;flex:1;border:1px solid #64748b;border-radius:10px;padding:10px;background:#0f172a;color:#fff}
        .sh-boost-add button{border:1px solid #d9b866;border-radius:10px;padding:0 13px;background:#e7c779;color:#211a28;font-weight:900}
        .sh-boost-limit{font-size:11px;color:#aab8ce;margin:7px 0 0}
        @media(max-width:560px){.sh-boost-top{grid-template-columns:1fr}.sh-boost-card{padding:14px}.sh-boost-progress{min-height:76px}}
        @media(prefers-reduced-motion:reduce){.sh-student-boost *{scroll-behavior:auto!important;transition:none!important}}
      `}</style>
      <div className="sh-boost-top">
        <div className="sh-boost-card">
          <div className="sh-boost-kicker">✦ YOUR NEXT STEP STARTS TODAY</div>
          <div className="sh-boost-title">{greeting}! {hi ? "आज कुछ नया सीखें।" : "Make today count."}</div>
          <p className="sh-boost-sub">{hi ? "छोटे-छोटे नियमित प्रयास आपको अपने लक्ष्य के करीब ले जाते हैं। अपनी आज की पढ़ाई का प्लान पूरा करें।" : "Small, consistent study sessions move you closer to your goals. Complete your plan for today."}</p>
          <div className="sh-boost-actions">
            <button type="button" onClick={onBrowse}>{hi ? "📚 पढ़ाई शुरू करें" : "📚 Explore materials"}</button>
            <button type="button" className="secondary" onClick={() => { document.getElementById("study-hub-ai")?.scrollIntoView({ behavior: "smooth", block: "start" }); window.setTimeout(() => window.dispatchEvent(new Event("studyhub:expand-ai")), 250); }}>{hi ? "🤖 AI साथी से पूछें" : "🤖 Ask AI साथी"}</button>
          </div>
        </div>
        <div className="sh-boost-card sh-boost-progress">
          <div className="sh-boost-ring" style={{ "--progress": `${progress}%` }}><strong>{progress}%</strong></div>
          <div><h3>{hi ? "आज की प्रगति" : "Today's progress"}</h3><p>{completed} / {tasks.length} {hi ? "काम पूरे" : "tasks completed"}<br />{progress === 100 ? (hi ? "शानदार! आज का लक्ष्य पूरा। 🎉" : "Amazing! Daily goal completed. 🎉") : (hi ? "एक-एक कदम आगे बढ़ते रहें।" : "Keep moving one step at a time.")}</p></div>
        </div>
      </div>
      <div className="sh-boost-card sh-boost-plan" id="sh-daily-plan">
        <div className="sh-boost-plan-head"><h3>🗓️ {hi ? "मेरा आज का Study Plan" : "My study plan for today"}</h3><span>{hi ? "आज के लक्ष्य" : "DAILY GOALS"}</span></div>
        <div className="sh-boost-task-list">
          {tasks.map(task => <div className={`sh-boost-task${task.done ? " done" : ""}`} key={task.id}>
            <input id={task.id} type="checkbox" checked={task.done} onChange={event => setTasks(current => current.map(item => item.id === task.id ? { ...item, done: event.target.checked } : item))} />
            <label htmlFor={task.id}>{task.text}</label>
            <button type="button" className="sh-boost-remove" aria-label={hi ? "लक्ष्य हटाएँ" : "Remove goal"} onClick={() => setTasks(current => current.filter(item => item.id !== task.id))}>×</button>
          </div>)}
          {!tasks.length && <p className="sh-boost-sub">{hi ? "आज के लिए अपना पहला लक्ष्य जोड़ें।" : "Add your first goal for today."}</p>}
        </div>
        <form className="sh-boost-add" onSubmit={addTask}>
          <input value={newTask} onChange={event => setNewTask(event.target.value)} maxLength={90} placeholder={hi ? "अपना नया पढ़ाई लक्ष्य लिखें…" : "Add a study goal…"} aria-label={hi ? "नया पढ़ाई लक्ष्य" : "New study goal"} />
          <button type="submit" disabled={!newTask.trim() || tasks.length >= 8}>{hi ? "＋ जोड़ें" : "＋ Add"}</button>
        </form>
        <p className="sh-boost-limit">{hi ? "आप अधिकतम 8 लक्ष्य जोड़ सकते हैं। प्लान इसी डिवाइस पर सेव होता है और हर नए दिन प्रगति फिर शुरू होती है।" : "Add up to 8 goals. Your plan is saved on this device and daily progress resets each new day."}</p>
      </div>
    </section>
  );
}
