(function(){
"use strict";
const TRACKS = window.TRACKS, MAN = window.MANIFEST;
const T = Object.fromEntries(TRACKS.map(t=>[t.id,t]));
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
const enc=p=>encodeURI(p).replace(/#/g,"%23").replace(/@/g,"%40");
const noteHref=(p,a)=>"#/n/"+enc(p)+(a?"@"+encodeURIComponent(a):"");
const mins=w=>Math.max(1,Math.round(w/220));

/* ---------- state ---------- */
const KEY="trainee-notes-v1";
let S={read:{},done:{},quiz:{},proj:{},last:null};
try{const x=JSON.parse(localStorage.getItem(KEY)||"null"); if(x) S=Object.assign(S,x);}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};

/* ---------- lookups ---------- */
const NOTE_META={}, TRACK_OF={};
for(const [tid,list] of Object.entries(MAN)) list.forEach(n=>{NOTE_META[n.p]=n; TRACK_OF[n.p]=tid;});
const GROUPS=[...new Set(TRACKS.map(t=>t.group))];

function noteFrac(p){const m=NOTE_META[p]; if(!m) return S.done[p]?1:0;
  if(!m.s.length) return S.done[p]?1:0; const r=(S.read[p]||[]).filter(id=>m.s.some(s=>s[0]===id)).length; return r/m.s.length;}
function trackStats(tid){const t=T[tid], notes=MAN[tid]||[];
  const reading=notes.length?notes.reduce((a,n)=>a+noteFrac(n.p),0)/notes.length:0;
  const qn=t.quiz.length, qr=t.quiz.filter((q,i)=>S.quiz[tid+"-"+i]===q.a).length;
  let pd=0; t.projects.forEach((p,pi)=>{if(p.steps.every((s,si)=>S.proj[`${tid}-${pi}-${si}`])) pd++;});
  const pr=t.practice.length, prd=t.practice.filter(p=>noteFrac(p)>=1||S.done[p]).length;
  return {reading,qn,qr,pn:t.projects.length,pd,pr,prd};}

/* ---------- note data loading (script tags work from file://) ---------- */
const NOTES={}, BY_PATH={}, waiting={};
window.NB={load(tid,items){NOTES[tid]=items; items.forEach(n=>BY_PATH[n.p]=n); (waiting[tid]||[]).forEach(f=>f()); delete waiting[tid];}};
function loadTrack(tid){ if(NOTES[tid]) return Promise.resolve();
  return new Promise((res,rej)=>{ (waiting[tid]=waiting[tid]||[]).push(res);
    if(!document.querySelector(`script[data-t="${tid}"]`)){const s=document.createElement("script"); s.src="notes/"+tid+".js"; s.dataset.t=tid; s.onerror=()=>rej(new Error("Could not load notes/"+tid+".js")); document.head.appendChild(s);} });}

/* ---------- theme ---------- */
const themes=["auto","light","dark"]; let theme="auto"; try{theme=localStorage.getItem(KEY+"-theme")||"auto";}catch(e){}
function applyTheme(){ if(theme==="auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme",theme); $("#app-theme").textContent="Theme: "+theme;}
$("#app-theme").onclick=()=>{theme=themes[(themes.indexOf(theme)+1)%3]; try{localStorage.setItem(KEY+"-theme",theme);}catch(e){} applyTheme();};
applyTheme();
const isDark=()=>document.documentElement.getAttribute("data-theme")==="dark"||(!document.documentElement.getAttribute("data-theme")&&matchMedia("(prefers-color-scheme: dark)").matches);

/* ---------- rail ---------- */
function renderRail(active){
  let h=""; GROUPS.forEach(g=>{h+=`<div class="grp">${esc(g)}</div>`;
    TRACKS.filter(t=>t.group===g).forEach(t=>{const st=trackStats(t.id);
      h+=`<a href="#/t/${t.id}" class="${t.id===active?"on":""}"><span>${esc(t.title)}</span><span class="mini" title="${Math.round(st.reading*100)}% read"><i style="width:${st.reading*100}%"></i></span></a>`;});});
  $("#app-rail").innerHTML=h;}
$("#app-menu").onclick=()=>$("#app-rail").classList.toggle("open");
document.addEventListener("click",e=>{ if(e.target.closest("#app-rail a")) $("#app-rail").classList.remove("open"); });

/* ---------- views ---------- */
const main=$("#app-main");
function bar(label,frac,txt,ok){return `<div><div class="bar-l"><span>${label}</span><b>${txt}</b></div><div class="bar${ok?" ok":""}"><i style="width:${Math.round(frac*100)}%"></i></div></div>`;}

function viewHome(){
  main.onclick=null; renderRail(null); document.title="Trainee Notes";
  const allNotes=Object.values(MAN).flat(); const words=allNotes.reduce((a,n)=>a+n.w,0);
  const readFrac=allNotes.reduce((a,n)=>a+noteFrac(n.p),0)/allNotes.length;
  let qn=0,qr=0,pn=0,pd=0; TRACKS.forEach(t=>{const s=trackStats(t.id); qn+=s.qn; qr+=s.qr; pn+=s.pn; pd+=s.pd;});
  let h=`<div class="eyebrow">trainee-docs / _merged · ${allNotes.length} notes · ${TRACKS.length} topics</div>
  <h1 class="page-h">Your DevOps notes, interactive</h1>
  <p class="lede">Every note from the merged folder, word for word, with search across all of them, section-by-section reading progress, plus quizzes and hands-on mini projects for each topic. Progress is saved in this browser.</p>
  <div class="stats"><div class="stat"><b>${allNotes.length}</b><span>notes</span></div><div class="stat"><b>${Math.round(words/1000)}k</b><span>words</span></div><div class="stat"><b>${qn}</b><span>quiz questions</span></div><div class="stat"><b>${pn}</b><span>mini projects</span></div></div>
  <div class="bars">${bar("Reading",readFrac,Math.round(readFrac*100)+"%",true)}${bar("Quiz",qn?qr/qn:0,`${qr} / ${qn}`)}${bar("Projects",pn?pd/pn:0,`${pd} / ${pn}`,true)}</div>`;
  if(S.last&&NOTE_META[S.last.p]) h+=`<div class="continue"><span>Continue reading</span><a href="${noteHref(S.last.p,S.last.a)}">${esc(NOTE_META[S.last.p].t)}</a><span class="empty">${esc(T[TRACK_OF[S.last.p]].title)}</span></div>`;
  h+=`<div class="groups">`+GROUPS.map(g=>`<section><h2 class="sec-h" style="margin-top:0">${esc(g)}</h2><div class="grid">`+TRACKS.filter(t=>t.group===g).map(t=>{const s=trackStats(t.id), n=(MAN[t.id]||[]);
    return `<a class="card" href="#/t/${t.id}"><span class="ct">${esc(t.title)}</span><span class="cb">${esc(t.blurb)}</span><span class="cm">${n.length} notes · ${mins(n.reduce((a,x)=>a+x.w,0))} min${t.quiz.length?` · ${t.quiz.length} Qs`:""}${t.projects.length?` · ${t.projects.length} projects`:""}</span><span class="mini"><i style="width:${s.reading*100}%"></i></span></a>`;}).join("")+`</div></section>`).join("")+`</div>`;
  main.innerHTML=h; window.scrollTo(0,0);
}

function viewTrack(tid){
  const t=T[tid]; if(!t) return viewHome(); main.onclick=null; renderRail(tid); document.title=t.title+" · Trainee Notes";
  const st=trackStats(tid), notes=MAN[tid]||[];
  let h=`<div class="crumb"><a href="#/">Home</a> / ${esc(t.group)}</div><h1 class="page-h">${esc(t.title)}</h1><p class="lede">${esc(t.blurb)}</p>
  <div class="bars">${bar("Reading",st.reading,Math.round(st.reading*100)+"%",true)}${st.qn?bar("Quiz",st.qr/st.qn,`${st.qr} / ${st.qn}`):""}${st.pn?bar("Projects",st.pd/st.pn,`${st.pd} / ${st.pn}`,true):""}${st.pr?bar("Practice",st.prd/st.pr,`${st.prd} / ${st.pr}`,true):""}</div>`;
  const jump=[["Notes","notes"]]; if(t.practice.length) jump.push(["Practice","practice"]); if(t.quiz.length) jump.push(["Quiz","quiz"]); if(t.projects.length) jump.push(["Mini projects","projects"]);
  h+=`<div class="extras">${jump.map(([l,id])=>`<a href="#/t/${tid}@${id}">${l}</a>`).join("")}${(t.extra||[]).map(([l,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join("")}</div>`;
  h+=`<h2 class="sec-h" id="notes">Notes</h2><div class="list">`+notes.map((n,i)=>{const f=noteFrac(n.p);
    return `<div class="li"><span class="n">${String(i+1).padStart(2,"0")}</span><a href="${noteHref(n.p)}">${esc(n.t)}</a><span class="mini" title="${Math.round(f*100)}% read"><i style="width:${f*100}%"></i></span><span class="lm">${esc(n.p)} · ${mins(n.w)} min · ${n.s.length} sections</span></div>`;}).join("")+`</div>`;
  if(t.practice.length){h+=`<h2 class="sec-h" id="practice">Practice for this topic</h2><p class="empty" style="margin-top:-8px">Task sheets, labs and edge cases from the Practice section. Tick each one when you have worked through it.</p><div class="list">`+t.practice.map(p=>{const m=NOTE_META[p]; if(!m) return "";
    const d=noteFrac(p)>=1||!!S.done[p]; return `<div class="li"><input type="checkbox" data-done="${esc(p)}" ${d?"checked":""} aria-label="Mark done"><a href="${noteHref(p)}">${esc(m.t)}</a><span></span><span class="lm">${esc(p)} · ${mins(m.w)} min</span></div>`;}).join("")+`</div>`;}
  if(t.quiz.length){h+=`<h2 class="sec-h" id="quiz">Check yourself</h2><div class="quiz" id="app-quiz"></div>`;}
  if(t.projects.length){h+=`<h2 class="sec-h" id="projects">Mini projects</h2><p class="empty" style="margin-top:-8px">Hands-on builds that use what the notes teach. Tick steps as you go; a project counts as done when every step is ticked. Projects that create cloud resources say so; clean them up afterwards.</p>`+
    t.projects.map((p,pi)=>{const n=p.steps.filter((s,si)=>S.proj[`${tid}-${pi}-${si}`]).length, done=n===p.steps.length;
      return `<details class="proj" data-pi="${pi}"><summary><span class="pn">P${pi+1}</span><span class="pt">${esc(p.t)}</span><span class="pd${done?" done":""}">${done?"done":n?`${n}/${p.steps.length}`:p.time}</span><span class="pm"><span class="pill ${p.lvl}">${{b:"Beginner",m:"Intermediate",a:"Advanced"}[p.lvl]}</span>${esc(p.time)}</span></summary><div class="pbody nb"><p><b>Goal:</b> ${esc(p.goal)}</p><ol class="steps">`+
      p.steps.map((s,si)=>`<li><input type="checkbox" data-step="${tid}-${pi}-${si}" ${S.proj[`${tid}-${pi}-${si}`]?"checked":""} aria-label="Step done"><div>${esc(s[0])}${s[1]?`<pre><code>${esc(s[1])}</code></pre>`:""}</div></li>`).join("")+`</ol></div></details>`;}).join("");}
  main.innerHTML=h; enhanceCode(main); if(t.quiz.length) renderQuiz(tid);
  $$("[data-done]",main).forEach(c=>c.onchange=()=>{S.done[c.dataset.done]=c.checked; if(!c.checked){delete S.done[c.dataset.done]; S.read[c.dataset.done]=[];} save(); viewTrack(tid); });
  $$("[data-step]",main).forEach(c=>c.onchange=()=>{S.proj[c.dataset.step]=c.checked; save(); const det=c.closest("details"), pi=+det.dataset.pi, p=t.projects[pi];
    const n=p.steps.filter((s,si)=>S.proj[`${tid}-${pi}-${si}`]).length, pd=$(".pd",det); pd.textContent=n===p.steps.length?"done":n?`${n}/${p.steps.length}`:p.time; pd.classList.toggle("done",n===p.steps.length); renderRail(tid);});
}

function renderQuiz(tid){
  const t=T[tid], box=$("#app-quiz"); if(!box) return;
  box.innerHTML=t.quiz.map((q,i)=>{const id=tid+"-"+i, ans=S.quiz[id];
    return `<div class="q"><p>${i+1}. ${esc(q.q)}</p><div class="opts">${q.o.map((o,j)=>{let c="opt"; if(ans!==undefined){if(j===q.a)c+=" right"; else if(j===ans)c+=" wrong";}
      return `<button type="button" class="${c}" data-q="${i}" data-j="${j}" ${ans!==undefined?"disabled":""}>${esc(o)}</button>`;}).join("")}</div>${ans!==undefined?`<div class="why"><b>${ans===q.a?"Correct.":"Not quite."}</b> ${esc(q.w)}</div>`:""}</div>`;}).join("")+
    `<button type="button" class="iconbtn retry" id="app-qreset">Retake this quiz</button>`;
  $$(".opt",box).forEach(b=>b.onclick=()=>{S.quiz[tid+"-"+b.dataset.q]=+b.dataset.j; save(); renderQuiz(tid); renderRail(tid); refreshBars(tid);});
  $("#app-qreset").onclick=()=>{t.quiz.forEach((q,i)=>delete S.quiz[tid+"-"+i]); save(); renderQuiz(tid); refreshBars(tid);};
}
function refreshBars(tid){const y=window.scrollY; const open=$$("details.proj[open]",main).map(d=>d.dataset.pi); viewTrack(tid); open.forEach(pi=>{const d=$(`details.proj[data-pi="${pi}"]`,main); if(d) d.open=true;}); window.scrollTo(0,y);}

function enhanceCode(root){
  $$("pre:not(.mermaid)",root).forEach(pre=>{ if(pre.querySelector(".cbtn")) return;
    const code=pre.querySelector("code"); const lang=pre.getAttribute("data-lang")||(code&&(code.className.match(/language-(\S+)/)||[])[1]);
    if(lang){const l=document.createElement("span"); l.className="lang"; l.textContent=lang; pre.appendChild(l);}
    const b=document.createElement("button"); b.type="button"; b.className="cbtn"; b.textContent="Copy"; pre.appendChild(b);
    b.onclick=()=>{const txt=(code||pre).innerText; const ok=()=>{b.textContent="Copied";setTimeout(()=>b.textContent="Copy",1400);};
      if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(txt).then(ok,()=>fallback(txt,ok)); else fallback(txt,ok);};});
  $$("table",root).forEach(t=>{ if(t.parentElement.classList.contains("tw")) return; const w=document.createElement("div"); w.className="tw"; t.replaceWith(w); w.appendChild(t);});
}
function fallback(txt,ok){const ta=document.createElement("textarea"); ta.value=txt; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); try{document.execCommand("copy"); ok();}catch(e){} ta.remove();}

let mermaidP=null;
function renderMermaid(root){const nodes=$$("pre.mermaid",root); if(!nodes.length) return;
  mermaidP=mermaidP||new Promise((res,rej)=>{const s=document.createElement("script"); s.src="lib/mermaid.min.js"; s.onload=res; s.onerror=rej; document.head.appendChild(s);});
  mermaidP.then(()=>{window.mermaid.initialize({startOnLoad:false,theme:isDark()?"dark":"default",securityLevel:"strict"}); return window.mermaid.run({nodes});}).catch(()=>{});}

let tocObserver=null;
async function viewNote(path,anchor){
  const tid=TRACK_OF[path]; if(!tid){main.innerHTML=`<p class="empty">That note is not in this collection: ${esc(path)}. <a href="#/">Go home</a></p>`; return;}
  renderRail(tid);
  if(main.dataset.note===path){ scrollToAnchor(anchor); return; }
  main.innerHTML=`<div class="loading">Loading ${esc(NOTE_META[path].t)}…</div>`;
  try{ await loadTrack(tid); }catch(e){ main.innerHTML=`<p class="empty">${esc(e.message)}. Make sure the notes folder sits next to index.html.</p>`; return; }
  const n=BY_PATH[path], t=T[tid], list=MAN[tid], idx=list.findIndex(x=>x.p===path);
  document.title=n.t+" · Trainee Notes"; main.dataset.note=path;
  const prev=list[idx-1], next=list[idx+1];
  main.innerHTML=`<div class="note-wrap"><div style="min-width:0">
    <div class="crumb"><a href="#/">Home</a> / <a href="#/t/${tid}">${esc(t.title)}</a> / <span style="font-family:var(--f-mono);font-size:.78rem">${esc(path)}</span></div>
    <div class="bars" style="margin:6px 0 0;max-width:860px">${bar("Read",0,"","ok")}</div>
    <div class="note-tools"><span class="empty">${mins(n.w)} min read · ${n.toc.filter(x=>x[0]===2).length} sections</span>
      <button type="button" class="iconbtn" data-act="collapse">Collapse all</button><button type="button" class="iconbtn" data-act="expand">Expand all</button>
      ${n.toc.some(x=>x[0]===2)?"":`<button type="button" class="readbtn" data-act="whole">Mark note as read</button>`}</div>
    <div class="mtoc"></div>
    <article class="nb" id="app-nb">${n.h}</article>
    <div class="pager">${prev?`<a href="${noteHref(prev.p)}"><span>Previous</span>${esc(prev.t)}</a>`:""}${next?`<a class="next" href="${noteHref(next.p)}"><span>Next</span>${esc(next.t)}</a>`:""}</div>
    ${t.quiz.length||t.projects.length?`<div class="topic-cta"><span>Finished reading? Test yourself on <b>${esc(t.title)}</b>.</span><span class="extras" style="margin:0">${t.quiz.length?`<a href="#/t/${tid}@quiz">Quiz (${t.quiz.length})</a>`:""}${t.projects.length?`<a href="#/t/${tid}@projects">Mini projects (${t.projects.length})</a>`:""}</span></div>`:""}
  </div><nav class="ntoc" aria-label="On this page"></nav></div>`;
  const nb=$("#app-nb");
  // wrap each h2 and what follows into a collapsible section with a read toggle
  const h2s=$$(":scope > h2",nb);
  h2s.forEach(h=>{const sec=document.createElement("section"); sec.className="sec"; sec.dataset.id=h.id;
    const head=document.createElement("div"); head.className="sec-head"; const body=document.createElement("div"); body.className="sec-body";
    h.parentNode.insertBefore(sec,h); let x=h.nextSibling; while(x&&!(x.nodeType===1&&x.tagName==="H2")){const nx=x.nextSibling; body.appendChild(x); x=nx;}
    head.innerHTML=`<button type="button" class="tog" aria-label="Collapse section">▼</button>`; head.appendChild(h);
    const rb=document.createElement("button"); rb.type="button"; rb.className="readbtn"; rb.dataset.sid=h.id; head.appendChild(rb);
    sec.appendChild(head); sec.appendChild(body);});
  enhanceCode(nb); renderMermaid(nb);
  // TOC
  const tocItems=n.toc; const tocEl=$(".ntoc",main);
  tocEl.innerHTML=`<div class="tt">On this page</div>`+tocItems.map(([l,id,tx])=>`<a href="${noteHref(path,id)}" class="l${l}" data-id="${esc(id)}"><span class="ck">${l===2?"":""}</span><span>${esc(tx)}</span></a>`).join("");
  $(".mtoc",main).innerHTML=tocItems.length?`<select aria-label="Jump to section"><option value="">Jump to section…</option>${tocItems.filter(x=>x[0]===2).map(([l,id,tx])=>`<option value="${esc(id)}">${esc(tx)}</option>`).join("")}</select>`:"";
  const ms=$(".mtoc select",main); if(ms) ms.onchange=()=>{ if(ms.value) location.hash=noteHref(path,ms.value); };
  refreshRead(path);
  main.onclick=e=>{const a=e.target.closest("[data-act]"), tg=e.target.closest(".tog"), rb=e.target.closest(".readbtn[data-sid]");
    if(tg){tg.closest(".sec").classList.toggle("closed"); return;}
    if(rb){const set=new Set(S.read[path]||[]); set.has(rb.dataset.sid)?set.delete(rb.dataset.sid):set.add(rb.dataset.sid); S.read[path]=[...set]; save(); refreshRead(path); renderRail(tid);
      if(set.has(rb.dataset.sid)){const sec=rb.closest(".sec"); const nx=sec.nextElementSibling; if(nx&&nx.classList.contains("sec")) {/* keep reader in flow */}} return;}
    if(!a) return;
    if(a.dataset.act==="collapse") $$(".sec",nb).forEach(s=>s.classList.add("closed"));
    if(a.dataset.act==="expand") $$(".sec",nb).forEach(s=>s.classList.remove("closed"));
    if(a.dataset.act==="whole"){S.done[path]=!S.done[path]; if(!S.done[path]) delete S.done[path]; save(); refreshRead(path); renderRail(tid);} };
  // scrollspy
  if(tocObserver) tocObserver.disconnect();
  if("IntersectionObserver" in window){ tocObserver=new IntersectionObserver(es=>{es.forEach(e=>{ if(e.isIntersecting){ $$(".ntoc a",main).forEach(a=>a.classList.toggle("on",a.dataset.id===e.target.id)); const id=e.target.id; S.last={p:path,a:id}; save(); }});},{rootMargin:"-20% 0px -70% 0px"});
    $$("h2[id],h3[id]",nb).forEach(h=>tocObserver.observe(h)); }
  S.last={p:path,a:anchor||""}; save();
  if(anchor) requestAnimationFrame(()=>scrollToAnchor(anchor)); else window.scrollTo(0,0);
}
function refreshRead(path){const m=NOTE_META[path], set=new Set(S.read[path]||[]);
  $$(".readbtn[data-sid]",main).forEach(b=>{const on=set.has(b.dataset.sid); b.classList.toggle("on",on); b.textContent=on?"✓ Read":"Mark read";});
  $$(".ntoc a.l2",main).forEach(a=>{$(".ck",a).textContent=set.has(a.dataset.id)?"✓":"";});
  const f=noteFrac(path); const b=$(".bars",main); if(b) b.innerHTML=bar("Read",f,Math.round(f*100)+"%",true);
  const w=$('[data-act="whole"]',main); if(w){w.classList.toggle("on",!!S.done[path]); w.textContent=S.done[path]?"✓ Note read":"Mark note as read";}}
function scrollToAnchor(a){ if(!a){window.scrollTo(0,0);return;} const el=document.getElementById(a); if(!el) return;
  const sec=el.closest(".sec"); if(sec) sec.classList.remove("closed"); el.scrollIntoView(); el.classList.remove("hl-flash"); void el.offsetWidth; el.classList.add("hl-flash");}

/* ---------- search ---------- */
let INDEX=null, indexing=null;
function strip(h){return h.replace(/<(script|style)[\s\S]*?<\/\1>/g," ").replace(/<[^>]+>/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,"\"").replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ");}
function buildIndex(){ if(indexing) return indexing;
  indexing=Promise.all(Object.keys(MAN).map(loadTrack)).then(()=>{INDEX=[];
    for(const [tid,items] of Object.entries(NOTES)) items.forEach(n=>{
      const re=/<h([23]) id="([^"]*)">([\s\S]*?)<\/h\1>/g; let last=0, cur={id:"",title:n.t}, m;
      const push=(end)=>{const text=strip(n.h.slice(last,end)); if(text.trim()) INDEX.push({p:n.p,t:n.t,tid,id:cur.id,st:cur.title,text,lt:text.toLowerCase(),ls:(cur.title+" "+n.t).toLowerCase()});};
      while((m=re.exec(n.h))){push(m.index); last=m.index; cur={id:m[2],title:strip(m[3]).trim()};}
      push(n.h.length);});}); return indexing;}
const qEl=$("#app-q"), rEl=$("#app-results"); let sel=-1, timer=null;
qEl.addEventListener("input",()=>{clearTimeout(timer); timer=setTimeout(runSearch,160);});
qEl.addEventListener("focus",()=>{ if(qEl.value.trim().length>1) runSearch(); buildIndex(); });
async function runSearch(){const q=qEl.value.trim().toLowerCase(); if(q.length<2){rEl.hidden=true;return;}
  rEl.hidden=false; if(!INDEX){rEl.innerHTML=`<div class="rmsg">Indexing ${Object.values(MAN).flat().length} notes…</div>`; await buildIndex();}
  const terms=q.split(/\s+/).filter(Boolean);
  const hits=[]; for(const e of INDEX){ if(!terms.every(t=>e.lt.includes(t)||e.ls.includes(t))) continue;
    let score=0; for(const t of terms){ let c=0,i=-1; while((i=e.lt.indexOf(t,i+1))>-1&&c<50) c++; score+=c; if(e.ls.includes(t)) score+=25; if(e.st.toLowerCase().includes(t)) score+=15; }
    hits.push([score,e]); }
  hits.sort((a,b)=>b[0]-a[0]); const top=hits.slice(0,40); sel=-1;
  if(!top.length){rEl.innerHTML=`<div class="rmsg">No matches for “${esc(qEl.value)}”. Try fewer or shorter words.</div>`;return;}
  const mark=s=>{let h=esc(s); terms.forEach(t=>{h=h.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"),m=>`<mark>${m}</mark>`);}); return h;};
  rEl.innerHTML=`<div class="rmsg" style="padding:4px 10px">${hits.length} matching sections${hits.length>40?", showing 40":""}</div>`+top.map(([s,e])=>{
    const i=Math.max(0,e.lt.indexOf(terms[0])-60); const snip=(i>0?"…":"")+e.text.slice(i,i+170)+"…";
    return `<a href="${noteHref(e.p,e.id)}"><div class="rt">${mark(e.st||e.t)}</div><div class="rp">${esc(T[e.tid].title)} · ${esc(e.t)}</div><div class="rs">${mark(snip)}</div></a>`;}).join("");}
rEl.addEventListener("click",e=>{ if(e.target.closest("a")){rEl.hidden=true; qEl.blur();} });
document.addEventListener("click",e=>{ if(!e.target.closest(".search")) rEl.hidden=true; });
qEl.addEventListener("keydown",e=>{const items=$$("a",rEl); if(e.key==="ArrowDown"||e.key==="ArrowUp"){ if(!items.length) return; e.preventDefault(); sel=(sel+(e.key==="ArrowDown"?1:-1)+items.length)%items.length; items.forEach((a,i)=>a.classList.toggle("on",i===sel)); items[sel].scrollIntoView({block:"nearest"});}
  if(e.key==="Enter"&&items.length){ (items[sel>=0?sel:0]).click(); location.hash=(items[sel>=0?sel:0]).getAttribute("href"); }
  if(e.key==="Escape"){rEl.hidden=true; qEl.blur();}});
document.addEventListener("keydown",e=>{ if(e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault(); qEl.focus();} });

/* ---------- router ---------- */
function route(){const h=location.hash||"#/"; rEl.hidden=true; $("#app-rail").classList.remove("open");
  if(h.startsWith("#/n/")){const rest=h.slice(4), at=rest.lastIndexOf("@"); const p=decodeURIComponent(at>=0?rest.slice(0,at):rest), a=at>=0?decodeURIComponent(rest.slice(at+1)):""; viewNote(p,a); return;}
  main.dataset.note="";
  if(h.startsWith("#/t/")){const [tid,sec]=h.slice(4).split("@"); viewTrack(tid); if(sec){const el=document.getElementById(sec); if(el) el.scrollIntoView();} else window.scrollTo(0,0); return;}
  viewHome();}
window.addEventListener("hashchange",route); route();
})();
