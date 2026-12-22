import React, { useEffect, useMemo, useState } from "react";
import { BOARDS, CLASSES, UPLOAD_COURSES, MEDIUMS, getSubjectsForCourse, getMaterialTypesFor } from "./courseCatalog";
import { supabase } from "./lib/supabase";

const themes = [
 {name:"Royal Gold",accent:"#c49a42",ink:"#17213a",soft:"#f8f2e5"},
 {name:"Emerald",accent:"#1c9b78",ink:"#123c35",soft:"#e8f7f1"},
 {name:"Violet",accent:"#8b6bd6",ink:"#30204c",soft:"#f2edff"},
 {name:"Ocean",accent:"#2388bf",ink:"#15344d",soft:"#eaf7ff"},
 {name:"Coral",accent:"#e9785b",ink:"#49252a",soft:"#fff0e9"},
 {name:"Platinum",accent:"#8995a7",ink:"#28313d",soft:"#f1f3f6"}
];
const starter = [
 ["अध्याय का परिचय | Chapter Introduction","इस अध्याय का परिचय, सीखने के उद्देश्य और मुख्य विचार यहाँ लिखें।"],
 ["मुख्य अवधारणाएँ | Key Concepts","हर अवधारणा को सरल भाषा में परिभाषा और उदाहरण के साथ समझाएँ।"],
 ["Step-by-Step Explanation","Step 1:\nStep 2:\nStep 3:\nनिष्कर्ष:"],
 ["Solved Examples | हल सहित उदाहरण","प्रश्न:\nदिया गया:\nसूत्र / विधि:\nहल:\nअंतिम उत्तर:"],
 ["Important Points | महत्वपूर्ण बिंदु","• मुख्य बिंदु 1\n• मुख्य बिंदु 2\n• मुख्य बिंदु 3"],
 ["Practice Questions | अभ्यास प्रश्न","1. प्रश्न लिखें।\n2. प्रश्न लिखें।\n3. प्रश्न लिखें।"],
 ["Quick Revision | त्वरित पुनरावृत्ति","परीक्षा से पहले दोहराने योग्य मुख्य बातें।"]
].map((x,i)=>({id:i+1,heading:x[0],body:x[1]}));
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cleanBrandText = v => String(v ?? "").replace(/OFFICIAL\s*[•·|]?\s*AMAN(?:\s*[•·|]\s*STUDY\s*HUB)?/gi,"").replace(/\s{2,}/g," ").trim();

export default function ClaudeMaterialStudio({onBack,onOpenUpload,onPublishLive,initialLiveMaterial,getChapterEntries,getChapterLabel,getSubjectsForBoard}) {
 const [category,setCategory]=useState("School"),[board,setBoard]=useState(BOARDS[0]),[course,setCourse]=useState("JEE Main");
 const [className,setClassName]=useState("Class 10"),[medium,setMedium]=useState("Hindi"),[subject,setSubject]=useState("");
 const [chapter,setChapter]=useState(""),[materialType,setMaterialType]=useState(""),[title,setTitle]=useState("");
 const [sections,setSections]=useState(starter),[tab,setTab]=useState("select"),[themeIndex,setThemeIndex]=useState(0);
 const [saved,setSaved]=useState(()=>read("studyhub-studio-themes",[])),[themeName,setThemeName]=useState("");
 const [code,setCode]=useState("");\n const [cssCode,setCssCode]=useState("");\n const [codeMode,setCodeMode]=useState("visual");
 const [notice,setNotice]=useState("");
 const [drafts,setDrafts]=useState(()=>read("studyhub-studio-drafts",[]));
 const [draftName,setDraftName]=useState("");
 const [pdfBusy,setPdfBusy]=useState(false);
 const [aiCommand,setAiCommand]=useState("");
 const [aiBusy,setAiBusy]=useState(false);
 const theme=themes[themeIndex%themes.length];
 useEffect(()=>{if(!initialLiveMaterial)return;const item=initialLiveMaterial;setCategory(item.board?"School":(item.exam==="JEE Main"||item.exam==="JEE Advanced"?"JEE":item.exam||"School"));setBoard(item.board||BOARDS[0]);setCourse(item.exam||"JEE Main");setClassName(item.class_name||"Class 10");setMedium(item.medium||"Hindi");setSubject(item.subject||"");setChapter(item.chapter||"");setMaterialType(item.material_type||"Notes");setTitle(item.title||"");setCode(item.live_html_content||"");setCssCode("");setCodeMode("html");setTab("code");setNotice("Saved Live Material खुल गया। बदलाव करके Update Publish करें।");},[initialLiveMaterial?.id]);
 const effective=category==="School"?"School":course;
 const subjects=useMemo(()=>category==="School"?(getSubjectsForBoard?.(board,className)||getSubjectsForCourse("School",className)):getSubjectsForCourse(effective,className),[category,board,className,effective,getSubjectsForBoard]);
 const chapters=useMemo(()=>getChapterEntries?.({board:category==="School"?board:null,course:category==="JEE"?"JEE":effective,className,subject})||[],[category,board,effective,className,subject,getChapterEntries]);
 const types=getMaterialTypesFor(effective,subject);
 useEffect(()=>{localStorage.setItem("studyhub-studio-themes",JSON.stringify(saved));},[saved]);
 useEffect(()=>{try{localStorage.setItem("studyhub-studio-drafts",JSON.stringify(drafts));}catch{}},[drafts]);
 useEffect(()=>{try{localStorage.setItem("studyhub-studio-draft",JSON.stringify({category,board,course,className,medium,subject,chapter,materialType,title,sections,themeIndex,code}));}catch{}},[category,board,course,className,medium,subject,chapter,materialType,title,sections,themeIndex,code]);
 const changeCategory=v=>{setCategory(v);setBoard(BOARDS[0]);setCourse(v==="JEE"?"JEE Main":v);setClassName(v==="School"?"Class 10":v==="JEE"||v==="NEET"?"Class 12":v==="CUET"?"Class 12":"12th Pass Out");setSubject("");setChapter("");setMaterialType("");};
 const reset=()=>{if(!window.confirm("नया Study Material शुरू करें? अभी का draft साफ होगा, Saved Designs सुरक्षित रहेंगे।"))return;setCategory("School");setBoard(BOARDS[0]);setCourse("JEE Main");setClassName("Class 10");setMedium("Hindi");setSubject("");setChapter("");setMaterialType("");setTitle("");setSections(starter.map((s,i)=>({...s,id:Date.now()+i})));setCode("");setCssCode("");setCodeMode("visual");setTab("select");setNotice("नया खाली Material तैयार है। Saved Designs सुरक्षित हैं।");};
 const update=(id,key,value)=>setSections(prev=>prev.map(s=>s.id===id?{...s,[key]:value}:s));
 const saveTheme=()=>{const name=themeName.trim()||theme.name;setSaved(prev=>[...prev.filter(x=>x.name!==name),{name,index:themeIndex}]);setThemeName("");setNotice(name+" Design सेव हो गया।");};
 const selection={category,board,course:effective,className,subject,chapter,medium,materialType,title:title||chapter||materialType};
 const documentHtml=()=>`<!doctype html><html lang="${medium==="Hindi"?"hi":"en"}"><meta charset="utf-8"><title>${esc(title||chapter)}</title><style>@page{size:A4;margin:17mm}*{box-sizing:border-box}body{font-family:Arial,"Noto Sans Devanagari",sans-serif;color:#20283a;line-height:1.75}.cover{min-height:250mm;border:3px solid ${theme.accent};padding:22mm;display:flex;flex-direction:column;justify-content:space-between}.brand{font-size:22px;letter-spacing:4px;color:${theme.ink};font-weight:900}h1,h2{color:${theme.ink}}.meta{display:grid;grid-template-columns:1fr 1fr;gap:10px}.meta div{background:${theme.soft};padding:12px;border-left:4px solid ${theme.accent}}.topic{margin:24px 0;break-inside:avoid}.topic h2{border-bottom:2px solid ${theme.accent};padding-bottom:8px}.topic p{white-space:pre-wrap}.footer{border-top:1px solid #ddd;padding-top:10px;color:#777;font-size:11px}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style><body><div class="cover"><div><div class="brand">STUDY HUB</div><p>${esc(materialType)}</p><h1>${esc(title||chapter||"Study Material")}</h1><p>${esc(subject)} • ${esc(chapter)}</p></div><div class="meta"><div>BOARD / COURSE<br><b>${esc(category==="School"?board:effective)}</b></div><div>CLASS<br><b>${esc(className)}</b></div><div>SUBJECT<br><b>${esc(subject)}</b></div><div>MEDIUM<br><b>${esc(medium)}</b></div></div><div class="footer">LEARN • GROW • SUCCEED</div></div>${sections.map((s,i)=>'<section class="topic"><small>STUDY HUB • TOPIC '+(i+1)+'</small><h2>'+esc(s.heading)+'</h2><p>'+esc(s.body)+'</p></section>').join("")}<div class="footer">STUDY HUB</div><script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script></body></html>`;
 const captureCodePreview=()=>{
  const frame=document.getElementById("studio-code-preview");
  const source=frame?.contentDocument;
  if(!source?.body) throw new Error("Code Preview अभी तैयार नहीं है। Code Mode खोलकर फिर प्रयास करें।");
  const canvas=document.createElement("canvas");
  const width=794,padding=28,lineHeight=25;
  const text=(source.body.innerText||source.body.textContent||"").replace(/\\r/g,"").trim();
  const lines=[];
  const measure=document.createElement("canvas").getContext("2d");
  measure.font="16px Arial";
  for(const paragraph of text.split("\\n")){
   if(!paragraph.trim()){lines.push("");continue;}
   let line="";
   for(const word of paragraph.split(/\\s+/)){
    const candidate=line?line+" "+word:word;
    if(measure.measureText(candidate).width>width-padding*2&&line){lines.push(line);line=word;}
    else line=candidate;
   }
   if(line)lines.push(line);
  }
  const height=Math.max(260,padding*2+lines.length*lineHeight);
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#17213a";ctx.font="16px Arial";
  let y=padding+16;
  for(const line of lines){ctx.fillText(line,padding,y);y+=lineHeight;}
  return canvas;
 };
 const createPdfFile=()=>{
  if(!subject||!chapter||!materialType)throw new Error("पहले Subject, Chapter और Material Type चुनें।");
  const pageW=794,pageH=1123,margin=58,lineGap=27,contentW=pageW-margin*2,pages=[];
  let canvas,ctx,y=0;
  const beginPage=()=>{
   if(canvas&&y>0)pages.push(canvas.toDataURL("image/jpeg",0.94));
   canvas=document.createElement("canvas");canvas.width=pageW;canvas.height=pageH;
   ctx=canvas.getContext("2d");const paper=ctx.createLinearGradient(0,0,pageW,pageH);paper.addColorStop(0,"#fffdf5");paper.addColorStop(.52,"#f5f8ff");paper.addColorStop(1,"#fff5fb");ctx.fillStyle=paper;ctx.fillRect(0,0,pageW,pageH);
   ctx.fillStyle="#101d3a";ctx.fillRect(26,26,pageW-52,12);
   ctx.strokeStyle=theme.accent;ctx.lineWidth=7;ctx.strokeRect(22,22,pageW-44,pageH-44);
   ctx.fillStyle="#a77b20";ctx.font="italic bold 16px Georgia, serif";ctx.fillText("OFFICIAL  •  AMAN",margin,pageH-38);
   ctx.strokeStyle=theme.accent;ctx.globalAlpha=.65;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin,pageH-58);ctx.lineTo(pageW-margin,pageH-58);ctx.stroke();ctx.globalAlpha=1;
   y=margin;
  };
  const ensure=h=>{if(y+h>pageH-margin-58)beginPage();};
  const writeWrapped=(value,font,color,indent=0)=>{
   ctx.font=font;ctx.fillStyle=color;
   const max=contentW-indent,words=String(value||"").split(/\s+/);let line="";
   for(const word of words){
    const test=line?line+" "+word:word;
    if(ctx.measureText(test).width>max&&line){ensure(lineGap);ctx.fillText(line,margin+indent,y);y+=lineGap;line=word;}
    else line=test;
   }
   if(line){ensure(lineGap);ctx.fillText(line,margin+indent,y);y+=lineGap;}
  };
  beginPage();
  ctx.fillStyle=theme.ink;ctx.font="bold 30px Arial";ctx.fillText("STUDY HUB",margin,y);y+=48;
  const coverGrad=ctx.createLinearGradient(margin,y,margin+contentW,y+112);coverGrad.addColorStop(0,"#10234a");coverGrad.addColorStop(.52,theme.accent);coverGrad.addColorStop(1,"#6d28a8");
  ctx.fillStyle=coverGrad;ctx.fillRect(margin,y-20,contentW,92);
  ctx.fillStyle="#fff4c2";ctx.font="bold 27px Arial";ctx.textAlign="center";ctx.fillText("✦ "+(materialType||"PREMIUM STUDY MATERIAL")+" ✦",pageW/2,y+13,{maxWidth:contentW-24});ctx.textAlign="left";
  y+=91;
  writeWrapped(title||chapter||"Study Material","bold 29px Arial",theme.ink);y+=8;
  writeWrapped((category==="School"?board:effective)+"  •  "+className+"  •  "+medium,"bold 16px Arial","#6b7280");y+=12;
  writeWrapped("Subject: "+subject+"  |  Chapter: "+chapter,"bold 16px Arial","#374151");y+=20;
  const sectionColors=[["#fff0f4","#d94675"],["#eef6ff","#3984d6"],["#effcf5","#269b70"],["#fff7e8","#d18a20"],["#f4efff","#8761ca"],["#eafaff","#1596ad"]];
  sections.forEach((section,index)=>{
   const [pale,bright]=sectionColors[index%sectionColors.length];
   const heading=cleanBrandText(section.heading),body=cleanBrandText(section.body);
   ensure(118);ctx.fillStyle="rgba(18,30,58,.08)";ctx.fillRect(margin+4,y-19,contentW,7);
   ctx.fillStyle=pale;ctx.fillRect(margin,y-26,contentW,58);
   ctx.fillStyle=bright;ctx.fillRect(margin,y-26,contentW,8);
   ctx.fillStyle=bright;ctx.fillRect(margin,y-18,10,50);
   ctx.beginPath();ctx.arc(margin+31,y+5,16,0,Math.PI*2);ctx.fillStyle=bright;ctx.fill();
   ctx.fillStyle="#fff";ctx.font="bold 13px Arial";ctx.textAlign="center";ctx.fillText(String(index+1).padStart(2,"0"),margin+31,y+10);ctx.textAlign="left";
   writeWrapped(heading,"bold 22px Arial",theme.ink,58);y+=16;
   writeWrapped(body,"bold 17px Arial","#20283a",14);y+=27;
   ensure(10);ctx.strokeStyle=bright;ctx.globalAlpha=.38;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(margin+10,y-8);ctx.lineTo(pageW-margin-10,y-8);ctx.stroke();ctx.globalAlpha=1;
  });
  if(y>0)pages.push(canvas.toDataURL("image/jpeg",0.94));
  const encoder=new TextEncoder(),chunks=[],offsets=[0];let total=0;
  const add=part=>{const bytes=typeof part==="string"?encoder.encode(part):part;chunks.push(bytes);total+=bytes.length;};
  add("%PDF-1.4\n%STUDYHUB\n");
  const obj=(id,parts)=>{offsets[id]=total;add(id+" 0 obj\n");parts.forEach(add);add("\nendobj\n");};
  const pageIds=pages.map((_,i)=>3+i*3);
  obj(1,["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2,["<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] /Count "+pages.length+" >>"]);
  pages.forEach((data,i)=>{
   const pageId=pageIds[i],imgId=pageId+1,contentId=pageId+2;
   const raw=atob(data.split(",")[1]),jpg=new Uint8Array(raw.length);
   for(let k=0;k<raw.length;k++)jpg[k]=raw.charCodeAt(k);
   obj(pageId,["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im"+i+" "+imgId+" 0 R >> >> /Contents "+contentId+" 0 R >>"]);
   obj(imgId,["<< /Type /XObject /Subtype /Image /Width "+pageW+" /Height "+pageH+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpg.length+" >>\nstream\n",jpg,"\nendstream"]);
   const stream="q\n595 0 0 842 0 0 cm\n/Im"+i+" Do\nQ";
   obj(contentId,["<< /Length "+encoder.encode(stream).length+" >>\nstream\n",stream,"\nendstream"]);
  });
  const xref=total;
  add("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
  for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
  add("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF");
  const blob=new Blob(chunks,{type:"application/pdf"});
  return new File([blob],(title||chapter||"study-material").replace(/[^a-z0-9-_]/gi,"_")+".pdf",{type:"application/pdf"});
 };
 const download=()=>{try{setPdfBusy(true);const file=createPdfFile();const url=URL.createObjectURL(file);const link=document.createElement("a");link.href=url;link.download=file.name;link.style.display="none";document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000);setNotice("PDF तैयार है। मोबाइल के Downloads फ़ोल्डर में देखें।");}catch(error){setNotice(error?.message||"PDF तैयार नहीं हो सकी।");}finally{setPdfBusy(false);}};
 const generateWithAI=async()=>{
  try{
   if(!subject||!chapter||!materialType)throw new Error("पहले Board/Course, Class, Medium, Subject, Chapter और Material Type चुनें।");
   if(aiCommand.trim().length<12)throw new Error("AI को कम से कम एक स्पष्ट command दें।");
   setAiBusy(true);setNotice("Claude AI आपके लिए Study Material तैयार कर रहा है…");
   const {data:{session}}=await supabase.auth.getSession();
   if(!session?.access_token)throw new Error("Owner/Admin account से login करें।");
   const {data:result,error:invokeError}=await supabase.functions.invoke("claude-ai",{
    body:{mode:"material",command:aiCommand,selection}
   });
   if(invokeError){
    const detail=await invokeError.context?.json?.().catch(()=>null);
    throw new Error(detail?.error||invokeError.message||"AI generation असफल रही।");
   }
   if(result?.error)throw new Error(result.error);
   if(!Array.isArray(result.sections)||!result.sections.length)throw new Error("AI ने खाली material लौटाया। दोबारा प्रयास करें।");
   setTitle(result.title||title||chapter);
   setSections(result.sections.map((section,index)=>({...section,heading:cleanBrandText(section.heading),body:cleanBrandText(section.body),id:Date.now()+index})));
   setTab("preview");
   const notes=Array.isArray(result.qualityNotes)&&result.qualityNotes.length?" कृपया जाँचें: "+result.qualityNotes.join(" | "):"";
   setNotice("Claude AI Study Material तैयार है। Preview जाँचें, फिर PDF Download या Direct Upload करें।"+notes);
  }catch(error){setNotice(error?.message||"Claude AI से material तैयार नहीं हो सका।");}
  finally{setAiBusy(false);}
 };
 const buildHtmlFromSections=()=>{const html=`<!doctype html><html lang="${medium==="Hindi"?"hi":"en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title||chapter||"Study Material")}</title></head><body><main class="study-doc"><header><small>STUDY HUB • ${esc(category==="School"?board:effective)} • ${esc(className)}</small><h1>${esc(title||chapter||"Study Material")}</h1><p>${esc(subject)} • ${esc(chapter)} • ${esc(medium)}</p></header>${sections.map((s,i)=>`<section><span>TOPIC ${i+1}</span><h2>${esc(s.heading)}</h2><p>${esc(s.body).replace(/\\n/g,"<br>")}</p></section>`).join("")}<footer>OFFICIAL • AMAN</footer></main></body></html>`;setCode(html);setCssCode(`*{box-sizing:border-box}body{margin:0;padding:24px;background:#eef2ff;font-family:Arial,sans-serif;color:#17213a;line-height:1.75}.study-doc{max-width:900px;margin:auto;background:white;padding:28px;border:3px solid #c49a42;border-radius:18px}header{padding:28px;background:linear-gradient(120deg,#17213a,#60468b);color:#fff;border-radius:14px}header h1{font-size:2rem}section{margin:22px 0;padding:20px;border-left:5px solid #c49a42;background:#f8f5ed;border-radius:10px}section h2{color:#17213a}section p{white-space:normal}footer{text-align:center;color:#a77b20;font-weight:800;margin-top:35px}`);setCodeMode("both");setTab("code");setNotice("HTML और CSS तैयार हैं। अब दोनों को अलग-अलग edit करके Live Preview देखें।");};\n const getCombinedHtml=()=>{if(!code.trim())return "";const style=cssCode.trim()?'<style>'+cssCode.replace(/<\\/style/gi,'<\\\\/style')+'</style>':"";return code.includes("</head>")?code.replace("</head>",style+"</head>"):style+code;};\n const publishLive=async()=>{try{if(!subject||!chapter||!materialType)throw new Error("पहले Subject, Chapter और Material Type चुनें।");if(!code.trim())throw new Error("पहले HTML Code तैयार करें या लिखें।");if(!onPublishLive)throw new Error("Live Publish सुविधा उपलब्ध नहीं है।");setPdfBusy(true);setNotice("Live Material Publish हो रहा है…");await onPublishLive(selection,getCombinedHtml(),initialLiveMaterial?.id);setNotice("Live Material सफलतापूर्वक Publish हो गया।");}catch(error){setNotice(error?.message||"Live Publish नहीं हो सका।");}finally{setPdfBusy(false);}};
 const saveDraft=()=>{const name=draftName.trim()||title.trim()||chapter.trim()||"Untitled Draft";const draft={id:Date.now(),name,selection:{category,board,course,className,medium,subject,chapter,materialType,title},sections,themeIndex,code,cssCode,codeMode,updatedAt:new Date().toISOString()};setDrafts(prev=>[draft,...prev.filter(x=>x.name!==name)].slice(0,30));setNotice("Draft सुरक्षित हो गया।");};
 const loadDraft=d=>{const s=d.selection||{};setCategory(s.category||"School");setBoard(s.board||BOARDS[0]);setCourse(s.course||"JEE Main");setClassName(s.className||"Class 10");setMedium(s.medium||"Hindi");setSubject(s.subject||"");setChapter(s.chapter||"");setMaterialType(s.materialType||"");setTitle(s.title||"");setSections(d.sections||starter);setThemeIndex(d.themeIndex||0);setCode(d.code||"");setCssCode(d.cssCode||"");setCodeMode(d.codeMode||"visual");setTab("content");setNotice(d.name+" Draft खुल गया।");};
 return <main className="premium-studio">
 <style>{`.premium-studio{padding:clamp(12px,2vw,24px);border-radius:22px;background:linear-gradient(145deg,#111827,#211a32);border:1px solid #75613c;color:#fff}.studio-head,.studio-actions,.studio-tabs,.studio-row{display:flex;gap:9px;flex-wrap:wrap;justify-content:space-between;align-items:center}.studio-head h1{font-size:clamp(22px,4vw,32px);margin:6px 0;color:white}.studio-head p,.studio-help{color:#cbd5e1;font-size:13px}.studio-btn{border:1px solid #76613e;background:#28263a;color:white;border-radius:10px;padding:10px 13px;font-weight:800;cursor:pointer}.studio-btn.primary{background:linear-gradient(110deg,#f2d58c,#b48638);color:#211a28}.studio-panel{background:#ffffff08;border:1px solid #ffffff22;border-radius:15px;padding:14px;margin-top:14px}.studio-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.studio-field{display:flex;flex-direction:column;gap:6px}.studio-field label{color:#f0d28e;font-weight:800;font-size:12px}.studio-field select,.studio-field input,.studio-field textarea,.studio-edit input,.studio-edit textarea{width:100%;min-width:0;border:1px solid #55566a;border-radius:9px;padding:11px;background:#101827;color:white;font:inherit}.studio-edit{border:1px solid #45465a;padding:12px;border-radius:12px;margin:10px 0}.studio-edit textarea{min-height:100px}.studio-tabs{justify-content:flex-start;margin:15px 0}.studio-tabs button{border:1px solid #655a70;background:#211f32;color:white;border-radius:9px;padding:9px 12px}.studio-tabs button.active{background:#e0bd73;color:#171523;font-weight:900}.studio-preview{background:white;color:#20283a;padding:18px;border-radius:12px;line-height:1.7}.studio-cover{border:3px solid ${theme.accent};padding:24px;min-height:280px;display:flex;flex-direction:column;justify-content:space-between}.studio-cover h2,.studio-topic h3{color:${theme.ink}}.studio-topic{margin:22px 0}.studio-topic p{white-space:pre-wrap}.studio-code{width:100%;min-height:230px;background:#080e19;color:#c9f7d5;padding:12px;border-radius:10px;font-family:monospace}.studio-iframe{width:100%;height:340px;background:white;border:0;border-radius:10px}.studio-note{font-size:12px;color:#cbd5e1}.studio-saved{display:flex;gap:8px;flex-wrap:wrap}.studio-saved button{background:#243348;color:white;border:1px solid #64748b;border-radius:8px;padding:8px}@media(max-width:640px){.studio-grid{grid-template-columns:1fr}.studio-actions{width:100%}.studio-actions button{flex:1}}`}</style>
 <header className="studio-head"><div><b style={{color:"#e4c57e",letterSpacing:2}}>✦ STUDY HUB • CLAUDE AI STUDIO</b><h1>Claude AI Study Material Studio</h1><p>Selection → Claude Claude AI Content → HTML/CSS Design → PDF Download / Upload</p></div><div className="studio-actions"><button className="studio-btn" onClick={onBack}>← Back</button><button className="studio-btn" onClick={reset}>↻ Refresh / New Material</button></div></header>
 <section className="studio-panel"><h3 style={{color:"#f0d28e",marginTop:0}}>01 · सबसे पहले क्या चुनें?</h3><div className="studio-grid">
 <div className="studio-field"><label>Study Category</label><select value={category} onChange={e=>changeCategory(e.target.value)}>{UPLOAD_COURSES.map(x=><option key={x}>{x}</option>)}</select></div>
 {category==="School"?<div className="studio-field"><label>Board</label><select value={board} onChange={e=>{setBoard(e.target.value);setSubject("");setChapter("");setMaterialType("");}}>{BOARDS.map(x=><option key={x}>{x}</option>)}</select></div>:<div className="studio-field"><label>Course / Exam</label><select value={course} onChange={e=>{setCourse(e.target.value);setSubject("");setChapter("");setMaterialType("");}}>{(category==="JEE"?["JEE Main","JEE Advanced"]:[category]).map(x=><option key={x}>{x}</option>)}</select></div>}
 <div className="studio-field"><label>Class / Level</label><select value={className} onChange={e=>{setClassName(e.target.value);setSubject("");setChapter("");setMaterialType("");}}>{(category==="School"?CLASSES:category==="JEE"||category==="NEET"?["Class 11","Class 12"]:category==="CUET"?["Class 12","12th Pass Out"]:["12th Pass Out"]).map(x=><option key={x}>{x}</option>)}</select></div>
 <div className="studio-field"><label>Language / Medium</label><select value={medium} onChange={e=>setMedium(e.target.value)}>{MEDIUMS.map(x=><option key={x}>{x}</option>)}</select></div>
 <div className="studio-field"><label>Subject</label><select value={subject} onChange={e=>{setSubject(e.target.value);setChapter("");setMaterialType("");}}><option value="">Subject चुनें</option>{subjects.map(x=><option key={x}>{x}</option>)}</select></div>
 <div className="studio-field"><label>Chapter / Topic</label><select value={chapter} disabled={!subject} onChange={e=>{setChapter(e.target.value);setMaterialType("");}}><option value="">Chapter चुनें</option>{chapters.map((x,i)=>{const label=getChapterLabel?.(x,medium)||((x.number?x.number+". ":"")+(medium==="Hindi"?(x.hi||x.en):(x.en||x.hi)||""));return <option key={i} value={label}>{label}</option>})}</select><input value={chapter} onChange={e=>{setChapter(e.target.value);setMaterialType("");}} placeholder="या Chapter का नाम लिखें"/></div>
 <div className="studio-field"><label>Study Material Type</label><select value={materialType} disabled={!subject} onChange={e=>setMaterialType(e.target.value)}><option value="">Material Type चुनें</option>{types.map(x=><option key={x}>{x}</option>)}</select></div>
 <div className="studio-field"><label>Material Title</label><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="अपना शीर्षक लिखें"/></div>
 </div><p className="studio-help">School में Board और Class के अनुसार Subject/Chapter आएँगे। Competitive category में Course/Exam और Level के अनुसार विकल्प आएँगे। अगला विकल्प पिछले चयन के बाद खुलेगा।</p></section>
 <section className="studio-panel"><div className="studio-row"><h3 style={{color:"#f0d28e"}}>Drafts · अपना काम सुरक्षित रखें</h3><input value={draftName} onChange={e=>setDraftName(e.target.value)} placeholder="Draft का नाम" style={{maxWidth:220,padding:10,borderRadius:8}}/><button className="studio-btn primary" onClick={saveDraft}>Save Draft</button></div><div className="studio-saved">{drafts.map(d=><button key={d.id} onClick={()=>loadDraft(d)}>↗ {d.name}</button>)}</div><p className="studio-note">Draft इसी मोबाइल/ब्राउज़र में सुरक्षित रहेगा।</p></section>
 <nav className="studio-tabs">{[["select","01 Selection"],["ai","✦ AI Creator"],["content","02 Content"],["design","03 Design"],["preview","04 Preview"],["code","05 HTML / CSS"]].map(([v,l])=><button key={v} className={tab===v?"active":""} onClick={()=>setTab(v)}>{l}</button>)}</nav>
 {tab==="ai"&&<section className="studio-panel">
  <div className="studio-row"><h3 style={{color:"#f0d28e",marginTop:0}}>✦ CLAUDE AI STUDY MATERIAL CREATOR</h3><span className="studio-note">Owner / Admin only</span></div>
  <p className="studio-help">ऊपर चुने गए Board, Class, Medium, Subject, Chapter और Material Type के अनुसार AI पूरा कंटेंट बनाएगा। आपको Notes खुद टाइप नहीं करने होंगे।</p>
  <div className="studio-field"><label>अपनी Command लिखें</label><textarea rows={6} value={aiCommand} onChange={e=>setAiCommand(e.target.value)} placeholder="उदाहरण: इस अध्याय के सभी concepts को आसान भाषा में समझाओ। सभी जरूरी definitions, formulas के अर्थ और SI units, step-by-step derivations, 5 solved numericals, 10 MCQ उत्तर व explanation सहित, short/long questions और quick revision शामिल करो। Hindi Medium में परीक्षा उपयोगी Premium Notes बनाओ।"/></div>
  <div className="studio-saved" style={{marginTop:10}}>
   <button type="button" onClick={()=>setAiCommand("इस अध्याय की अत्यंत आकर्षक, बहुत रंगीन और परीक्षा-उपयोगी Formula + Definition Sheet बनाओ। पाठ्यक्रम के हर महत्वपूर्ण सूत्र को अलग रंगीन कार्ड में दिखाओ। हर सूत्र के ठीक नीचे सभी symbols का अर्थ, SI unit, dimensions (जहाँ लागू हों), उपयोग की condition और एक छोटा उदाहरण दो। जरूरी laws, definitions, diagrams/graph descriptions, comparison tables, common mistakes और quick revision शामिल करो। कोई महत्वपूर्ण formula या definition न छोड़ो; सूत्रों को दोबारा जाँचो। कंटेंट में OFFICIAL AMAN बिल्कुल न लिखना؛ ब्रांडिंग PDF footer में خود لگے گی।")}>📐 Formula + Definition Sheet</button>
   <button type="button" onClick={()=>setAiCommand("इस अध्याय की complete Definition Sheet बनाओ। हर महत्वपूर्ण शब्द, नियम, सिद्धांत और वैज्ञानिक पद की सटीक, सरल और परीक्षा-उपयोगी परिभाषा दो। जहाँ जरूरी हो सूत्र, प्रतीकों का अर्थ, SI मात्रक, उदाहरण, अंतर और रंगीन revision tables शामिल करो। syllabus का कोई जरूरी term न छोड़ो। कंटेंट में OFFICIAL AMAN बिल्कुल न लिखना؛ ब्रांडिंग PDF footer में خود لگے گی।")}>📚 Definition Sheet</button>
   <button type="button" onClick={()=>setAiCommand("इस अध्याय के सभी महत्वपूर्ण सूत्र, definitions, SI units, dimensions, laws और exam points की colourful quick revision sheet बनाओ। हर formula का symbol meaning और उपयोग की condition दो।")}>⚡ Quick Revision Sheet</button>
   <button type="button" onClick={()=>setAiCommand("इस पूरे अध्याय के आसान और विस्तृत Hindi Medium notes बनाओ। सभी मुख्य concepts, definitions, जरूरी सूत्र और उनके अर्थ, SI units, step-by-step derivations, 5 हल किए हुए numericals, 10 MCQ उत्तर व explanation सहित, महत्वपूर्ण short/long questions और quick revision शामिल करो। गलत या अपुष्ट जानकारी मत जोड़ना।")}>✦ Complete Chapter Notes</button>
   <button type="button" onClick={()=>setAiCommand("इस अध्याय की formula sheet बनाओ। हर formula के साथ सभी symbols का अर्थ, SI unit, लागू होने की condition और एक छोटा solved example दो। अंत में common mistakes और quick revision जोड़ो।")}>📐 Formula Sheet</button>
   <button type="button" onClick={()=>setAiCommand("इस अध्याय के लिए exam-oriented question bank बनाओ: MCQ, very short, short और long answer questions, सभी के सही उत्तर और जरूरी explanations सहित।")}>❓ Question Bank</button>
  </div>
  <div className="studio-actions" style={{marginTop:14}}><button className="studio-btn primary" disabled={aiBusy} onClick={generateWithAI}>{aiBusy?"✦ AI काम कर रहा है…":"✦ Generate with Claude AI"}</button></div>
  <p className="studio-note">AI content को Preview में जाँचें। परीक्षा में उपयोग से पहले शिक्षक/आधिकारिक पाठ्यक्रम से तथ्य, सूत्र और उत्तर verify करें। Claude API usage के अनुसार खर्च हो सकता है।</p>
 </section>}
\n {tab==="code"&&<section className="studio-panel"><div className="studio-row"><h3 style={{color:"#f0d28e"}}>HTML / CSS Workspace</h3><button className="studio-btn primary" onClick={buildHtmlFromSections}>✦ Content से HTML + CSS बनाओ</button></div><p className="studio-help">Coding विकल्प अलग हैं। Visual Mode में code छिपा रहेगा। HTML और CSS को अलग-अलग edit कर सकते हो।</p><div className="studio-saved">{[["visual","Visual Mode"],["html","HTML Only"],["css","CSS Only"],["both","HTML + CSS"]].map(([v,l])=><button key={v} className={codeMode===v?"active":""} onClick={()=>setCodeMode(v)}>{l}</button>)}</div>{codeMode==="visual"?<div className="studio-preview"><h3>Visual Preview Mode</h3><p>Code छिपा है। नीचे Preview tab खोलकर तैयार Study Material देखो। जरूरत हो तो “Content से HTML + CSS बनाओ” दबाओ।</p><button className="studio-btn primary" onClick={()=>setTab("preview")}>Open Visual Preview</button></div>:<div className="studio-grid" style={{marginTop:12}}>{(codeMode==="html"||codeMode==="both")&&<div className="studio-field"><label>HTML Code</label><textarea className="studio-code" style={{minHeight:320}} value={code} onChange={e=>setCode(e.target.value)} placeholder="HTML code यहाँ लिखें..."/></div>}{(codeMode==="css"||codeMode==="both")&&<div className="studio-field"><label>CSS Code</label><textarea className="studio-code" style={{minHeight:320}} value={cssCode} onChange={e=>setCssCode(e.target.value)} placeholder="CSS code यहाँ लिखें..."/></div>}</div>}<div className="studio-actions" style={{marginTop:12}}><button className="studio-btn" onClick={()=>{const frame=document.getElementById("studio-code-preview");if(frame)frame.srcdoc=getCombinedHtml();setNotice("Preview refresh किया गया।");}}>↻ Refresh Preview</button><button className="studio-btn primary" disabled={pdfBusy||!code.trim()} onClick={publishLive}>⇧ Live Upload to Students</button></div><iframe title="Claude HTML CSS live preview" sandbox="allow-scripts" srcDoc={getCombinedHtml()} style={{width:"100%",height:520,background:"#fff",border:0,borderRadius:12,marginTop:14}}/></section>}\n <iframe title="PDF render source" aria-hidden="true" tabIndex={-1} sandbox="allow-same-origin" id="studio-code-preview" srcDoc={code} style={{position:"fixed",left:"-10000px",top:0,width:794,height:1123,border:0,pointerEvents:"none"}} />
 {tab==="content"&&<section className="studio-panel"><div className="studio-row"><h3 style={{color:"#f0d28e"}}>Step-by-step Content Builder</h3><button className="studio-btn" onClick={()=>setSections(p=>[...p,{id:Date.now(),heading:"नई Heading",body:"यहाँ समझाएँ..."}])}>＋ Add Section</button></div>{sections.map((s,i)=><div className="studio-edit" key={s.id}><b>Section {i+1}</b><input value={s.heading} onChange={e=>setSections(p=>p.map(x=>x.id===s.id?{...x,heading:e.target.value}:x))}/><textarea value={s.body} onChange={e=>update(s.id,"body",e.target.value)}/><button className="studio-btn" onClick={()=>setSections(p=>p.filter(x=>x.id!==s.id))}>Remove</button></div>)}</section>}
 {tab==="design"&&<section className="studio-panel"><h3 style={{color:"#f0d28e"}}>Design Gallery · Try different looks</h3><div className="studio-row">{themes.map((t,i)=><button className="studio-btn" key={t.name} onClick={()=>setThemeIndex(i)} style={{borderColor:t.accent}}>{t.name}</button>)}<button className="studio-btn primary" onClick={()=>setThemeIndex((themeIndex+1)%themes.length)}>↻ Next Look</button></div><div className="studio-grid" style={{marginTop:12}}><div className="studio-field"><label>Saved Design Name</label><input value={themeName} onChange={e=>setThemeName(e.target.value)} placeholder="My Favourite Look"/></div><button className="studio-btn primary" onClick={saveTheme}>☆ Save Current Look</button></div><h4>My Saved Looks</h4><div className="studio-saved">{saved.map(x=><button key={x.name} onClick={()=>setThemeIndex(x.index)}>{x.name}</button>)}</div></section>}
 {tab==="preview"&&<section className="studio-panel"><div className="studio-row"><h3 style={{color:"#f0d28e"}}>Live Preview</h3><button className="studio-btn primary" disabled={pdfBusy} onClick={download}>{pdfBusy?"PDF बन रही है…":"⇩ Download PDF"}</button></div><div className="studio-preview"><div className="studio-cover"><div><b style={{letterSpacing:4,color:theme.ink}}>STUDY HUB</b><p style={{color:theme.accent}}>{materialType||"PREMIUM STUDY MATERIAL"}</p><h2>{title||chapter||"Your Study Material"}</h2><p>{subject} • {chapter}</p></div><div className="studio-grid">{[[category==="School"?"BOARD":"COURSE",category==="School"?board:effective],["CLASS",className],["MEDIUM",medium],["SUBJECT",subject]].map(([k,v])=><div key={k} style={{background:theme.soft,color:theme.ink,padding:10,borderLeft:"4px solid "+theme.accent}}><small>{k}</small><br/><b>{v||"—"}</b></div>)}</div></div>{sections.map((s,i)=><div className="studio-topic" key={s.id}><small style={{color:theme.accent}}>TOPIC {i+1}</small><h3>{s.heading}</h3><p>{s.body}</p></div>)}</div></section>}
 
 <div className="studio-actions" style={{marginTop:15}}><button className="studio-btn" onClick={()=>setTab("preview")}>Preview देखें</button><button className="studio-btn" onClick={saveDraft}>Save Draft</button><button className="studio-btn" disabled={pdfBusy} onClick={download}>{pdfBusy?"PDF बन रही है…":"⇩ Download Premium PDF"}</button><button className="studio-btn" disabled={pdfBusy} onClick={()=>{try{setPdfBusy(true);const file=createPdfFile();if(!onOpenUpload)throw new Error("पुराना Upload Process उपलब्ध नहीं है।");onOpenUpload(selection,file);}catch(error){setNotice(error?.message||"PDF तैयार नहीं हो सकी।");}finally{setPdfBusy(false);}}}>⇧ Upload PDF to Study Hub</button></div>
 {notice&&<p style={{color:"#f2d58c"}}>{notice}</p>}<p className="studio-note">Refresh नया blank draft शुरू करता है; Saved Designs अलग सुरक्षित रहते हैं। PDF में रंगीन topic cards और हर पेज के बिल्कुल नीचे केवल एक बार golden OFFICIAL • AMAN footer रहेगा।</p>
 </main>;
}
