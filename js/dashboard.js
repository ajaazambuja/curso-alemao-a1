(function(){
'use strict';
const chapters=[
{id:'capitulo1',label:'Capítulo 1',title:'Capítulo 1 — Hallo! Ich bin Nicole …',total:50,url:'capitulos/capitulo1.html'},
{id:'capitulo2',label:'Capítulo 2',title:'Capítulo 2 — Ich bin Journalistin.',total:50,url:'capitulos/capitulo2.html'},
{id:'capitulo3',label:'Capítulo 3',title:'Capítulo 3 — Das ist meine Mutter.',total:50,url:'capitulos/capitulo3.html'},
{id:'capitulo4',label:'Capítulo 4',title:'Capítulo 4 — Der Tisch ist schön!',total:50,url:'capitulos/capitulo4.html'},
{id:'capitulo5',label:'Capítulo 5',title:'Capítulo 5 — Was ist das?',total:50,url:'capitulos/capitulo5.html'},
{id:'capitulo6',label:'Capítulo 6',title:'Capítulo 6 — Ich brauche kein Büro.',total:50,url:'capitulos/capitulo6.html'},
{id:'capitulo7',label:'Capítulo 7',title:'Capítulo 7 — Du kannst wirklich toll ...!',total:50,url:'capitulos/capitulo7.html'},
{id:'capitulo8',label:'Capítulo 8',title:'Capítulo 8 — Kein Problem. Ich habe Zeit!',total:50,url:'capitulos/capitulo8.html'},
{id:'capitulo9',label:'Capítulo 9',title:'Capítulo 9 — Ich möchte was essen, Onkel Harry.',total:50,url:'capitulos/capitulo9.html'},
{id:'capitulo10',label:'Capítulo 10',title:'Capítulo 10 — Ich steige jetzt in die U-Bahn ein.',total:50,url:'capitulos/capitulo10.html'},
{id:'capitulo11',label:'Capítulo 11',title:'Capítulo 11 — Was hast du heute gemacht?',total:50,url:'capitulos/capitulo11.html'},
{id:'capitulo12',label:'Capítulo 12',title:'Capítulo 12 — Was ist denn hier passiert?',total:50,url:'capitulos/capitulo12.html'}
];
const extras=[
{id:'verbentraining',label:'Extra',title:'Treino de Verbos',description:'Conjugação dos principais verbos A1/A2 (sein, haben, gehen, können, müssen, werden e outros)',total:153,url:'extras/verbentraining.html',storageKey:'verbentraining_progress_v2'},
{id:'certificacao',label:'Extra',title:'Treino de Certificação',description:'36 questões de vocabulário, interrogativas, comunicação e compreensão de texto no estilo de prova A1/A2',total:36,url:'extras/certificacao.html',storageKey:'treino_alemao_certificacao_v1'}
];
const HISTORY_KEY='alemaoA1.history',PROFILE_KEY='alemaoA1.profile',COMPLETION_KEY='alemaoA1.manualCompletions';
const get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(_){return null}};
const set=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const fmt=ms=>{const t=Math.round((ms||0)/1000),m=Math.floor(t/60),s=t%60;return `${m}:${String(s).padStart(2,'0')}`};
const medal=p=>p>=90?'🥇 Ouro':p>=75?'🥈 Prata':p>=60?'🥉 Bronze':'📘 Em progresso';
const completions=()=>get(COMPLETION_KEY)||{};
function isManuallyCompleted(id){return !!completions()[id]?.completed}
function actualExtraAnswered(extra){
 const data=get(extra.storageKey)||{};
 if(extra.id==='verbentraining') return Object.keys(data.answers||{}).length;
 return Object.keys(data).filter(k=>data[k]&&data[k].completed).length;
}
function toggleCompletion(id,title){
 const all=completions();
 if(all[id]?.completed){
   if(!confirm(`Retirar a informação de conclusão de “${title}”?\n\nAs respostas e tentativas já registradas serão preservadas.`))return;
   delete all[id];
 }else{
   if(!confirm(`Confirmar que “${title}” já foi concluído anteriormente?\n\nO progresso será exibido como 100%, mas o conteúdo continuará disponível para novas realizações.`))return;
   all[id]={completed:true,completedAt:new Date().toISOString(),source:'user-declared'};
 }
 set(COMPLETION_KEY,all);render();
}
function actionButtons(item,hasActivity,manual){
 const openLabel=manual||hasActivity?'Realizar novamente':(item.label==='Extra'?'Iniciar módulo':'Começar');
 const manualLabel=manual?'Desmarcar conclusão':'Conteúdo realizado';
 return `<div class="card-actions"><a class="button-link primary" href="${item.url}">${openLabel}</a><button class="completion-toggle ${manual?'completed-toggle':'ghost'}" data-completion-id="${item.id}" data-title="${item.title.replace(/"/g,'&quot;')}">${manualLabel}</button></div>`;
}
function render(){
 const profile=get(PROFILE_KEY)||{name:'Aluno(a)'},hist=get(HISTORY_KEY)||[];document.getElementById('studentNameHome').value=profile.name||'Aluno(a)';
 let totalAnswered=0,totalQ=0,totalTime=0;
 const cards=chapters.map(c=>{
   const st=get('alemaoA1.progress.'+c.id)||{answers:{},questionTimes:{},elapsedMs:0,lastTick:Date.now()},actual=Object.keys(st.answers||{}).length,manual=isManuallyCompleted(c.id),displayAnswered=manual?c.total:actual,p=Math.min(100,Math.round(displayAnswered/c.total*100)),best=Math.max(0,...hist.filter(h=>h.chapterId===c.id).map(h=>h.score||0));
   totalAnswered+=displayAnswered;totalQ+=c.total;totalTime+=(st.elapsedMs||0);
   return `<article class="card dashboard-card ${manual?'declared-complete':''}"><span class="badge">${c.label}</span><h2>${c.title}</h2>${manual?'<p class="completion-note">✓ Conclusão informada pelo usuário. Novas tentativas permanecem disponíveis.</p>':''}<div class="mini-stats"><b>${p}% concluído</b><span>${displayAnswered}/${c.total} realizadas</span><span>Melhor: ${best}%</span><span>${medal(best)}</span></div><div class="progress"><div style="width:${p}%"></div></div>${actionButtons(c,actual>0,manual)}</article>`;
 }).join('');
 document.getElementById('chapterDashboard').innerHTML=cards;
 document.getElementById('totalAnswered').textContent=totalAnswered+'/'+totalQ;
 const histAnswered=hist.reduce((a,h)=>a+(h.answered||0),0),histCorrect=hist.reduce((a,h)=>a+(h.correct||0),0),accuracyPct=histAnswered?Math.round(histCorrect/histAnswered*100):0;
 document.getElementById('totalAccuracy').textContent=accuracyPct+'%';document.getElementById('accuracyBar').style.width=accuracyPct+'%';document.getElementById('totalTime').textContent=fmt(totalTime);document.getElementById('totalMedal').textContent=medal(accuracyPct);
 const extraCards=extras.map(x=>{const actual=actualExtraAnswered(x),manual=isManuallyCompleted(x.id),displayAnswered=manual?x.total:actual,p=Math.min(100,Math.round(displayAnswered/x.total*100));return `<article class="card dashboard-card ${manual?'declared-complete':''}"><span class="badge">${x.label}</span><h2>${x.title}</h2><div class="mini-stats"><span>${x.description}</span></div>${manual?'<p class="completion-note">✓ Conclusão informada pelo usuário. O módulo pode ser realizado novamente quantas vezes desejar.</p>':''}<div class="mini-stats"><b>${p}% concluído</b><span>${displayAnswered}/${x.total} realizadas</span></div><div class="progress"><div style="width:${p}%"></div></div>${actionButtons(x,actual>0,manual)}</article>`}).join('');
 document.getElementById('extraDashboard').innerHTML=extraCards;
 const tbody=document.getElementById('historyRows');tbody.innerHTML=hist.length?hist.slice(0,30).map(h=>`<tr><td>${new Date(h.date).toLocaleString('pt-BR')}</td><td>${h.chapterTitle}</td><td>${h.mode==='simulation'?'Simulado':'Estudo'}</td><td>${h.correct}/${h.total}</td><td>${h.score}%</td><td>${fmt(h.durationMs)}</td><td>${h.medal}</td></tr>`).join(''):'<tr><td colspan="7">Nenhuma tentativa finalizada.</td></tr>';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-completion-id]');if(b)toggleCompletion(b.dataset.completionId,b.dataset.title)});
document.getElementById('studentNameHome').addEventListener('change',e=>{set(PROFILE_KEY,{name:e.target.value.trim()||'Aluno(a)'});render()});
document.getElementById('clearHistory').addEventListener('click',()=>{if(confirm('Apagar todo o histórico de tentativas?')){localStorage.removeItem(HISTORY_KEY);render()}});
window.addEventListener('storage',render);
render();
})();
