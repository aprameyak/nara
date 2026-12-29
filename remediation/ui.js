"use strict";
const el = id => document.getElementById(id);
const statuses = ["Open","In progress","Ready to verify","Resolved","Accepted risk"];
const levels = ["critical","high","medium","low","unknown"];
let findings = [], component = "", limit = 40;
const loaded = new Set();
const node = (tag, value) => {
  const n = document.createElement(tag);
  n.textContent = value;
  return n;
};
for (const s of statuses) el("state").append(new Option(s,s));
function render() {
  const q = el("query").value.toLowerCase().trim();
  const filtered = findings.filter(f=>(!el("risk").value || f.severity===el("risk").value) &&
    (!el("state").value || f.state===el("state").value) && f.search.includes(q));
  const groups = new Map();
  for (const f of filtered) groups.set(f.component,(groups.get(f.component)||0)+1);
  if (!groups.has(component)) component="";
  const visible = filtered.filter(f=>!component || f.component===component);
  el("components").replaceChildren();
  for (const [name,count] of [["",filtered.length],...[...groups].sort((a,b)=>b[1]-a[1])]) {
    const button=node("button",(name||"All components")+" · "+count);
    button.setAttribute("aria-pressed",String(component===name));
    button.onclick=()=>{component=name;limit=40;render()};
    el("components").append(button);
  }
  el("counts").replaceChildren();
  for (const s of levels) {
    const card = node("div",s);
    card.prepend(node("strong",visible.filter(f=>f.severity===s).length));
    el("counts").append(card);
  }
  el("total").textContent=visible.length+" findings";
  el("save").disabled=!findings.length;
  el("more").hidden=visible.length<=limit;
  el("results").replaceChildren();
  if (!visible.length) el("results").append(node("p",loaded.size?"No findings match the current selection.":"Add a report to start reviewing."));
  for (const f of visible.slice(0,limit)) {
    const d=node("details",""), title=node("summary",""), severity=node("span",f.severity);
    severity.className=f.severity;
    title.append(severity,f.id+" · "+f.state);
    d.append(title,node("small",[f.component,f.location,f.source].filter(Boolean).join(" · ")),node("p",f.summary));
    if (f.snippet) d.append(node("pre",f.snippet));
    d.append(node("p",f.fix || "No remediation supplied by the report."));
    const select=node("select","");
    select.setAttribute("aria-label","Status for "+f.id);
    for(const s of statuses) select.append(new Option(s,s,false,f.state===s));
    select.onchange=()=>{f.state=select.value;render()};
    const notes=node("textarea","");
    notes.placeholder="Owner, planned fix or verification notes";
    notes.setAttribute("aria-label","Notes for "+f.id);
    notes.value=f.notes;
    notes.maxLength=4000;
    notes.oninput=()=>{f.notes=notes.value};
    d.append(select,notes);
    el("results").append(d);
  }
}
async function load(event,restore) {
  const input=event.target;
  const errors=[];
  for (const file of [...input.files]) {
    try {
      if (file.size>15000000) throw Error("File exceeds 15 MB.");
      const bytes=await file.arrayBuffer();
      const data=JSON.parse(new TextDecoder().decode(bytes));
      if (restore) {
        if (!Array.isArray(data.decisions)) throw Error("Invalid review.");
        const entries=new Map(data.decisions.map(x=>[x.key,x]));
        let n=0;
        for(const f of findings) {
          const e=entries.get(f.key);
          if(e && statuses.includes(e.state) && typeof e.notes==="string") {
            f.state=e.state; f.notes=e.notes.slice(0,4000); n++;
          }
        }
        errors.push(n+" review decisions restored.");
        continue;
      }
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
      if (loaded.has(hash)) continue;
      const parsed=reports.parse(data);
      if(findings.length+parsed.length>10000) throw Error("Clear the workspace before adding more than 10,000 findings.");
      parsed.forEach((f,i)=>findings.push({...f,key:hash+"-"+i,search:Object.values(f).join(" ").toLowerCase(),state:"Open",notes:""}));
      loaded.add(hash);
    } catch(e) {errors.push(file.name+" · "+e.message)}
  }
  input.value="";
  findings.sort((a,b)=>levels.indexOf(a.severity)-levels.indexOf(b.severity));
  el("message").textContent=errors.join(" ") || loaded.size+" reports loaded.";
  render();
}
el("files").onchange=e=>load(e,false);
el("restore").onchange=e=>load(e,true);
for(const id of ["query","risk","state"]) el(id).oninput=()=>{limit=40;render()};
el("more").onclick=()=>{limit+=40;render()};
el("clear").onclick=()=>{if(confirm("Clear reports and unsaved decisions?")) location.reload()};
el("save").onclick=()=>{
  const decisions=findings.map(({key,state,notes})=>({key,state,notes}));
  const a=node("a","");
  a.href=URL.createObjectURL(new Blob([JSON.stringify({decisions})],{type:"application/json"}));
  a.download="review.json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
render();
