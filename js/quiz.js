(function(){
'use strict';
const Q=window.CHAPTER_QUESTIONS||[];
const cfg=window.CHAPTER_CONFIG||{};
const chapterId=cfg.id||document.title.replace(/\s+/g,'_').toLowerCase();
const chapterTitle=cfg.title||document.querySelector('h1')?.textContent||document.title;
const STORE_KEY='alemaoA1.progress.'+chapterId;
const HISTORY_KEY='alemaoA1.history';
const PROFILE_KEY='alemaoA1.profile';
const root=document.getElementById('quiz');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const now=()=>Date.now();
const defaultState=()=>({version:2,chapterId,mode:'study',answers:{},checked:{},revealed:{},wrongOnly:false,current:0,startedAt:now(),elapsedMs:0,lastTick:now(),questionStartedAt:now(),questionTimes:{},attemptStartedAt:now(),completed:false,lastScore:null});
let state=load();
let timerHandle=null;

function load(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
    if(saved&&saved.version===2){const merged=Object.assign(defaultState(),saved);merged.lastTick=now();merged.questionStartedAt=now();return merged;}return defaultState();
  }catch(_){return defaultState();}
}
function save(){state.lastTick=now();localStorage.setItem(STORE_KEY,JSON.stringify(state));updateHeader();}
function getProfile(){try{return Object.assign({name:'Aluno(a)'},JSON.parse(localStorage.getItem(PROFILE_KEY)||'{}'));}catch(_){return {name:'Aluno(a)'}}}
function setProfile(name){const p={name:(name||'Aluno(a)').trim()||'Aluno(a)'};localStorage.setItem(PROFILE_KEY,JSON.stringify(p));return p;}
function answeredCount(){return Object.keys(state.answers).length}
function scoreNow(){let s=0;Object.keys(state.answers).forEach(k=>{if(+state.answers[k]===Q[+k].ans)s++});return s}
function percent(){return Q.length?Math.round(answeredCount()/Q.length*100):0}
function formatTime(ms){const total=Math.max(0,Math.round(ms/1000)),m=Math.floor(total/60),s=total%60;return `${m}:${String(s).padStart(2,'0')}`}
function totalElapsed(){return state.elapsedMs+(now()-state.lastTick)}
function recordQuestionTime(i){const elapsed=Math.max(0,now()-state.questionStartedAt);state.questionTimes[i]=(state.questionTimes[i]||0)+elapsed;state.questionStartedAt=now();state.current=i;}
function detectVerb(x){
  const t=(' '+[x.q,x.exp_de,...(x.opts||[]).map(o=>o.de)].join(' ').toLowerCase()+' ')
    .replace(/[„“”]/g,'"');
  const map={sein:/\b(bin|bist|ist|sind|seid|sein)\b/,haben:/\b(habe|hast|hat|haben|habt)\b/,heißen:/\b(heiße|heißt|heißen)\b/,kosten:/\b(kostet|kosten)\b/,finden:/\b(finde|findest|findet|finden)\b/,gefallen:/\b(gefällt|gefallen)\b/,bedeuten:/\b(bedeutet|bedeuten)\b/,schreiben:/\b(schreibt|schreiben)\b/,sagen:/\b(sagt|sagen)\b/,kommen:/\b(kommt|kommen)\b/,schlafen:/\b(schläft|schlafen)\b/};
  for(const [v,re] of Object.entries(map))if(re.test(t))return v;
  return 'estrutura/vocabulário';
}
function medal(score){if(score>=90)return {name:'Ouro',icon:'🥇'};if(score>=75)return {name:'Prata',icon:'🥈'};if(score>=60)return {name:'Bronze',icon:'🥉'};return {name:'Em progresso',icon:'📘'}}

function render(){
  if(!root)return;
  const indices=Q.map((_,i)=>i).filter(i=>!state.wrongOnly || (i in state.answers && +state.answers[i]!==Q[i].ans));
  root.innerHTML=indices.map(i=>questionHTML(Q[i],i)).join('') || '<section class="card empty-state"><h2>Nenhuma questão para revisar</h2><p>Não há erros registrados neste capítulo.</p></section>';
  restoreVisuals();
  updateHeader();
}
function questionHTML(x,i){
  const selected=state.answers[i];
  const checked=!!state.checked[i];
  const isCorrect=selected!==undefined && +selected===x.ans;
  const status=checked?(isCorrect?'done correct-card':'done wrong-card'):(selected!==undefined?'answered-card':'');
  return `<article class="question ${status}" id="q${i}" data-index="${i}">
    <div class="qtop"><span class="badge">${esc(x.cat)}</span><span>${i+1}/${Q.length}</span></div>
    <h3>${esc(x.q)}</h3>
    ${(x.opts||[]).map((o,j)=>`<label class="option" data-option="${j}"><input type="radio" name="q${i}" value="${j}" ${String(selected)===String(j)?'checked':''}> ${esc(o.de)}</label>`).join('')}
    <div class="question-actions"><button class="mini primary" data-action="check" data-i="${i}">Corrigir</button><button class="mini ghost" data-action="translation" data-i="${i}">Ver tradução</button></div>
    <div class="translation-panel" id="t${i}"></div>
    <div class="feedback" id="f${i}"></div>
  </article>`;
}
function restoreVisuals(){
  Object.keys(state.checked).forEach(k=>{if(state.checked[k])applyFeedback(+k,false)});
  Object.keys(state.revealed).forEach(k=>{if(state.revealed[k])showTranslation(+k)});
}
function choose(i,value){recordQuestionTime(i);state.answers[i]=+value;delete state.checked[i];delete state.revealed[i];state.completed=false;save();renderCardState(i);}
function renderCardState(i){const a=document.getElementById('q'+i);if(!a)return;a.classList.add('answered-card');}
function checkOne(i){
  if(!(i in state.answers)){alert('Selecione uma alternativa antes de corrigir.');return;}
  recordQuestionTime(i);state.checked[i]=true;applyFeedback(i,true);save();
}
function applyFeedback(i,scroll){
  const x=Q[i],a=document.getElementById('q'+i);if(!a)return;
  const v=state.answers[i],labels=[...a.querySelectorAll('.option')],f=document.getElementById('f'+i);
  labels.forEach(z=>z.classList.remove('correct','wrong'));
  a.classList.remove('correct-card','wrong-card');
  if(state.mode==='simulation'&&!state.completed){f.classList.remove('show');return;}
  labels[x.ans]?.classList.add('correct');
  if(v!==undefined&&+v===x.ans){a.classList.add('done','correct-card');f.textContent='✓ Correto!';}
  else{if(v!==undefined)labels[+v]?.classList.add('wrong');a.classList.add('done','wrong-card');f.textContent='✗ Resposta incorreta. Clique em “Ver tradução” para consultar a frase, as alternativas e a explicação.';}
  f.classList.add('show');if(scroll)f.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function showTranslation(i){
  const x=Q[i],panel=document.getElementById('t'+i),card=document.getElementById('q'+i);if(!panel||!card)return;
  if(state.mode==='simulation'&&!state.completed){alert('No modo Simulado, traduções e explicações são exibidas somente após finalizar.');return;}
  const button=card.querySelector('button[data-action="translation"]');
  if(state.revealed[i]){
    delete state.revealed[i];panel.classList.remove('show');panel.innerHTML='';if(button)button.textContent='Ver tradução';save();return;
  }
  state.revealed[i]=true;
  const options=(x.opts||[]).map((o,j)=>`<li><b>${esc(o.de)}</b> — ${esc(o.pt)}${j===x.ans?' <span class="correct-answer-label">(resposta correta)</span>':''}</li>`).join('');
  panel.innerHTML=`<h4>Tradução do enunciado</h4><p>${esc(x.pt)}</p><h4>Tradução das alternativas</h4><ol>${options}</ol><h4>Explicação</h4><p><b>${esc(x.exp_de)}</b><br>${esc(x.exp_pt)}</p>`;
  panel.classList.add('show');if(button)button.textContent='Ocultar tradução';save();
}
function updateHeader(){
  const n=answeredCount(),p=percent(),s=scoreNow();
  setText('answered',n);setText('percent',p+'%');setText('correctCount',s);setText('wrongCount',Math.max(0,n-s));setText('studyTime',formatTime(totalElapsed()));
  const bar=document.getElementById('bar');if(bar)bar.style.width=p+'%';
  const modeBtn=document.getElementById('modeToggle');if(modeBtn)modeBtn.textContent=state.mode==='study'?'Modo: Estudo':'Modo: Simulado Goethe A1';
  const reviewBtn=document.getElementById('reviewErrors');if(reviewBtn)reviewBtn.textContent=state.wrongOnly?'Mostrar todas':'Revisar erros';
}
function setText(id,v){const el=document.getElementById(id);if(el)el.textContent=v}
function continueWhere(){
  state.wrongOnly=false;render();
  let idx=Q.findIndex((_,i)=>!(i in state.answers));if(idx<0)idx=Number.isInteger(state.current)?state.current:0;
  state.current=idx;save();setTimeout(()=>{const el=document.getElementById('q'+idx);el?.classList.add('current-question');el?.scrollIntoView({behavior:'smooth',block:'center'});},50);
}
function resetProgress(){
  if(!confirm('Zerar todo o progresso deste capítulo? O histórico de tentativas será mantido.'))return;
  state=defaultState();localStorage.removeItem(STORE_KEY);render();document.getElementById('result')?.classList.remove('show');scrollTo({top:0,behavior:'smooth'});
}
function toggleMode(){
  if(answeredCount()>0&&!confirm('Trocar o modo manterá as respostas atuais. Continuar?'))return;
  state.mode=state.mode==='study'?'simulation':'study';state.completed=false;save();render();
}
function reviewErrors(){state.wrongOnly=!state.wrongOnly;save();render();scrollTo({top:0,behavior:'smooth'});}
function retryErrors(){
  const wrong=Object.keys(state.answers).filter(k=>+state.answers[k]!==Q[+k].ans);
  if(!wrong.length){alert('Não há erros registrados para refazer.');return;}
  wrong.forEach(k=>{delete state.answers[k];delete state.checked[k];delete state.revealed[k];delete state.questionTimes[k]});state.wrongOnly=true;state.completed=false;save();render();
}
function finish(){
  recordQuestionTime(state.current||0);
  state.elapsedMs=totalElapsed();state.lastTick=now();
  const n=answeredCount(),s=scoreNow(),pct=Q.length?Math.round(s/Q.length*100):0,m=medal(pct);
  state.completed=true;state.lastScore=pct;Object.keys(state.answers).forEach(k=>state.checked[k]=true);save();render();
  const attempt={id:chapterId+'-'+now(),chapterId,chapterTitle,date:new Date().toISOString(),mode:state.mode,answered:n,total:Q.length,correct:s,wrong:n-s,score:pct,durationMs:state.elapsedMs,medal:m.name,questionTimes:state.questionTimes,verbStats:buildVerbStats()};
  const hist=getHistory();hist.unshift(attempt);localStorage.setItem(HISTORY_KEY,JSON.stringify(hist.slice(0,100)));
  setText('score',s+'/'+Q.length);setText('message',`Aproveitamento: ${pct}% · ${m.icon} Medalha ${m.name} · Tempo: ${formatTime(state.elapsedMs)}`);
  document.getElementById('result')?.classList.add('show');renderReport();scrollTo({top:0,behavior:'smooth'});
}
function getHistory(){try{return JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]')}catch(_){return []}}
function buildVerbStats(){
  const out={};Q.forEach((x,i)=>{const v=detectVerb(x);out[v]=out[v]||{total:0,answered:0,correct:0,timeMs:0};out[v].total++;if(i in state.answers){out[v].answered++;if(+state.answers[i]===x.ans)out[v].correct++;}out[v].timeMs+=state.questionTimes[i]||0;});return out;
}
function renderReport(){
  const panel=document.getElementById('reportPanel');if(!panel)return;
  const stats=buildVerbStats();
  const rows=Object.entries(stats).map(([v,d])=>`<tr><td>${esc(v)}</td><td>${d.answered}/${d.total}</td><td>${d.answered?Math.round(d.correct/d.answered*100):0}%</td><td>${formatTime(d.timeMs)}</td><td>${d.answered?formatTime(d.timeMs/d.answered):'0:00'}</td></tr>`).join('');
  panel.innerHTML=`<h2>Relatório por verbo/estrutura</h2><div class="table-wrap"><table><thead><tr><th>Verbo/estrutura</th><th>Respondidas</th><th>Acertos</th><th>Tempo total</th><th>Média/questão</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  panel.classList.add('show');
}
function backup(){
  state.elapsedMs=totalElapsed();state.lastTick=now();save();
  const data={app:'Curso Alemão A1',version:2,exportedAt:new Date().toISOString(),profile:getProfile(),progress:{},history:getHistory()};
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('alemaoA1.progress.')){try{data.progress[k]=JSON.parse(localStorage.getItem(k))}catch(_){}}}
  downloadBlob(JSON.stringify(data,null,2),'backup_alemao_A1.json','application/json');
}
function restore(file){
  if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);if(!data||data.app!=='Curso Alemão A1')throw new Error('Arquivo incompatível');if(!confirm('Restaurar este backup e substituir o progresso atual?'))return;Object.entries(data.progress||{}).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));localStorage.setItem(HISTORY_KEY,JSON.stringify(data.history||[]));localStorage.setItem(PROFILE_KEY,JSON.stringify(data.profile||{name:'Aluno(a)'}));location.reload();}catch(err){alert('Não foi possível restaurar: '+err.message)}};reader.readAsText(file);
}
function exportExcel(){
  const history=getHistory().filter(h=>h.chapterId===chapterId);
  const verb=buildVerbStats();
  const xmlEsc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const rowsHistory=history.map(h=>`<Row><Cell><Data ss:Type="String">${xmlEsc(h.chapterTitle)}</Data></Cell><Cell><Data ss:Type="String">${new Date(h.date).toLocaleString('pt-BR')}</Data></Cell><Cell><Data ss:Type="String">${xmlEsc(h.mode)}</Data></Cell><Cell><Data ss:Type="Number">${h.correct}</Data></Cell><Cell><Data ss:Type="Number">${h.wrong}</Data></Cell><Cell><Data ss:Type="Number">${h.score}</Data></Cell><Cell><Data ss:Type="String">${formatTime(h.durationMs)}</Data></Cell><Cell><Data ss:Type="String">${xmlEsc(h.medal)}</Data></Cell></Row>`).join('');
  const rowsVerb=Object.entries(verb).map(([v,d])=>`<Row><Cell><Data ss:Type="String">${xmlEsc(v)}</Data></Cell><Cell><Data ss:Type="Number">${d.total}</Data></Cell><Cell><Data ss:Type="Number">${d.answered}</Data></Cell><Cell><Data ss:Type="Number">${d.correct}</Data></Cell><Cell><Data ss:Type="Number">${d.answered?Math.round(d.correct/d.answered*100):0}</Data></Cell><Cell><Data ss:Type="String">${formatTime(d.timeMs)}</Data></Cell></Row>`).join('');
  const xml=`<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Histórico"><Table><Row><Cell><Data ss:Type="String">Capítulo</Data></Cell><Cell><Data ss:Type="String">Data</Data></Cell><Cell><Data ss:Type="String">Modo</Data></Cell><Cell><Data ss:Type="String">Acertos</Data></Cell><Cell><Data ss:Type="String">Erros</Data></Cell><Cell><Data ss:Type="String">Percentual</Data></Cell><Cell><Data ss:Type="String">Tempo</Data></Cell><Cell><Data ss:Type="String">Medalha</Data></Cell></Row>${rowsHistory}</Table></Worksheet><Worksheet ss:Name="Verbos"><Table><Row><Cell><Data ss:Type="String">Verbo/Estrutura</Data></Cell><Cell><Data ss:Type="String">Total</Data></Cell><Cell><Data ss:Type="String">Respondidas</Data></Cell><Cell><Data ss:Type="String">Corretas</Data></Cell><Cell><Data ss:Type="String">Acertos %</Data></Cell><Cell><Data ss:Type="String">Tempo</Data></Cell></Row>${rowsVerb}</Table></Worksheet></Workbook>`;
  downloadBlob(xml,chapterId+'_desempenho.xls','application/vnd.ms-excel');
}
function certificatePDF(){
  const pct=state.lastScore??(Q.length?Math.round(scoreNow()/Q.length*100):0),m=medal(pct),profile=getProfile();
  if(!state.completed){if(!confirm('O capítulo ainda não foi finalizado. Gerar certificado com o desempenho atual?'))return;}
  const lines=['CERTIFICADO DE CONCLUSAO','Curso de Alemao A1',profile.name,'Concluiu: '+chapterTitle,'Desempenho: '+pct+'% - Medalha '+m.name,'Data: '+new Date().toLocaleDateString('pt-BR')];
  const safe=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[()\\]/g,m=>'\\'+m).replace(/[^\x20-\x7E]/g,'');
  let content='BT\n/F1 28 Tf\n72 700 Td\n('+safe(lines[0])+') Tj\n0 -70 Td\n/F1 18 Tf\n('+safe(lines[1])+') Tj\n0 -55 Td\n/F1 24 Tf\n('+safe(lines[2])+') Tj\n0 -60 Td\n/F1 15 Tf\n('+safe(lines[3])+') Tj\n0 -38 Td\n('+safe(lines[4])+') Tj\n0 -38 Td\n('+safe(lines[5])+') Tj\nET';
  const objects=[];objects[1]='<< /Type /Catalog /Pages 2 0 R >>';objects[2]='<< /Type /Pages /Kids [3 0 R] /Count 1 >>';objects[3]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>';objects[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';objects[5]=`<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  let pdf='%PDF-1.4\n',offsets=[0];for(let i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=`${i} 0 obj\n${objects[i]}\nendobj\n`;}const xref=pdf.length;pdf+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';pdf+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  downloadBlob(new Blob([pdf],{type:'application/pdf'}),`certificado_${chapterId}.pdf`);
}
function downloadBlob(data,name,type){const blob=data instanceof Blob?data:new Blob([data],{type:type||'application/octet-stream'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);}

root?.addEventListener('change',e=>{if(e.target.matches('input[type=radio]'))choose(+e.target.name.slice(1),+e.target.value)});
root?.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(!b)return;const i=+b.dataset.i;b.dataset.action==='check'?checkOne(i):showTranslation(i)});
document.getElementById('restoreFile')?.addEventListener('change',e=>restore(e.target.files[0]));
document.getElementById('studentName')?.addEventListener('change',e=>setProfile(e.target.value));
const nameEl=document.getElementById('studentName');if(nameEl)nameEl.value=getProfile().name;
window.addEventListener('beforeunload',()=>{state.elapsedMs=totalElapsed();state.lastTick=now();save()});
timerHandle=setInterval(updateHeader,1000);
render();renderReport();
window.Quiz={progress:updateHeader,check:finish,key:()=>{if(state.mode==='simulation'&&!state.completed){alert('No modo Simulado, o gabarito será exibido somente após finalizar a tentativa.');return;}state.completed=true;Q.forEach((_,i)=>state.checked[i]=true);save();render()},reset:resetProgress,continueWhere,toggleMode,reviewErrors,retryErrors,finish,backup,restore,exportExcel,certificatePDF};
})();
