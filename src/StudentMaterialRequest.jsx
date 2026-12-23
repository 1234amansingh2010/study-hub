import React, { useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { UPLOAD_COURSES, CLASSES, getSubjectsForCourse, getMaterialTypesFor } from "./courseCatalog";

export default function StudentMaterialRequest({ profile, onBack, language = "hi" }) {
  const [board,setBoard]=useState(profile?.board || "UP Board");
  const [className,setClassName]=useState(profile?.class_name || "Class 12");
  const [course,setCourse]=useState("School");
  const [subject,setSubject]=useState("");
  const [chapter,setChapter]=useState("");
  const [materialType,setMaterialType]=useState("Complete Chapter Notes");
  const [details,setDetails]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const school = course === "School";
  const subjects = useMemo(()=>school ? [] : getSubjectsForCourse(course,className),[course,className,school]);
  const types = getMaterialTypesFor(course === "School" ? "School" : course,subject);
  async function submit(e){
    e.preventDefault(); setNotice("");
    if(!subject.trim() || !chapter.trim()){setNotice("कृपया Subject और Chapter भरें।");return;}
    setBusy(true);
    try{
      const {error}=await supabase.from("student_material_requests").insert({
        student_id:profile.id, board:school?board:null, class_name:className,
        course:school?board:course, subject, chapter, material_type:materialType,
        details:details.trim() || null, status:"pending"
      });
      if(error) throw error;
      setNotice("✅ आपकी Request Owner और Admin को भेज दी गई है।");
      setSubject("");setChapter("");setDetails("");
    }catch(err){setNotice("Request भेजी नहीं जा सकी: "+(err?.message || "कृपया दोबारा कोशिश करें।"));}
    finally{setBusy(false);}
  }
  return <main className="sh-request-page">
    <header className="sh-request-header"><button type="button" onClick={onBack}>← Back to Student Panel</button><span>✦ STUDY HUB STUDENT REQUEST</span><h1>Request a <b>Material</b></h1><p>जिस Chapter का Study Material चाहिए, उसकी जानकारी भेजें।</p></header>
    <form className="sh-request-form" onSubmit={submit}>
      <label>Board<select value={board} onChange={e=>setBoard(e.target.value)}><option>UP Board</option><option>Bihar Board</option><option>CBSE</option></select></label>
      <label>Class<select value={className} onChange={e=>setClassName(e.target.value)}>{CLASSES.filter(x=>x!=="12th Pass Out").map(x=><option key={x}>{x}</option>)}<option>12th Pass Out</option></select></label>
      <label>Course<select value={course} onChange={e=>{setCourse(e.target.value);setSubject("");}}><option value="School">School / Board</option>{UPLOAD_COURSES.filter(x=>x!=="School").map(x=><option key={x} value={x}>{x}</option>)}</select></label>
      <label>Subject<input required value={subject} onChange={e=>setSubject(e.target.value)} list="sh-request-subjects" placeholder="अपना Subject लिखें"/><datalist id="sh-request-subjects">{(school?["Hindi","English","Mathematics","Physics","Chemistry","Biology","Science","Social Science"]:subjects).map(x=><option key={x} value={x}/>)}</datalist></label>
      <label>Chapter / Lesson<input required value={chapter} onChange={e=>setChapter(e.target.value)} placeholder="Chapter number और नाम"/></label>
      <label>Required Material Type<select value={materialType} onChange={e=>setMaterialType(e.target.value)}>{types.map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="sh-request-full">Extra Details (Optional)<textarea value={details} onChange={e=>setDetails(e.target.value)} rows={4} placeholder="किस तरह का material चाहिए, यहाँ लिखें…"/></label>
      {notice && <p className="sh-request-notice">{notice}</p>}
      <button className="sh-request-submit" disabled={busy}>{busy?"Sending…":"🚀 Send Material Request"}</button>
    </form>
  </main>;
}
