import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://study-hub-cs4.pages.dev","https://study-hub-1234amansingh2010.vercel.app","https://study-hub-beta-two.vercel.app"]);
const json = (data: unknown, status = 200, headers: Record<string,string> = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...headers } });
const system = `You are Claude, a premium educational author for STUDY HUB. Create accurate, complete Indian school and competitive-exam study material. Return ONLY valid JSON: {"title":"...","sections":[{"heading":"...","body":"..."}],"qualityNotes":["..."]}. Follow the selected board, class, course, subject, chapter, medium, material type and command. Cover all relevant topics, definitions, what/why/how explanations, formulas with symbols and SI units, conditions, derivations, examples, solved numericals, applications, common mistakes, exam tips, MCQs with answers and explanations, short/long questions and revision as appropriate. Hindi medium uses clear natural Hindi; English medium uses simple correct English. Never invent official quotations, previous-year questions, page references, syllabus facts or citations. Flag uncertainty in qualityNotes. Check formulas, units, calculations and answers. Do not output HTML/CSS/JavaScript or markdown tables. Use 8-16 meaningful sections for complete notes; short sheets remain concise.`;
Deno.serve(async (req) => {
 const origin=req.headers.get("origin")||""; let preview=false; try{preview=new URL(origin).hostname.endsWith(".study-hub-cs4.pages.dev")}catch{}
 const allowed=!origin||allowedOrigins.has(origin)||preview;
 const cors={"Access-Control-Allow-Origin":origin&&allowed?origin:"https://study-hub-cs4.pages.dev","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,cors);
 if(!allowed)return json({error:"Unapproved request origin."},403,cors);
 try{
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),apiKey=Deno.env.get("CLAUDE_API_KEY");
  if(!url||!anon)return json({error:"Supabase function configuration अधूरी है।"},503,cors);
  if(!apiKey)return json({error:"Claude API Key अभी Supabase Edge Function Secret में configure नहीं है। CLAUDE_API_KEY जोड़ें।"},503,cors);
  const auth=req.headers.get("Authorization")||"",token=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!token)return json({error:"कृपया Owner/Admin account से login करें।"},401,cors);
  const client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
  const {data:userData,error:authError}=await client.auth.getUser(token);
  if(authError||!userData.user)return json({error:"Login session valid नहीं है। दोबारा login करें।"},401,cors);
  const {data:profile,error:profileError}=await client.from("profiles").select("role").eq("id",userData.user.id).maybeSingle();
  if(profileError||!["owner","admin"].includes(profile?.role||""))return json({error:"Claude Material Studio केवल Owner और Admin इस्तेमाल कर सकते हैं।"},403,cors);
  const body=await req.json();if(body?.mode!=="material")return json({error:"Unknown Claude request."},400,cors);
  const command=String(body?.command||"").trim();if(command.length<12||command.length>3500)return json({error:"Command 12 से 3500 अक्षरों के बीच रखें।"},400,cors);
  const s=body?.selection||{};for(const field of ["subject","chapter","materialType"])if(!String(s[field]||"").trim())return json({error:"पहले Subject, Chapter और Material Type चुनें।"},400,cors);
  const context=["Category: "+(s.category||"School"),"Board: "+(s.board||"not selected"),"Course: "+(s.course||"not selected"),"Class: "+(s.className||"not selected"),"Medium: "+(s.medium||"Hindi"),"Subject: "+s.subject,"Chapter: "+s.chapter,"Material type: "+s.materialType,"Title: "+(s.title||"auto create")].join("\n");
  const upstream=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json","x-api-key":apiKey,"anthropic-version":"2023-06-01"},body:JSON.stringify({model:"claude-sonnet-4-5",max_tokens:12000,temperature:0.25,system,messages:[{role:"user",content:"STUDY HUB MATERIAL CONTEXT:\n"+context+"\n\nOWNER COMMAND:\n"+command+"\n\nGenerate now. Return valid JSON only."}]}),signal:AbortSignal.timeout(90000)});
  const data=await upstream.json().catch(()=>({}));if(!upstream.ok){console.error("Anthropic API error",upstream.status,data?.error?.type||"unknown");const detail=data?.error?.message||"Claude API request असफल रही।";return json({error:upstream.status===401?"Claude API Key गलत या inactive है।":upstream.status===429?"Claude API की usage limit पूरी है या request limit लगी है।":"Claude API: "+String(detail).slice(0,240)},502,cors);}
  const raw=(data?.content||[]).filter((x:any)=>x.type==="text").map((x:any)=>x.text||"").join("\n").trim(),clean=raw.replace(/^\`\`\`(?:json)?\s*/i,"").replace(/\s*\`\`\`$/,""),start=clean.indexOf("{"),end=clean.lastIndexOf("}");
  if(start<0||end<=start)return json({error:"Claude ने JSON format में उत्तर नहीं दिया। दोबारा Generate करें।"},502,cors);
  const result=JSON.parse(clean.slice(start,end+1));if(!Array.isArray(result.sections)||result.sections.length<2)return json({error:"Claude का उत्तर अधूरा था।"},502,cors);
  const sections=result.sections.slice(0,18).map((x:any,i:number)=>({heading:String(x?.heading||"Section "+(i+1)).slice(0,180),body:String(x?.body||"").slice(0,16000)})).filter((x:any)=>x.body.trim());
  return json({title:String(result.title||s.title||s.chapter||"STUDY HUB Study Material").slice(0,180),sections,qualityNotes:Array.isArray(result.qualityNotes)?result.qualityNotes.slice(0,6).map((x:unknown)=>String(x).slice(0,300)):[]},200,cors);
 }catch(error){console.error("claude-ai error",error);return json({error:error instanceof Error?error.message:"Claude से Study Material तैयार नहीं हो सका।"},500,cors);}
});