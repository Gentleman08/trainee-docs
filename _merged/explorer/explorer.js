(function(){
"use strict";
const TRACKS=window.TRACKS, MAN=window.MANIFEST, SC=window.SCENARIOS;
const T=Object.fromEntries(TRACKS.map(t=>[t.id,t]));
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
const enc=p=>encodeURI(p).replace(/#/g,"%23").replace(/@/g,"%40");
const mins=w=>Math.max(1,Math.round(w/220));
const GROUPS=[...new Set(TRACKS.map(t=>t.group))];
const NOTE_META={}, TRACK_OF={};
for(const [tid,l] of Object.entries(MAN)) l.forEach(n=>{NOTE_META[n.p]=n; TRACK_OF[n.p]=tid;});

/* ---------- persistent state ---------- */
const KEY="devops-explorer-v1";
let S={read:{},done:{},quiz:{},proj:{},scen:{},theme:"dark",group:"All"};
try{const x=JSON.parse(localStorage.getItem(KEY)||"null"); if(x) S=Object.assign(S,x);}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
function setTheme(){document.documentElement.setAttribute("data-theme",S.theme); $("#x-theme").textContent=S.theme==="dark"?"☀":"☾";}
$("#x-theme").onclick=()=>{S.theme=S.theme==="dark"?"light":"dark"; save(); setTheme(); if(cur.tab==="map") drawMap(true); if(cur.tab==="seq") drawSeq();};
setTheme();

/* ---------- view state ---------- */
const cur={topic:null,si:0,step:-1,tab:"map",note:null,anchor:"",sel:null,playing:false,speed:1,open:new Set()};
let token=0;
const scen=()=> (SC[cur.topic]||[])[cur.si];
const PALETTE=["#3B7BFF","#22C38E","#F2B04D","#A78BFA","#F472B6","#2DD4BF","#FB923C","#94A3B8","#E879F9","#84CC16"];
function typeColors(sc){const m={}; let i=0; sc.steps.forEach(st=>(st.m||[]).forEach(x=>{if(!(x[2] in m)) m[x[2]]=PALETTE[i++%PALETTE.length];})); return m;}

/* ---------- topic list ---------- */
function topicProgress(tid){const list=SC[tid]||[]; const d=list.filter(s=>S.scen[tid+"/"+s.id]).length; return {d,n:list.length};}
function renderGroups(){
  const g=["All",...GROUPS]; $("#x-groups").innerHTML=g.map(x=>{const n=x==="All"?TRACKS.length:TRACKS.filter(t=>t.group===x).length;
    return `<button type="button" class="chip${S.group===x?" on":""}" data-g="${esc(x)}">${esc(x)}<sup>${n}</sup></button>`;}).join("");
  $$("#x-groups .chip").forEach(b=>b.onclick=()=>{S.group=b.dataset.g; save(); renderGroups(); renderTopics();});}
function renderTopics(){
  const list=TRACKS.filter(t=>S.group==="All"||t.group===S.group);
  const totalSc=Object.values(SC).reduce((a,l)=>a+l.length,0);
  $("#x-count").textContent=`${TRACKS.length} topics · ${totalSc} flows`;
  $("#x-topics").innerHTML=list.map(t=>{const sl=SC[t.id]||[], pr=topicProgress(t.id), open=cur.open.has(t.id)||cur.topic===t.id;
    let h=`<div class="topic${cur.topic===t.id?" on":""}${pr.n&&pr.d===pr.n?" done":pr.d?" part":""}" data-t="${t.id}"><button type="button" data-open="${t.id}"><span class="dot"></span><span><span class="tt">${esc(t.title)}</span><span class="ts">${esc(t.blurb)}</span></span><span class="cnt">${sl.length?sl.length+" flows":""} ${open?"▾":"›"}</span></button>`;
    if(open){h+=`<div class="scens">`;
      if(!sl.length) h+=`<div class="empty" style="padding:4px 12px 4px 32px;font-size:11px">This is a practice collection: open Notes to work through the sheets and tick them off.</div>`;
      sl.forEach((s,i)=>{const on=cur.topic===t.id&&cur.si===i&&(cur.tab==="map"||cur.tab==="seq");
        h+=`<div class="scen${on?" on":""}"><button type="button" data-go="#/t/${t.id}/${i}">${esc(s.title)}${S.scen[t.id+"/"+s.id]?'<span class="ok">✓</span>':""}</button>`;
        if(on){h+=`<ol class="steps">`+s.steps.map((st,k)=>`<li class="${k===cur.step?"on":k<cur.step?"past":""}"><button type="button" data-go="#/t/${t.id}/${i}/${k}"><span class="n">${k+1}</span><span><span class="st">${esc(st.t)}</span><span class="ss">${esc(st.s||"")}</span></span></button></li>`).join("")+`</ol>`;}
        h+=`</div>`;});
      h+=`<div class="subtabs"><button type="button" data-go="#/t/${t.id}/notes">Notes (${(MAN[t.id]||[]).length})</button>${t.quiz.length?`<button type="button" data-go="#/t/${t.id}/quiz">Quiz (${t.quiz.length})</button>`:""}${t.projects.length?`<button type="button" data-go="#/t/${t.id}/proj">Projects (${t.projects.length})</button>`:""}</div></div>`;}
    return h+`</div>`;}).join("");
  const on=$("#x-topics .topic.on"); if(on&&!isVisible(on)) on.scrollIntoView({block:"nearest"});
}
function isVisible(el){const r=el.getBoundingClientRect(), p=$("#x-topics").getBoundingClientRect(); return r.top>=p.top&&r.bottom<=p.bottom;}
$("#x-topics").addEventListener("click",e=>{const g=e.target.closest("[data-go]"); if(g){location.hash=g.dataset.go; return;}
  const o=e.target.closest("[data-open]"); if(o){const id=o.dataset.open; if(cur.open.has(id)&&cur.topic!==id) cur.open.delete(id); else if(cur.topic===id){ cur.open.has(id)?cur.open.delete(id):cur.open.add(id);} else { location.hash="#/t/"+id; } renderTopics();}});

/* ---------- centre tabs ---------- */
function renderTabs(){const t=T[cur.topic], has=!!scen();
  const b=(id,l,dis)=>`<button type="button" data-tab="${id}" class="${cur.tab===id?"on":""}" ${dis?"disabled":""}>${l}</button>`;
  $("#x-ctabs").innerHTML=b("map","◇ Map",!has)+b("seq","⇄ Sequence",!has)+`<span class="sep"></span>`+b("notes","Notes")+(t.quiz.length?b("quiz","Quiz"):"")+(t.projects.length?b("proj","Projects"):"");
  $$("#x-ctabs [data-tab]").forEach(x=>x.onclick=()=>{const tab=x.dataset.tab; if(tab==="map"||tab==="seq"){cur.tab=tab; location.hash=`#/t/${cur.topic}/${cur.si}${cur.step>=0?"/"+cur.step:""}`; if(location.hash===lastHash) show();} else location.hash=`#/t/${cur.topic}/${tab}`;});}

/* ---------- isometric drawing ---------- */
const C30=0.866;
const P=(u,v,z)=>[(u-v)*C30,(u+v)*0.5-z];
const pts=a=>a.map(p=>p.map(n=>n.toFixed(1)).join(",")).join(" ");
function box(a,b,h,cls=""){const u0=-a/2,v0=-b/2,u1=a/2,v1=b/2;
  const top=[P(u0,v0,h),P(u1,v0,h),P(u1,v1,h),P(u0,v1,h)], left=[P(u0,v1,h),P(u1,v1,h),P(u1,v1,0),P(u0,v1,0)], right=[P(u1,v0,h),P(u1,v1,h),P(u1,v1,0),P(u1,v0,0)];
  return `<polygon class="l ${cls}" points="${pts(left)}"/><polygon class="r ${cls}" points="${pts(right)}"/><polygon class="top ${cls}" points="${pts(top)}"/>`;}
function stripes(a,b,h,n){let s=""; for(let i=1;i<=n;i++){const z=h*i/(n+1); const p1=P(-a/2,b/2,z),p2=P(a/2,b/2,z); s+=`<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" class="gl" stroke-opacity=".7"/>`;} return s;}
const GL={server:"",dns:"DNS",router:"",k8s:"K8S",container:"CTR",repo:"GIT",pipeline:"CI",registry:"REG",firewall:"",lb:"LB",db:"DB",disk:"",proc:"",kernel:"KRN",switch:"",bucket:"S3",vault:"KEY",func:"λ",user:"",cloud:"",laptop:"",dc:"AD"};
function nodeSVG(n){const k=n.k||"server"; let g="", h=40, label=n.g!=null?n.g:(GL[k]||"");
  switch(k){
    case "laptop":{ const scr=[P(-32,-22,8),P(32,-22,8),P(32,-22,52),P(-32,-22,52)];
      g=`<polygon class="top" points="${pts(scr)}"/>`+box(66,46,7)+`<polyline class="gl" points="${pts([P(-22,-22,20),P(14,-22,20)])}"/><polyline class="gl" points="${pts([P(-22,-22,30),P(22,-22,30)])}"/><polyline class="gl" points="${pts([P(-22,-22,40),P(6,-22,40)])}"/>`; h=52; label=""; break;}
    case "cloud": g=`<path class="top" d="M-46 6c-14 0-20-18-6-24 0-16 22-22 30-10 8-16 36-14 38 4 16 0 22 22 6 30z"/><circle class="gl" cx="0" cy="-6" r="10"/><path class="gl" d="M-10 -6h20M0 -16c-6 6-6 14 0 20M0 -16c6 6 6 14 0 20"/>`; h=24; label=""; break;
    case "user": g=`<ellipse class="r" cx="0" cy="2" rx="22" ry="11"/><path class="top" d="M-16 -4c0-16 32-16 32 0z"/><circle class="top" cx="0" cy="-26" r="10"/>`; h=36; label=""; break;
    case "db": g=`<path class="l" d="M-26 -40v34a26 13 0 0 0 52 0v-34"/><ellipse class="top" cx="0" cy="-40" rx="26" ry="13"/><path class="gl" d="M-26 -26a26 13 0 0 0 52 0M-26 -14a26 13 0 0 0 52 0"/>`; h=52; break;
    case "router": g=box(60,44,18)+`<line class="gl" x1="14" y1="-26" x2="18" y2="-52"/><circle class="top" cx="18" cy="-54" r="3"/>`; h=30; label=""; break;
    case "switch": g=box(76,40,12)+[...Array(6)].map((_,i)=>{const p=P(-30+i*12,20,6);return `<rect class="top" x="${p[0]-3}" y="${p[1]-3}" width="5" height="4"/>`}).join(""); h=20; break;
    case "disk": g=box(56,56,12); h=18; break;
    case "proc": g=box(38,38,22); h=28; break;
    case "kernel": g=box(58,58,22); h=30; break;
    case "firewall": g=box(60,26,46)+stripes(60,26,46,3); h=50; label=""; break;
    case "container": g=box(46,46,34)+stripes(46,46,34,2); h=40; break;
    case "k8s": g=box(66,66,34)+`<circle class="gl" cx="0" cy="-34" r="11"/>`; h=40; label=""; break;
    case "pipeline": g=box(58,58,22); h=28; break;
    case "registry": case "bucket": g=box(56,56,42)+stripes(56,56,42,2); h=48; break;
    case "repo": g=box(50,50,30); h=36; break;
    case "lb": g=box(60,44,20); h=26; break;
    case "func": g=box(42,42,28); h=34; break;
    case "vault": g=box(46,46,40); h=46; break;
    case "dc": case "dns": case "server": default: g=box(48,48,66)+stripes(48,48,66,3); h=70;
  }
  const tp=P(0,0,h); const gt=label?`<text class="gt" x="${tp[0]}" y="${tp[1]+4}" text-anchor="middle">${esc(label)}</text>`:"";
  return {g:g+gt,h};}

/* ---------- map ---------- */
const VW=1000, VH=560;
const pos=p=>[40+p[0]*9.2, 60+p[1]*4.6];
function drawMap(keep){
  const sc=scen(); const cv=$("#x-canvas"); if(!sc){return;}
  const used=new Set(); const active=new Set(); const edges=new Map();
  sc.steps.forEach((st,k)=>(st.m||[]).forEach(m=>{const key=[m[0],m[1]].sort().join("|"); edges.set(key,[m[0],m[1]]); if(k<=cur.step){used.add(m[0]);used.add(m[1]);}}));
  const st=sc.steps[cur.step]; if(st){(st.m||[]).forEach(m=>{active.add(m[0]);active.add(m[1]);}); (st.a||[]).forEach(x=>active.add(x));}
  if(cur.step<0) Object.keys(sc.nodes).forEach(k=>used.add(k));
  if(st&&!(st.m||[]).length&&st.a) st.a.forEach(x=>used.add(x));
  let svg=`<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet" aria-label="${esc(sc.title)} network map" role="img"><g id="x-edges">`;
  for(const [key,[a,b]] of edges){ if(!sc.nodes[a]||!sc.nodes[b]) continue; const [x1,y1]=pos(sc.nodes[a].p),[x2,y2]=pos(sc.nodes[b].p);
    const on=st&&(st.m||[]).some(m=>[m[0],m[1]].sort().join("|")===key);
    svg+=`<line class="edge${on?" on":""}" data-e="${key}" x1="${x1}" y1="${y1-14}" x2="${x2}" y2="${y2-14}"/>`;}
  svg+=`</g><g id="x-nodes">`;
  for(const [id,n] of Object.entries(sc.nodes)){const [x,y]=pos(n.p); const d=nodeSVG(n); const act=active.has(id), dim=!(used.has(id)||active.has(id));
    svg+=`<g class="nd${act?" act":""}${dim?" dim":""}" transform="translate(${x},${y})">${act?`<ellipse class="halo" cx="0" cy="0" rx="62" ry="30"/>`:""}${d.g}<text class="lb" x="0" y="46" text-anchor="middle">${esc(n.l)}</text>${n.s?`<text class="sb" x="0" y="60" text-anchor="middle">${esc(n.s)}</text>`:""}</g>`;}
  svg+=`</g><g id="x-pkts"></g></svg>`;
  cv.innerHTML=`<div class="view">${svg}</div>`;
}
function animatePacket(m,color,dur,tk){return new Promise(res=>{
  const sc=scen(); const a=sc.nodes[m[0]], b=sc.nodes[m[1]], g=$("#x-pkts"); if(!a||!b||!g||cur.tab!=="map"){setTimeout(res,cur.tab==="seq"?dur*0.6:0);return;}
  const [x1,y1]=pos(a.p),[x2,y2]=pos(b.p); const label=m[2]; const w=Math.max(34,label.length*7+14);
  const el=document.createElementNS("http://www.w3.org/2000/svg","g"); el.setAttribute("class","pkt");
  el.innerHTML=`<rect x="${-w/2}" y="-10" width="${w}" height="20" rx="5" fill="${color}"/><text x="0" y="4" text-anchor="middle">${esc(label)}</text>`; g.appendChild(el);
  const key=[m[0],m[1]].sort().join("|"); $$("#x-edges .edge").forEach(e=>e.classList.toggle("on",e.dataset.e===key));
  if(m[0]===m[1]){el.setAttribute("transform",`translate(${x1},${y1-80})`); setTimeout(()=>{el.remove();res();},dur*0.7); return;}
  const t0=performance.now();
  (function frame(t){ if(tk!==token){el.remove();return res();} const k=Math.min(1,(t-t0)/dur); const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    el.setAttribute("transform",`translate(${x1+(x2-x1)*e},${y1-14+(y2-y1)*e})`);
    if(k<1) requestAnimationFrame(frame); else {el.remove(); res();}})(t0);
});}

/* ---------- sequence ---------- */
function drawSeq(){const sc=scen(); if(!sc) return; const ids=Object.keys(sc.nodes); const colors=typeColors(sc);
  const colW=VW/ids.length, X=i=>colW*i+colW/2; const rows=[];
  sc.steps.forEach((st,k)=>{ if(k>cur.step) return; rows.push({div:k,t:st.t}); (st.m||[]).forEach(m=>rows.push({m,k}));});
  let y=78; let body="";
  rows.forEach(r=>{ if(r.div!=null){ body+=`<g class="div"><line x1="8" x2="${VW-8}" y1="${y}" y2="${y}"/><text x="12" y="${y+15}">STEP ${r.div+1} · ${esc(r.t.toUpperCase())}</text></g>`; y+=30; return;}
    const m=r.m, a=ids.indexOf(m[0]), b=ids.indexOf(m[1]); const c=colors[m[2]]; const old=r.k<cur.step;
    if(a===b){ body+=`<g class="msg${old?" old":""}"><path d="M${X(a)} ${y-6}h34v14h-34" fill="none" stroke="${c}" stroke-width="1.6" marker-end="url(#ah)"/><text x="${X(a)+40}" y="${y+4}" fill="${c}">${esc(m[2])} ${esc(m[3])}</text></g>`; }
    else { const x1=X(a),x2=X(b); body+=`<g class="msg${old?" old":""}"><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${c}" marker-end="url(#ah)" style="color:${c}"/><text x="${(x1+x2)/2}" y="${y-5}" text-anchor="middle" fill="${c}">${esc(m[2])} · ${esc(m[3].length>46?m[3].slice(0,44)+"…":m[3])}</text></g>`; }
    y+=32;});
  const H=Math.max(VH,y+30);
  let svg=`<svg class="seq" viewBox="0 0 ${VW} ${H}" style="height:auto"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="context-stroke"/></marker></defs>`;
  ids.forEach((id,i)=>{svg+=`<line class="life" x1="${X(i)}" x2="${X(i)}" y1="56" y2="${H-10}"/>`;});
  svg+=body+`</svg>`;
  const head=`<div class="seqhead" style="grid-template-columns:repeat(${ids.length},1fr)">${ids.map(id=>`<div><b>${esc(sc.nodes[id].l)}</b><span>${esc(sc.nodes[id].s||"")}</span></div>`).join("")}</div>`;
  $("#x-canvas").innerHTML=`<div class="view" style="overflow:auto;top:50px" id="x-seqwrap">${head}${cur.step<0?`<div class="coming"><span><b>${esc(sc.title)}</b>Press PLAY or STEP to draw the message sequence.</span></div>`:`<div style="margin-top:-56px">${svg}</div>`}</div>`;
  const w=$("#x-seqwrap"); if(w) w.scrollTop=w.scrollHeight;}

/* ---------- log ---------- */
let logRows=[];
const who=(nd,id)=>!nd?id:(nd.s&&/^[\w.:\/-]*\d+\.\d+[\w.:\/-]*$/.test(nd.s.split(" ")[0])?nd.s.split(" ")[0]:nd.l);
function rebuildLog(){const sc=scen(); logRows=[]; if(!sc) return renderLog(); let t=0;
  sc.steps.forEach((st,k)=>{ if(k>cur.step) return; (st.m||[]).forEach(m=>{t+=(m[6]!=null?m[6]:12); logRows.push({m,k,t});});}); renderLog();}
function renderLog(newFrom){const sc=scen(); const colors=sc?typeColors(sc):{};
  $("#x-legend").innerHTML=Object.entries(colors).slice(0,7).map(([k,c])=>`<span style="--c:${c}">${esc(k)}</span>`).join("");
  const tb=$("#x-log");
  if(!logRows.length){tb.innerHTML=`<tr><td colspan="7" class="empty">${sc?"Nothing yet. Press PLAY or STEP.":"Pick a flow on the left."}</td></tr>`; return;}
  tb.innerHTML=logRows.map((r,i)=>{const m=r.m, n=sc.nodes; return `<tr data-i="${i}" class="${i===cur.sel?"sel":""}${newFrom!=null&&i>=newFrom?" new":""}"><td><span class="pnum" style="--c:${colors[m[2]]}">${i+1}</span></td><td>${(r.t/1000).toFixed(3)}s</td><td>${esc(who(n[m[0]],m[0]))}</td><td>${esc(who(n[m[1]],m[1]))}</td><td>${esc(m[2])}</td><td class="info">${esc(m[3])}</td><td>${esc(m[4]||"")}</td></tr>`;}).join("");
  const sc2=tb.closest(".scroll"); sc2.scrollTop=sc2.scrollHeight;}
$("#x-log").addEventListener("click",e=>{const tr=e.target.closest("tr[data-i]"); if(!tr) return; cur.sel=+tr.dataset.i; $$("#x-log tr").forEach(x=>x.classList.toggle("sel",x===tr)); renderRight();});

/* ---------- right panel ---------- */
function kv(rows){return rows&&rows.length?`<div class="kv">${rows.map(([k,v])=>`<div>${esc(k)}</div><div>${esc(v)}</div>`).join("")}</div>`:"";}
function renderRight(){
  const t=T[cur.topic], sc=scen(), R=$("#x-right");
  if(cur.tab==="notes"&&cur.note){ $("#x-rtitle").textContent="On this page"; $("#x-rsub").textContent=""; R.innerHTML=`<div class="toc" id="x-toc"></div>`; buildToc(); return; }
  if(cur.tab==="notes"||cur.tab==="quiz"||cur.tab==="proj"||!sc){
    $("#x-rtitle").textContent="Topic"; $("#x-rsub").textContent=t.group;
    const pr=topicProgress(t.id), notes=MAN[t.id]||[], read=notes.length?notes.reduce((a,n)=>a+noteFrac(n.p),0)/notes.length:0;
    const qr=t.quiz.filter((q,i)=>S.quiz[t.id+"-"+i]===q.a).length; let pd=0; t.projects.forEach((p,pi)=>{if(p.steps.every((s,si)=>S.proj[`${t.id}-${pi}-${si}`])) pd++;});
    R.innerHTML=`<div class="rbody"><div class="eyebrow">${esc(t.group)}</div><div class="rtitle">${esc(t.title)}</div><p class="rtext">${esc(t.blurb)}</p></div>${kv([["Flows",pr.n?`${pr.d} / ${pr.n} completed`:"coming next"],["Notes",`${notes.length} · ${Math.round(read*100)}% read`],["Quiz",t.quiz.length?`${qr} / ${t.quiz.length} correct`:"none"],["Projects",t.projects.length?`${pd} / ${t.projects.length} done`:"none"],["Practice",t.practice.length?`${t.practice.length} sheets`:"none"]])}`+
      (t.practice.length?`<div class="rlinks"><span class="eyebrow">Practice sheets</span>${t.practice.map(p=>NOTE_META[p]?`<a href="#/t/${TRACK_OF[p]}/notes/${enc(p)}">${esc(NOTE_META[p].t)}</a>`:"").join("")}</div>`:"")+
      ((t.extra||[]).length?`<div class="rlinks"><span class="eyebrow">Extras</span>${t.extra.map(([l,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join("")}</div>`:"");
    return;}
  if(cur.sel!=null&&logRows[cur.sel]){const r=logRows[cur.sel], m=r.m, n=sc.nodes;
    $("#x-rtitle").textContent="Message details"; $("#x-rsub").textContent="#"+(cur.sel+1);
    R.innerHTML=`<div class="rbody"><div class="eyebrow">Step ${r.k+1} · ${esc(sc.steps[r.k].t)}</div><div class="rtitle">${esc(m[2])}</div><p class="rtext">${esc(m[3])}</p><button type="button" class="readbtn" id="x-back2">‹ Back to step</button></div>`+
      kv([["From",`${n[m[0]].l}${n[m[0]].s?" ("+n[m[0]].s+")":""}`],["To",`${n[m[1]].l}${n[m[1]].s?" ("+n[m[1]].s+")":""}`],["Time",(r.t/1000).toFixed(3)+"s"],...(m[4]?[["Size",m[4]]]:[]),...(m[5]||[])]);
    $("#x-back2").onclick=()=>{cur.sel=null; $$("#x-log tr").forEach(x=>x.classList.remove("sel")); renderRight();}; return;}
  if(cur.step<0){ $("#x-rtitle").textContent="Flow overview"; $("#x-rsub").textContent=`${sc.steps.length} steps`;
    R.innerHTML=`<div class="rbody"><div class="eyebrow">${esc(t.title)}${S.scen[t.id+"/"+sc.id]?' · <span class="badge">COMPLETED</span>':""}</div><div class="rtitle">${esc(sc.title)}</div><div class="rsub">${esc(sc.sub||"")}</div><p class="rtext">${esc(sc.overview)}</p></div>${kv(sc.props)}`+
      ((sc.notes||[]).length?`<div class="rlinks"><span class="eyebrow">Read more in your notes</span>${sc.notes.map(p=>{const [pp,a]=p.split("@"); return NOTE_META[pp]?`<a href="#/t/${TRACK_OF[pp]}/notes/${enc(pp)}${a?"@"+encodeURIComponent(a):""}">${esc(NOTE_META[pp].t)}${a?" §":""}</a>`:"";}).join("")}</div>`:""); return;}
  const st=sc.steps[cur.step]; $("#x-rtitle").textContent="Step details"; $("#x-rsub").textContent="";
  R.innerHTML=`<div class="rbody"><div class="eyebrow">Step ${cur.step+1} of ${sc.steps.length}</div><div class="rtitle">${esc(st.t.toUpperCase())}</div><div class="rsub">${esc(st.s||"")}</div><p class="rtext">${esc(st.d)}</p></div>${kv(st.f)}`+
    (st.tip?`<div class="rbody"><div class="eyebrow" style="color:var(--warn)">DevOps gotcha</div><p class="rtext" style="margin-top:4px">${esc(st.tip)}</p></div>`:"")+
    `<div class="rbody" style="padding-top:0"><button type="button" class="readbtn" id="x-ov">‹ Overview</button></div>`;
  $("#x-ov").onclick=()=>{location.hash=`#/t/${cur.topic}/${cur.si}`;};}

/* ---------- playback ---------- */
function stepDur(){return 950/cur.speed;}
async function playStep(k){ // animate messages of step k (state already at k-1)
  const sc=scen(); const tk=++token; cur.step=k; cur.sel=null; const colors=typeColors(sc);
  if(cur.tab==="map") drawMap(); if(cur.tab==="seq") drawSeq(); renderTopics(); renderRight(); updateCtrls();
  const base=logRows.length; let t=logRows.length?logRows[logRows.length-1].t:0;
  for(const m of (sc.steps[k].m||[])){ await animatePacket(m,colors[m[2]],stepDur(),tk); if(tk!==token) return false;
    t+=(m[6]!=null?m[6]:12); logRows.push({m,k,t}); renderLog(logRows.length-1);}
  if(k===sc.steps.length-1){S.scen[cur.topic+"/"+sc.id]=true; save(); renderTopics();}
  history.replaceState(null,"",`#/t/${cur.topic}/${cur.si}/${k}`); lastHash=location.hash;
  if(!(sc.steps[k].m||[]).length) await new Promise(r=>setTimeout(r,stepDur()*0.8));
  return tk===token;}
async function play(){const sc=scen(); if(!sc) return; if(cur.playing){stop();return;}
  if(cur.step>=sc.steps.length-1){cur.step=-1; rebuildLog();}
  cur.playing=true; updateCtrls();
  while(cur.playing&&cur.step<sc.steps.length-1){ const ok=await playStep(cur.step+1); if(!ok) break; await new Promise(r=>setTimeout(r,500/cur.speed)); }
  cur.playing=false; updateCtrls();}
function stop(){cur.playing=false; token++; updateCtrls(); if(cur.tab==="map") drawMap(); rebuildLog();}
function updateCtrls(){const sc=scen(), dis=!sc||!(cur.tab==="map"||cur.tab==="seq");
  $("#x-play").textContent=cur.playing?"❚❚ PAUSE":(sc&&cur.step>=sc.steps.length-1?"↺ REPLAY":"▶ PLAY");
  ["#x-play","#x-step","#x-back","#x-reset","#x-speed"].forEach(s=>$(s).disabled=dis);
  if(!dis){$("#x-back").disabled=cur.step<0; $("#x-step").disabled=cur.step>=sc.steps.length-1;}}
$("#x-play").onclick=play;
$("#x-step").onclick=()=>{const sc=scen(); if(!sc||cur.step>=sc.steps.length-1) return; cur.playing=false; token++; rebuildLog(); playStep(cur.step+1);};
$("#x-back").onclick=()=>{cur.playing=false; token++; location.hash=`#/t/${cur.topic}/${cur.si}${cur.step>0?"/"+(cur.step-1):""}`;};
$("#x-reset").onclick=()=>{cur.playing=false; token++; location.hash=`#/t/${cur.topic}/${cur.si}`; if(location.hash===lastHash) show();};
$("#x-speed").onclick=()=>{cur.speed=cur.speed===1?2:cur.speed===2?0.5:1; $("#x-speed").textContent=cur.speed+"×";};
document.addEventListener("keydown",e=>{ if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if(e.key==="/"){e.preventDefault(); $("#x-q").focus(); return;}
  if(!(cur.tab==="map"||cur.tab==="seq")) return;
  if(e.key===" "){e.preventDefault(); play();} if(e.key==="ArrowRight"){e.preventDefault(); $("#x-step").click();} if(e.key==="ArrowLeft"){e.preventDefault(); $("#x-back").click();}});

/* ---------- notes ---------- */
const NOTES={}, BY_PATH={}, waiting={};
window.NB={load(tid,items){NOTES[tid]=items; items.forEach(n=>BY_PATH[n.p]=n); (waiting[tid]||[]).forEach(f=>f()); delete waiting[tid];}};
function loadTrack(tid){ if(NOTES[tid]) return Promise.resolve(); return new Promise((res,rej)=>{(waiting[tid]=waiting[tid]||[]).push(res);
  if(!document.querySelector(`script[data-t="${tid}"]`)){const s=document.createElement("script"); s.src="notes/"+tid+".js"; s.dataset.t=tid; s.onerror=()=>rej(new Error("notes/"+tid+".js not found")); document.head.appendChild(s);}});}
function noteFrac(p){const m=NOTE_META[p]; if(!m||!m.s.length) return S.done[p]?1:0; return (S.read[p]||[]).filter(id=>m.s.some(s=>s[0]===id)).length/m.s.length;}
function reader(html){$("#x-canvas").innerHTML=`<div class="reader" id="x-reader">${html}</div>`; return $("#x-reader");}
function showNotesList(){const t=T[cur.topic], list=MAN[t.id]||[];
  reader(`<div class="eyebrow">${esc(t.title)} · notes</div><h2 style="font-size:20px;margin:6px 0 14px">${list.length} notes, ${mins(list.reduce((a,n)=>a+n.w,0))} min of reading</h2><div class="nlist">${list.map(n=>{const f=noteFrac(n.p);
    return `<a href="#/t/${t.id}/notes/${enc(n.p)}"><span style="font-family:var(--f-read);font-weight:600;font-size:14px">${esc(n.t)}</span><span class="mini"><i style="width:${f*100}%"></i></span><small>${esc(n.p)} · ${mins(n.w)} min · ${n.s.length} sections</small></a>`;}).join("")}</div>`+
    (t.practice.length?`<h3 style="margin:22px 0 8px;font-size:14px">Practice for this topic</h3><div class="nlist">${t.practice.map(p=>NOTE_META[p]?`<a href="#/t/${TRACK_OF[p]}/notes/${enc(p)}"><span style="font-family:var(--f-read);font-weight:600">${esc(NOTE_META[p].t)}</span><span class="mini"><i style="width:${noteFrac(p)*100}%"></i></span><small>${esc(p)}</small></a>`:"").join("")}</div>`:""));}
let tocObs=null;
async function showNote(path,anchor){const tid=TRACK_OF[path]; const R=reader(`<div class="empty">Loading…</div>`);
  try{await loadTrack(tid);}catch(e){R.innerHTML=`<p class="empty">${esc(e.message)}</p>`; return;}
  const n=BY_PATH[path]; if(!n){R.innerHTML=`<p class="empty">Note not found.</p>`; return;}
  const list=MAN[tid], idx=list.findIndex(x=>x.p===path), prev=list[idx-1], next=list[idx+1];
  R.innerHTML=`<div class="eyebrow"><a href="#/t/${cur.topic}/notes">${esc(T[cur.topic].title)} notes</a> / ${esc(path)} · ${mins(n.w)} min</div>
    <div style="display:flex;gap:6px;margin:8px 0"><button type="button" class="readbtn" data-act="collapse">Collapse all</button><button type="button" class="readbtn" data-act="expand">Expand all</button>${n.toc.some(x=>x[0]===2)?"":`<button type="button" class="readbtn" data-act="whole">Mark note as read</button>`}</div>
    <article class="nb" id="x-nb">${n.h}</article>
    <div style="display:flex;justify-content:space-between;gap:10px;margin-top:30px;max-width:860px">${prev?`<a href="#/t/${cur.topic}/notes/${enc(prev.p)}">‹ ${esc(prev.t)}</a>`:"<span></span>"}${next?`<a href="#/t/${cur.topic}/notes/${enc(next.p)}">${esc(next.t)} ›</a>`:""}</div>`;
  const nb=$("#x-nb");
  // rewrite note-internal links to explorer routes
  $$("a[href^='#/n/']",nb).forEach(a=>{const rest=a.getAttribute("href").slice(4), at=rest.lastIndexOf("@"); const p=decodeURIComponent(at>=0?rest.slice(0,at):rest), an=at>=0?rest.slice(at+1):"";
    const t2=TRACK_OF[p]||cur.topic; a.setAttribute("href",`#/t/${t2}/notes/${enc(p)}${an?"@"+an:""}`);});
  $$("a[href='#/']",nb).forEach(a=>a.setAttribute("href","#/"));
  $$(":scope > h2",nb).forEach(h=>{const sec=document.createElement("section"); sec.className="sec"; const head=document.createElement("div"); head.className="sec-head"; const body=document.createElement("div"); body.className="sec-body";
    h.parentNode.insertBefore(sec,h); let x=h.nextSibling; while(x&&!(x.nodeType===1&&x.tagName==="H2")){const nx=x.nextSibling; body.appendChild(x); x=nx;}
    head.innerHTML=`<button type="button" class="tog" aria-label="Collapse section">▼</button>`; head.appendChild(h); const rb=document.createElement("button"); rb.type="button"; rb.className="readbtn"; rb.dataset.sid=h.id; head.appendChild(rb); sec.appendChild(head); sec.appendChild(body);});
  enhance(nb); refreshRead(path);
  R.onclick=e=>{const tg=e.target.closest(".tog"), rb=e.target.closest(".readbtn[data-sid]"), a=e.target.closest("[data-act]");
    if(tg){tg.closest(".sec").classList.toggle("closed"); return;}
    if(rb){const s=new Set(S.read[path]||[]); s.has(rb.dataset.sid)?s.delete(rb.dataset.sid):s.add(rb.dataset.sid); S.read[path]=[...s]; save(); refreshRead(path); return;}
    if(!a) return; if(a.dataset.act==="collapse") $$(".sec",nb).forEach(s=>s.classList.add("closed")); if(a.dataset.act==="expand") $$(".sec",nb).forEach(s=>s.classList.remove("closed"));
    if(a.dataset.act==="whole"){S.done[path]=!S.done[path]; if(!S.done[path]) delete S.done[path]; save(); refreshRead(path);}};
  renderRight();
  if(anchor) requestAnimationFrame(()=>scrollToAnchor(anchor));}
function refreshRead(path){const set=new Set(S.read[path]||[]); $$(".readbtn[data-sid]").forEach(b=>{const on=set.has(b.dataset.sid); b.classList.toggle("on",on); b.textContent=on?"✓ Read":"Mark read";});
  $$("#x-toc a.l2").forEach(a=>{$(".ck",a).textContent=set.has(a.dataset.id)?"✓ ":"";}); const w=$('[data-act="whole"]'); if(w){w.classList.toggle("on",!!S.done[path]); w.textContent=S.done[path]?"✓ Note read":"Mark note as read";} renderTopicsSoon();}
let rt=null; function renderTopicsSoon(){clearTimeout(rt); rt=setTimeout(renderTopics,200);}
function buildToc(){const n=BY_PATH[cur.note]; const el=$("#x-toc"); if(!n||!el) return;
  el.innerHTML=n.toc.map(([l,id,tx])=>`<a href="#/t/${cur.topic}/notes/${enc(cur.note)}@${encodeURIComponent(id)}" class="l${l}" data-id="${esc(id)}"><span class="ck"></span>${esc(tx)}</a>`).join("")||`<p class="empty" style="padding:12px">No sections.</p>`;
  refreshRead(cur.note);
  if(tocObs) tocObs.disconnect(); const R=$("#x-reader"); if(!R||!("IntersectionObserver" in window)) return;
  tocObs=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) $$("#x-toc a").forEach(a=>a.classList.toggle("on",a.dataset.id===e.target.id));}),{root:R,rootMargin:"-10% 0px -75% 0px"});
  $$("#x-nb h2[id],#x-nb h3[id]").forEach(h=>tocObs.observe(h));}
function scrollToAnchor(a){const el=document.getElementById(a); if(!el) return; const s=el.closest(".sec"); if(s) s.classList.remove("closed"); el.scrollIntoView(); el.classList.add("hl-flash");}
function enhance(root){
  $$("pre:not(.mermaid)",root).forEach(pre=>{const b=document.createElement("button"); b.type="button"; b.className="copy"; b.textContent="Copy"; pre.appendChild(b);
    b.onclick=()=>{const txt=(pre.querySelector("code")||pre).innerText; const ok=()=>{b.textContent="Copied"; setTimeout(()=>b.textContent="Copy",1400);};
      if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(txt).then(ok,()=>fb(txt,ok)); else fb(txt,ok);};});
  $$("table",root).forEach(t=>{if(t.parentElement.classList.contains("tw")) return; const w=document.createElement("div"); w.className="tw"; t.replaceWith(w); w.appendChild(t);});
  const mm=$$("pre.mermaid",root); if(mm.length){ mermaidP=mermaidP||new Promise((res,rej)=>{const s=document.createElement("script"); s.src="lib/mermaid.min.js"; s.onload=res; s.onerror=rej; document.head.appendChild(s);});
    mermaidP.then(()=>{window.mermaid.initialize({startOnLoad:false,theme:S.theme==="dark"?"dark":"default",securityLevel:"strict"}); return window.mermaid.run({nodes:mm});}).catch(()=>{});}}
let mermaidP=null;
function fb(txt,ok){const ta=document.createElement("textarea"); ta.value=txt; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); try{document.execCommand("copy"); ok();}catch(e){} ta.remove();}

/* ---------- quiz / projects ---------- */
function showQuiz(){const t=T[cur.topic]; const R=reader("");
  const draw=()=>{R.innerHTML=`<div class="eyebrow">${esc(t.title)} · check yourself</div><div class="quiz" style="margin-top:10px">${t.quiz.map((q,i)=>{const id=t.id+"-"+i, ans=S.quiz[id];
    return `<div class="q"><p>${i+1}. ${esc(q.q)}</p>${q.o.map((o,j)=>{let c="opt"; if(ans!==undefined){if(j===q.a)c+=" right"; else if(j===ans)c+=" wrong";} return `<button type="button" class="${c}" data-q="${i}" data-j="${j}" ${ans!==undefined?"disabled":""}>${esc(o)}</button>`;}).join("")}${ans!==undefined?`<div class="why"><b>${ans===q.a?"Correct.":"Not quite."}</b> ${esc(q.w)}</div>`:""}</div>`;}).join("")}</div><button type="button" class="readbtn" id="x-qr">Retake quiz</button>`;
    $$(".opt",R).forEach(b=>b.onclick=()=>{S.quiz[t.id+"-"+b.dataset.q]=+b.dataset.j; save(); draw(); renderRight();});
    $("#x-qr").onclick=()=>{t.quiz.forEach((q,i)=>delete S.quiz[t.id+"-"+i]); save(); draw(); renderRight();};};
  draw();}
function showProjects(){const t=T[cur.topic];
  const R=reader(`<div class="eyebrow">${esc(t.title)} · mini projects</div><p class="empty" style="font-family:var(--f-read);font-size:14px">Tick steps as you go. Projects that create cloud resources say so; clean them up afterwards.</p>`+t.projects.map((p,pi)=>{const n=p.steps.filter((s,si)=>S.proj[`${t.id}-${pi}-${si}`]).length, d=n===p.steps.length;
    return `<details class="proj" data-pi="${pi}"><summary><span class="pn">P${pi+1}</span><span class="pt">${esc(p.t)}</span><span class="lvl ${p.lvl}">${{b:"Beginner",m:"Intermediate",a:"Advanced"}[p.lvl]}</span><span class="pd${d?" done":""}">${d?"done":n?n+"/"+p.steps.length:p.time}</span></summary><div class="pbody nb"><p><b>Goal:</b> ${esc(p.goal)}</p><ol class="psteps">${p.steps.map((s,si)=>`<li><input type="checkbox" data-s="${t.id}-${pi}-${si}" ${S.proj[`${t.id}-${pi}-${si}`]?"checked":""} aria-label="Step done"><div>${esc(s[0])}${s[1]?`<pre><code>${esc(s[1])}</code></pre>`:""}</div></li>`).join("")}</ol></div></details>`;}).join(""));
  enhance(R);
  $$("[data-s]",R).forEach(c=>c.onchange=()=>{S.proj[c.dataset.s]=c.checked; save(); const det=c.closest("details"), pi=+det.dataset.pi, p=t.projects[pi]; const n=p.steps.filter((s,si)=>S.proj[`${t.id}-${pi}-${si}`]).length; const pd=$(".pd",det); pd.textContent=n===p.steps.length?"done":n?n+"/"+p.steps.length:p.time; pd.classList.toggle("done",n===p.steps.length); renderRight();});}

/* ---------- search ---------- */
let NIDX=null, nidxP=null;
function strip(h){return h.replace(/<[^>]+>/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,"\"").replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ");}
function buildNIdx(){ if(nidxP) return nidxP; nidxP=Promise.all(Object.keys(MAN).map(loadTrack)).then(()=>{NIDX=[];
  for(const [tid,items] of Object.entries(NOTES)) items.forEach(n=>{const re=/<h([23]) id="([^"]*)">([\s\S]*?)<\/h\1>/g; let last=0,c={id:"",t:n.t},m;
    const push=e=>{const tx=strip(n.h.slice(last,e)); if(tx.trim()) NIDX.push({tid,p:n.p,nt:n.t,id:c.id,st:c.t,tx,lt:tx.toLowerCase(),ls:(c.t+" "+n.t).toLowerCase()});};
    while((m=re.exec(n.h))){push(m.index); last=m.index; c={id:m[2],t:strip(m[3]).trim()};} push(n.h.length);});}); return nidxP;}
const qEl=$("#x-q"), rEl=$("#x-res"); let qt=null;
qEl.addEventListener("input",()=>{clearTimeout(qt); qt=setTimeout(search,150);});
qEl.addEventListener("focus",()=>{buildNIdx(); if(qEl.value.trim().length>1) search();});
qEl.addEventListener("keydown",e=>{const it=$$("a",rEl); if(e.key==="Escape"){rEl.hidden=true; qEl.blur();} if(e.key==="Enter"&&it.length){location.hash=it[0].getAttribute("href"); rEl.hidden=true; qEl.blur();}});
document.addEventListener("click",e=>{ if(!e.target.closest(".search")) rEl.hidden=true; else if(e.target.closest("#x-res a")) rEl.hidden=true;});
async function search(){const q=qEl.value.trim().toLowerCase(); if(q.length<2){rEl.hidden=true; return;} rEl.hidden=false;
  const terms=q.split(/\s+/); const hit=s=>terms.every(t=>s.includes(t));
  const mk=s=>{let h=esc(s); terms.forEach(t=>{h=h.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"),x=>`<mark>${x}</mark>`);}); return h;};
  const flows=[]; for(const [tid,l] of Object.entries(SC)) l.forEach((s,i)=>{ if(hit((s.title+" "+s.sub+" "+s.overview).toLowerCase())) flows.push(`<a href="#/t/${tid}/${i}"><b>${mk(s.title)}</b><div class="rs">${esc(T[tid].title)} · flow</div></a>`);
    s.steps.forEach((st,k)=>{ if(hit((st.t+" "+(st.s||"")+" "+st.d+" "+(st.m||[]).map(m=>m[2]+" "+m[3]).join(" ")).toLowerCase())) flows.push(`<a href="#/t/${tid}/${i}/${k}"><b>${mk(st.t)}</b><div class="rs">${esc(s.title)} · step ${k+1}</div></a>`);});});
  const topics=TRACKS.filter(t=>hit((t.title+" "+t.blurb).toLowerCase())).map(t=>`<a href="#/t/${t.id}"><b>${mk(t.title)}</b><div class="rs">topic</div></a>`);
  let h=""; if(topics.length) h+=`<div class="rh">Topics</div>`+topics.slice(0,5).join(""); if(flows.length) h+=`<div class="rh">Flows & steps</div>`+flows.slice(0,12).join("");
  if(!NIDX){rEl.innerHTML=h+`<div class="rh">Notes</div><div class="rs" style="padding:6px 9px">Indexing notes…</div>`; await buildNIdx(); if(qEl.value.trim().toLowerCase()!==q) return;}
  const nh=[]; for(const e of NIDX){ if(!terms.every(t=>e.lt.includes(t)||e.ls.includes(t))) continue; let sc=0; terms.forEach(t=>{let c=0,i=-1; while((i=e.lt.indexOf(t,i+1))>-1&&c<40) c++; sc+=c+(e.ls.includes(t)?25:0);}); nh.push([sc,e]);}
  nh.sort((a,b)=>b[0]-a[0]);
  if(nh.length) h+=`<div class="rh">Notes · ${nh.length} sections</div>`+nh.slice(0,25).map(([s,e])=>{const i=Math.max(0,e.lt.indexOf(terms[0])-50); return `<a href="#/t/${e.tid}/notes/${enc(e.p)}${e.id?"@"+encodeURIComponent(e.id):""}"><b>${mk(e.st||e.nt)}</b><div class="rs">${esc(T[e.tid].title)} · ${esc(e.nt)}</div><div class="rs">${mk((i?"…":"")+e.tx.slice(i,i+150))}…</div></a>`;}).join("");
  rEl.innerHTML=h||`<div class="rs" style="padding:10px">No matches.</div>`;}

/* ---------- router ---------- */
let lastHash="";
function parse(){const h=location.hash||"#/"; const m=h.match(/^#\/t\/([^/]+)(?:\/(.*))?$/);
  if(!m){const first=TRACKS.find(t=>(SC[t.id]||[]).length)||TRACKS[0]; return {topic:first.id,si:0,step:-1,tab:SC[first.id]?"map":"notes"};}
  const topic=T[m[1]]?m[1]:TRACKS[0].id, rest=m[2]||"";
  if(rest.startsWith("notes")){const r=rest.slice(6); if(!r) return {topic,tab:"notes",note:null};
    const at=r.lastIndexOf("@"); return {topic,tab:"notes",note:decodeURIComponent(at>=0?r.slice(0,at):r),anchor:at>=0?decodeURIComponent(r.slice(at+1)):""};}
  if(rest==="quiz") return {topic,tab:"quiz"}; if(rest==="proj") return {topic,tab:"proj"};
  if(!(SC[topic]||[]).length) return {topic,tab:"notes",note:null};
  const [si,step]=rest.split("/"); const keepSeq=cur.tab==="seq"&&cur.topic===topic;
  return {topic,si:Math.min(+si||0,SC[topic].length-1),step:step!=null&&step!==""?+step:-1,tab:keepSeq?"seq":"map"};}
function show(){
  const p=parse(); const changedScen=p.topic!==cur.topic||p.si!==cur.si; const prevNote=cur.note;
  token++; cur.playing=false;
  Object.assign(cur,{topic:p.topic,tab:p.tab,note:p.note||null,anchor:p.anchor||""});
  if(p.tab==="map"||p.tab==="seq"){cur.si=p.si; const sc=scen(); cur.step=Math.min(p.step,sc.steps.length-1); cur.sel=null;}
  rEl.hidden=true; renderTabs(); renderTopics(); updateCtrls();
  if(cur.tab==="map"){drawMap(); rebuildLog();}
  else if(cur.tab==="seq"){drawSeq(); rebuildLog();}
  else { logRows=[]; renderLog(); $("#x-log").innerHTML=`<tr><td colspan="7" class="empty">The event log runs with animated flows. Open a flow from the topic list.</td></tr>`;
    if(cur.tab==="notes"){ if(cur.note){ if(prevNote===cur.note&&$("#x-nb")){scrollToAnchor(cur.anchor);} else showNote(cur.note,cur.anchor);} else showNotesList(); }
    if(cur.tab==="quiz") showQuiz(); if(cur.tab==="proj") showProjects(); }
  renderRight(); lastHash=location.hash;
  document.title=(T[cur.topic].title)+" · DevOps Explorer";
}
window.addEventListener("hashchange",show);
renderGroups(); show();
})();
