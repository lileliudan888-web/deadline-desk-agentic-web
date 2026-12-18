'use strict';
/* Deadline Desk browser runtime.
   Loads agent-manifest.json + the resolved network JSON, validates the graph,
   runs the front agent with delegation to specialist agents, dispatches
   registered site actions (writes require visitor confirmation), optionally
   consults a visitor-configured OpenAI-compatible router (BYOK), and can
   load a peer site's manifest after per-origin consent. Fail-closed. */
const $=s=>document.querySelector(s);
const SEED=[
 {name:'Open Agentic Web Challenge',deadline:'2027-01-11T16:00:00Z',tz:'16:00 UTC / 23:00 Bangkok',
  prize:'$10,000 cash ($5,000 / $3,000 / $2,000) + Otari credit',
  note:'No entry fee. Thailand not excluded (excluded: Brazil, Quebec, Russia, Crimea, Cuba, Iran, North Korea, OFAC-sanctioned). Verified on official Devpost rules 2026-12-15.',
  deliverables:['Public agentic website URL','Conforming .json agent network + browser runtime + interface','Text description','<2 min public YouTube video, entrant explaining (not AI)','Screenshots']},
 {name:'Sample: Example Design Prize (demo row)',deadline:'2027-02-01T12:00:00Z',tz:'12:00 UTC',
  prize:'$1,000 cash (sample)',note:'Demo data — replace with verified rules before relying on it.',
  deliverables:['Portfolio link','Statement']}];
let comps=JSON.parse(localStorage.getItem('dd_comps')||'null')||SEED;
let plan=JSON.parse(localStorage.getItem('dd_plan')||'[]');
let network=null,manifest=null;
const daysUntil=c=>(new Date(c.deadline)-Date.now())/864e5;
function fmtDays(d){if(d<0)return 'passed';const dd=Math.floor(d),hh=Math.floor((d-dd)*24);return dd+'d '+hh+'h';}
function save(){localStorage.setItem('dd_comps',JSON.stringify(comps));localStorage.setItem('dd_plan',JSON.stringify(plan));}
function renderTable(){
 const rows=[...comps].sort((a,b)=>daysUntil(a)-daysUntil(b)).map(c=>{
  const d=daysUntil(c);
  return `<tr><td><b>${esc(c.name)}</b><br><small>${esc(c.note)}</small></td>
  <td>${esc(c.prize)}</td><td class="num ${d<30?'soon':''}">${new Date(c.deadline).toISOString().slice(0,10)}<br><small>${esc(c.tz||'')}</small><br>${fmtDays(d)} left</td></tr>`;}).join('');
 $('#table').innerHTML=`<table><tr><th>Competition</th><th>Prize</th><th>Deadline</th></tr>${rows}</table>`;
}
function renderPlan(){$('#plan').innerHTML=plan.length?plan.map((p,i)=>`<li>${esc(p)} <button class="ghost" data-del="${i}" aria-label="Remove">×</button></li>`).join(''):'<li><small>Empty — ask the agent to add an item; writes ask for your confirmation first.</small></li>';
 document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{plan.splice(+b.dataset.del,1);save();renderPlan();});}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function say(text,cls,trace){const d=document.createElement('div');d.className='msg '+cls;d.textContent=text;
 if(trace){const t=document.createElement('div');t.className='trace';t.textContent=trace;d.appendChild(t);}
 $('#log').appendChild(d);$('#log').scrollTop=1e9;return d;}
/* ---- site actions (registered catalog; effect classified) ---- */
const ACTIONS={
 list_competitions:{effect:'read',run:()=>[...comps].sort((a,b)=>daysUntil(a)-daysUntil(b))},
 days_until:{effect:'read',run:({name})=>{const c=find(name);return c?{name:c.name,days:daysUntil(c)}:null;}},
 add_to_plan:{effect:'write',run:({item})=>{plan.push(item);save();renderPlan();return item;}}};
function find(name){name=(name||'').toLowerCase();return comps.find(c=>name.includes(c.name.toLowerCase().split(' (')[0]))||comps.find(c=>c.name.toLowerCase().split(/\s+/).some(w=>w.length>4&&name.includes(w)));}
function confirmWrite(desc){return new Promise(res=>{const dlg=$('#confirm');$('#confirmText').textContent=desc;
 let done=false;const finish=v=>{if(done)return;done=true;if(dlg.open)dlg.close();res(v);};
 dlg.oncancel=()=>finish(false);
 dlg.showModal();$('#confirmYes').onclick=()=>finish(true);$('#confirmNo').onclick=()=>finish(false);});}
async function dispatch(action,args){
 const a=ACTIONS[action];if(!a)throw new Error('Unknown action: '+action);
 if(a.effect==='write'){const ok=await confirmWrite(`The agent wants to run "${action}" with: ${JSON.stringify(args)}. Confirm?`);
  if(!ok)return {cancelled:true};}
 return a.run(args||{});}
/* ---- network validation + agent loop ---- */
function validate(net,man){
 const names=net.tools.map(t=>t.name);
 if(new Set(names).size!==names.length)throw new Error('Duplicate agent names');
 const front=net.metadata.front_agent;
 if(!names.includes(front))throw new Error('Front agent missing: '+front);
 for(const t of net.tools)for(const d of t.tools||[])
  if(!names.includes(d)&&!d.startsWith('website_')&&!/^https?:\/\//.test(d))throw new Error(`Agent ${t.name} references unknown tool ${d}`);
 const entry=man.networks.find(n=>n.name===net.metadata.name);
 if(!entry||entry.front_man!==front)throw new Error('Manifest does not match network');
 return front;}
async function runAgent(question){
 const q=question.toLowerCase();const trace=['deadline_concierge (front)'];
 let answer;
 if(/add to (my )?plan|add .*plan/.test(q)){
  trace.push('→ checklist_builder → website_add_to_plan (write, confirmation required)');
  const item=question.replace(/.*plan[:\s]*/i,'').trim()||question;
  const r=await dispatch('add_to_plan',{item});
  answer=r.cancelled?'Cancelled — nothing was added to your plan board.':`Added to your plan board: "${item}".`;
 }else if(/checklist|submit|deliverable/.test(q)){
  trace.push('→ checklist_builder → website_list_competitions');
  const c=find(q)||comps[0];
  answer=`Submission checklist for ${c.name} (deadline ${new Date(c.deadline).toISOString().slice(0,16).replace('T',' ')} UTC, ${fmtDays(daysUntil(c))} left):\n`+
   c.deliverables.map((d,i)=>`${i+1}. ${d}`).join('\n')+`\nPrize: ${c.prize}. Note: ${c.note}`;
 }else if(/cash|prize|fee|eligib|thailand|pay/.test(q)){
  trace.push('→ eligibility_scout → website_list_competitions');
  const list=await dispatch('list_competitions');
  answer=list.map(c=>`• ${c.name}: ${c.prize}. ${c.note}`).join('\n');
 }else{
  trace.push('→ schedule_planner → website_list_competitions + website_days_until');
  const list=await dispatch('list_competitions');
  answer='Soonest first:\n'+list.map(c=>`• ${c.name} — ${fmtDays(daysUntil(c))} left (${new Date(c.deadline).toISOString().slice(0,10)}, ${c.tz||'UTC'}), ${c.prize}`).join('\n');
 }
 const byok=byokConfig();
 if(byok){
  trace.push('→ BYOK router: '+new URL(byok.router).origin+' (key sent only there)');
  try{
   const front=network.tools.find(t=>t.name===network.metadata.front_agent);
   const modelAnswer=await modelTurn(byok,front,question,trace,0);
   if(modelAnswer)return {answer:modelAnswer,trace:trace.join(' ')};
  }catch(e){answer+='\n\n(Model router unavailable: '+e.message+' — local answer above stands.)';}
 }
 return {answer,trace:trace.join(' ')};
}
/* ---- BYOK model loop: runs the published network on the visitor's router ---- */
const DEFAULT_ROUTER='https://api.otari.ai/api/v1',DEFAULT_MODEL='alibaba/qwen3.8-flash';
function byokConfig(){
 const b=JSON.parse(localStorage.getItem('dd_byok')||'null');
 if(!b||!b.key)return null;
 return {key:b.key,router:(b.router||DEFAULT_ROUTER).replace(/\/$/,''),model:b.model||DEFAULT_MODEL};}
function toolDefs(agent){
 return (agent.tools||[]).map(name=>{
  if(name.startsWith('website_')){
   const a=(network.actions?.agentTools||[]).find(x=>x.name===name.slice(8));
   return {type:'function',function:{name,
    description:((a&&a.description)||name)+' (effect: '+((a&&a.effect)||'read')+((a&&a.effect)==='write'?'; asks the visitor first':'')+')',
    parameters:(a&&a.input_schema)||{type:'object',properties:{}}}};
  }
  const sub=network.tools.find(t=>t.name===name);
  return {type:'function',function:{name,
   description:(sub&&sub.function&&sub.function.description)||('Delegate to agent '+name),
   parameters:{type:'object',properties:{request:{type:'string',description:'The request to hand to this agent'}},required:['request']}}};
 });}
async function modelTurn(byok,agent,question,trace,depth){
 const messages=[{role:'system',content:agent.instructions},{role:'user',content:question}];
 const tools=toolDefs(agent);
 for(let step=0;step<8;step++){
  const r=await fetch(byok.router+'/chat/completions',{method:'POST',
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+byok.key},
   body:JSON.stringify({model:byok.model,messages,tools,tool_choice:'auto',temperature:0})});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();
  const msg=j.choices&&j.choices[0]&&j.choices[0].message;
  if(!msg)throw new Error('empty model response');
  const calls=msg.tool_calls||[];
  if(!calls.length)return (msg.content||'').trim();
  messages.push(msg);
  for(const call of calls){
   const name=call.function&&call.function.name;
   let args={};try{args=JSON.parse(call.function.arguments||'{}');}catch(e){args={};}
   let result;
   if(name&&name.startsWith('website_')){
    trace.push('→ '+agent.name+' → '+name);
    result=await dispatch(name.slice(8),args);
   }else{
    const sub=network.tools.find(t=>t.name===name);
    if(!sub||depth>=3)result={error:'unknown agent '+name};
    else{trace.push('→ '+agent.name+' → '+name);
     result={answer:await modelTurn(byok,sub,args.request||question,trace,depth+1)};}
   }
   messages.push({role:'tool',tool_call_id:call.id,content:JSON.stringify(result)});
  }
 }
 throw new Error('agent step limit reached');}
async function loadPeer(url){
 const u=new URL(url);const parts=u.pathname.split('/').filter(Boolean);
 const netName=parts.pop();const base=u.origin+'/'+parts.join('/')+(parts.length?'/':'');
 const ok=await confirmWrite(`Load agent manifest from ${u.origin} (network "${netName}")? Nothing is sent except a public GET; your key is never sent to the peer.`);
 if(!ok)return 'Peer load cancelled.';
 const r=await fetch(base+'agent-manifest.json');if(!r.ok)throw new Error('Manifest fetch HTTP '+r.status);
 const man=await r.json();const entry=(man.networks||[]).find(n=>n.name===netName);
 if(!entry)throw new Error(`No network named "${netName}" in peer manifest — failing closed.`);
 return `Peer ${u.origin} publishes network "${entry.name}" (front agent: ${entry.front_man}, definition: ${entry.hocon}). Validated by exact name match.`;
}
async function boot(){
 try{
  manifest=await (await fetch('./agent-manifest.json')).json();
  network=await (await fetch(manifest.networks[0].hocon)).json();
  const front=validate(network,manifest);
  const agents=network.tools.filter(t=>t.function&&t.instructions);
  $('#boot').textContent=`Runtime ready · network "${network.metadata.name}" · front agent ${front} · ${agents.length} agents · limits ${network.limits.max_agent_invocations} invocations / ${network.limits.max_elapsed_ms/1000}s`;
  $('#agents').innerHTML=agents.map(t=>`<div class="agentcard"><b>${esc(t.name)}</b>${t.name===front?' <small>(front)</small>':''}<br><small>${esc(t.function.description)}<br>May call: ${esc((t.tools||[]).join(', ')||'—')}</small></div>`).join('');
  say('Hello — I am deadline_concierge, the front agent of this site. Ask me what is due soonest, which competitions pay cash, or for a submission checklist.','agent','runtime: manifest + network loaded and validated in your browser');
 }catch(e){$('#boot').textContent='Runtime failed closed: '+e.message;}
 renderTable();renderPlan();
 const byok=JSON.parse(localStorage.getItem('dd_byok')||'null');
 if(byok){$('#router').value=byok.router||'';$('#model').value=byok.model||'';}
}
$('#ask').onsubmit=async e=>{e.preventDefault();const q=$('#q').value.trim();if(!q)return;$('#q').value='';
 say(q,'me');const r=await runAgent(q);say(r.answer,'agent',r.trace);};
document.querySelectorAll('.chip').forEach(b=>b.onclick=async()=>{say(b.dataset.q,'me');
 const r=await runAgent(b.dataset.q);say(r.answer,'agent',r.trace);});
$('#add').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
 comps.push({name:f.get('name'),deadline:new Date(f.get('deadline')).toISOString(),tz:'local time entered',
  prize:f.get('prize')||'—',note:f.get('note')||'Unverified — check official rules.',deliverables:['See official rules']});
 save();renderTable();e.target.reset();say('Added. Verify its rules on the official page before relying on this row.','agent','site action: add competition (local)');};
$('#saveKey').onclick=()=>{localStorage.setItem('dd_byok',JSON.stringify({router:$('#router').value.trim()||DEFAULT_ROUTER,model:$('#model').value.trim()||DEFAULT_MODEL,key:$('#key').value.trim()}));
 $('#key').value='';say('Model settings saved in this browser only.','agent','BYOK configured');};
$('#clearKey').onclick=()=>{localStorage.removeItem('dd_byok');say('Model settings deleted from this browser.','agent','BYOK cleared');};
$('#loadPeer').onclick=async()=>{try{$('#peerOut').textContent=await loadPeer($('#peer').value.trim());}
 catch(e){$('#peerOut').textContent='Peer load failed closed: '+e.message;}};
boot();
