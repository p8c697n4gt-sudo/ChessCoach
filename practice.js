import {Chess,sanFor,formatScore} from './core.js';
import {all,put} from './db.js';
import {levels,pool,legalAnswers,goalMet,moveOf,nearBest,assess,levelGoal,freshProgress,unlocked,record} from './training.js';
export function createPractice({main,board,page,safe,scoped,username,depth,isActive,isBusy,toast}){
 let mode='course',topic=null,session=null,progress=freshProgress(),owner='',loading=false,token=0;
 const $=s=>main.querySelector(s),bind=(s,f)=>{const el=$(s);if(el)el.onclick=f},on=(s,f)=>main.querySelectorAll(s).forEach(el=>el.onclick=()=>f(el));
 const key=()=> 'practice:'+username().toLowerCase();
 const save=()=>put('settings',{id:key(),progress}).catch(()=>toast('Practice progress could not be saved.'));
 function reset(){token++;session=null;}
 function leave(){document.querySelectorAll('.drag-piece').forEach(el=>el.remove());reset();}
 function render(){
  if(owner!==key()){
   if(loading)return;loading=true;owner=key();reset();progress=freshProgress();main.innerHTML=page('Practice')+'<div class="panel">Loading practice…</div>';
   all('settings').then(s=>{const p=s.find(x=>x.id===owner)?.progress;if(p)progress={...freshProgress(),...p};}).catch(()=>toast('Could not load training progress.')).finally(()=>{loading=false;if(isActive())render()});return;
  }
  if(session)exercise();else dashboard();
 }
 const count=l=>pool(l).filter(p=>progress.solved[p.id]).length;
 const total=()=>Object.keys(progress.solved).length;
 function dashboard(){
  const next=unlocked(progress),games=scoped().flatMap(s=>s.puzzles.map(p=>({...p,sid:s.id}))),done=games.filter(p=>p.solved).length;
  main.innerHTML=page('Practice','Build your skills, one move at a time.')+
   '<div class="practice-tabs" role="group" aria-label="Practice modes">'+[['course','Level journey'],['topics','Train topics'],['games','My mistakes']].map(([id,label])=>'<button data-mode="'+id+'" class="'+(mode===id?'active':'')+'">'+label+'</button>').join('')+'</div>'+
   (mode==='course'?'<div class="panel journey-hero"><div><small>YOUR JOURNEY</small><h2>'+(next===levels.length?'Course complete!':'Level '+(next+1)+' · '+levels[next].title)+'</h2><p class="muted">'+(next===levels.length?'Revisit any lesson or practise a topic.':'Solve '+levelGoal(levels[next])+' different exercises to unlock the next lesson.')+'</p></div><div class="xp"><b>'+progress.xp+'</b><small>XP earned</small></div><div class="progress"><i style="width:'+100*next/levels.length+'%"></i></div><button id="continuelevel" class="primary">'+(next===levels.length?'Replay course':'Continue journey')+'</button></div><div class="sectionhead"><h2>Levels</h2><small>'+next+' / '+levels.length+' complete</small></div><div class="level-list">'+levels.map((l,i)=>{let n=count(l),goal=levelGoal(l),cleared=n>=goal;return '<button data-level="'+i+'" class="level-card '+(i===next?'current-level':'')+'" '+(i>next?'disabled':'')+'><span class="level-icon">'+safe(l.icon)+'</span><span class="level-info"><small>Level '+(i+1)+'</small><strong>'+safe(l.title)+'</strong><small>'+(i>next?'Locked':cleared?'Completed':Math.min(n,goal)+' of '+goal+' solved')+'</small></span><span class="level-state">'+(cleared?'✓':i>next?'🔒':'›')+'</span></button>'}).join('')+'</div>':
   mode==='topics'?'<div class="sectionhead"><h2>Choose a topic</h2><small>All topics unlocked</small></div><div class="topic-grid">'+levels.map((l,i)=>'<button class="topic-card" data-topic="'+i+'"><span class="topic-icon">'+safe(l.icon)+'</span><strong>'+safe(l.title)+'</strong><small>'+pool(l).length+' positions</small></button>').join('')+'</div>':
   '<div class="panel"><div class="inline"><h2>From your games</h2><span class="badge">'+done+' / '+games.length+' solved</span></div><p class="muted" style="margin:12px 0">Replay your own mistakes and find a better move.</p>'+(games.length?'<button class="primary" id="startmistakes">Train my mistakes</button>':'<p>Review a completed game first to generate personal practice positions.</p>')+'</div>');
  on('[data-mode]',e=>{mode=e.dataset.mode;dashboard()});
  bind('#continuelevel',()=>startLevel(next===levels.length?0:next,'course'));
  on('[data-level]',e=>startLevel(+e.dataset.level,'course'));
  on('[data-topic]',e=>startLevel(+e.dataset.topic,'topics'));
  bind('#startmistakes',()=>{const arr=games.sort((a,b)=>Number(a.solved)-Number(b.solved));start(arr[0],arr,0,'games')});
 }
 function startLevel(i,m){
  const l=levels[i];if(!l||m==='course'&&i>unlocked(progress))return;
  topic=i;mode=m;let arr=pool(l);
  if(m==='course')arr.sort((a,b)=>Number(!!progress.solved[a.id])-Number(!!progress.solved[b.id]));
  else arr=arr.map(p=>({p,r:Math.random()})).sort((a,b)=>a.r-b.r).map(x=>x.p);
  start(arr[0],arr,0,m);
 }
 function start(p,arr,idx,m){
  if(!p)return;token++;session={p,arr,idx,mode:m,fen:p.fen,selection:'',status:'',message:'',attempts:0,hints:0,step:0,line:[],answer:'',shown:'',last:'',working:false,promotion:null}; exercise();
 }
 function next(){
  const s=session;if(!s)return;
  if(s.mode==='course'&&count(levels[topic])>=levelGoal(levels[topic])&&s.status==='correct'){reset();dashboard();return;}
  // Prefer unsolved positions in course, but keep every position replayable.
  let i=(s.idx+1)%s.arr.length;
  if(s.mode==='course'){let n=s.arr.findIndex(p=>!progress.solved[p.id]&&p.id!==s.p.id);if(n>=0)i=n;}
  start(s.arr[i],s.arr,i,s.mode);
 }
 function exercise(){
  if(!isActive()||!session)return;const s=session,p=s.p,l=levels[topic],isGame=s.mode==='games',title=isGame?'My mistakes':l.title,
  b=new Chess(s.fen),side=b.turn()=== 'w'?'White':'Black',display=s.shown||s.fen,disabled=s.working||['correct','revealed','wrong'].includes(s.status);
  const countText=s.mode==='course'?'Level '+(topic+1)+' · '+Math.min(count(l),levelGoal(l))+' / '+levelGoal(l)+' solved':(s.idx+1)+' / '+s.arr.length;
  const prompt=isGame?'Find the best move.':p.prompt;
  main.innerHTML=page(title,safe(countText),'<button id="practiceback" class="ghost smallbtn">‹ Practice</button>')+
   '<div class="practice-layout"><div class="practice-board-wrap"><div class="practice-turn"><span class="turn-dot '+(p.side==='w'?'white-turn':'black-turn')+'"></span><b>'+side+' to play</b>'+(isGame?'<small>vs. '+safe(p.opponent)+' · Move '+p.move+'</small>':'')+'</div>'+
   '<div class="play-board '+(disabled?'locked-board':'')+'">'+board(display,p.side==='b',s.answer&&s.status==='revealed'?[s.answer]:[],s.last,s.selection)+'</div>'+
   (s.promotion?'<div class="promotion-bar"><strong>Promote to</strong>'+[['q','Queen'],['r','Rook'],['b','Bishop'],['n','Knight']].map(([v,t])=>'<button data-promote="'+v+'">'+t+'</button>').join('')+'<button id="cancelpromotion">Cancel</button></div>':'')+
   '<div class="practice-line">'+safe(s.line.join(' · '))+'</div></div>'+
   '<div class="practice-side"><div class="panel practice-instruction"><small>'+safe(isGame?'GAME REVIEW':s.mode==='course'?'LESSON '+(topic+1):'TOPIC TRAINING')+'</small><h2>'+safe(s.step?'Find the continuation.':prompt)+'</h2><p class="muted">'+safe(isGame?'Play a stronger move than the one in your game.':l.lesson)+'</p></div>'+
   '<div class="panel practice-feedback '+safe(s.status)+'" role="status" aria-live="polite"><strong>'+({correct:'✓ Correct!',wrong:'✕ Not quite',revealed:'Answer revealed',working:'Checking with Stockfish…',continue:'✓ Good move',illegal:'Illegal move'}[s.status]||'Your move')+'</strong><p class="puzzle-status">'+safe(s.message||'Tap a piece and its destination, or drag it to a square.')+'</p></div>'+
   '<div class="practice-actions">'+(s.status==='wrong'?'<button class="primary" id="retry">Try again</button>':'')+(['correct','revealed'].includes(s.status)?'<button id="nextp" class="primary">'+(s.mode==='course'&&count(l)>=levelGoal(l)&&s.status==='correct'?'Finish level':'Next puzzle')+'</button>':'')+
   (!['correct','revealed','wrong'].includes(s.status)?'<button id="hint" '+(s.working?'disabled':'')+'>Hint</button><button id="reveal" class="ghost" '+(s.working?'disabled':'')+'>Reveal answer</button>':'')+
   (!['correct','revealed'].includes(s.status)?'<button id="skip" class="ghost" '+(s.working?'disabled':'')+'>Skip</button>':'')+'</div></div></div>';
  bind('#practiceback',()=>{reset();dashboard()});bind('#nextp',next);bind('#skip',next);
  bind('#retry',()=>{s.status='';s.message='Try another move.';s.shown='';s.last='';s.selection='';exercise()});
  bind('#hint',()=>{s.hints++;s.message=s.step?'Look for the next forcing move.':p.hint||'Consider checks, captures and threats.';exercise()});
  bind('#reveal',reveal);
  if(!disabled){
   if(s.selection){const moves=b.moves({square:s.selection,verbose:true});for(const m of moves){let el=$('[data-square="'+m.to+'"]');el?.classList.add('legal-target');if(m.captured)el?.classList.add('legal-capture');}}
   wireBoard(s,b);
  }
  on('[data-promote]',e=>{if(s.promotion){let {from,to}=s.promotion;s.promotion=null;attempt(from,to,e.dataset.promote)}});
  bind('#cancelpromotion',()=>{s.promotion=null;exercise()});
 }
 function wireBoard(s,b){
  const bd=$('.play-board .board');if(!bd)return;
  let down=null,suppress=false,ghost=null;
  function clearDrag(){ghost?.remove();ghost=null;bd.querySelector('.drag-source')?.classList.remove('drag-source');}
  function select(sq){
   if(s.promotion||s.working)return;
   if(b.get(sq)?.color===b.turn()){s.selection=s.selection===sq?'':sq;s.status='';s.message='';exercise();return;}
   if(s.selection)choose(s.selection,sq);
  }
  bd.querySelectorAll('[data-square]').forEach(el=>el.onclick=()=>{if(!suppress)select(el.dataset.square)});
  bd.addEventListener('pointerdown',e=>{if(e.button!==0||s.promotion)return;const el=e.target.closest('[data-square]');if(!el||b.get(el.dataset.square)?.color!==b.turn())return;down={from:el.dataset.square,x:e.clientX,y:e.clientY,id:e.pointerId}});
  bd.addEventListener('pointermove',e=>{if(!down||down.id!==e.pointerId||Math.hypot(e.clientX-down.x,e.clientY-down.y)<12&&!ghost)return;if(!ghost){const src=bd.querySelector('[data-square="'+down.from+'"]');const piece=src?.querySelector('.piece');if(!piece)return;ghost=piece.cloneNode(true);ghost.classList.add('drag-piece');ghost.style.fontSize=getComputedStyle(src).fontSize;document.body.appendChild(ghost);src.classList.add('drag-source');bd.setPointerCapture?.(e.pointerId);}ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';});
  bd.addEventListener('pointerup',e=>{if(!down||down.id!==e.pointerId)return;const d=down;down=null;clearDrag();if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<12)return;suppress=true;const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');if(el&&bd.contains(el)&&el.dataset.square!==d.from)choose(d.from,el.dataset.square);else {s.selection=d.from;exercise()}});
  bd.addEventListener('pointercancel',()=>{down=null;clearDrag()});
  function choose(from,to){
   if(b.moves({square:from,verbose:true}).some(m=>m.to===to&&m.promotion)){s.promotion={from,to};s.selection=from;exercise();return;}
   attempt(from,to);
  }
 }
 async function evaluate(fen,uci){if(isBusy())throw Error('Finish the current game analysis first.');return assess(fen,uci,Math.min(13,Math.max(12,depth())));}
 async function attempt(from,to,promotion){
  const s=session;if(!s||s.working)return;const p=s.p,run=token,b=new Chess(s.fen);let m;
  try{m=b.move({from,to,promotion});}catch{s.selection='';s.status='illegal';s.message='That move is not legal. Select a piece and a highlighted square.';exercise();return;}
  s.selection='';s.attempts++;progress.attempts++;s.shown=b.fen();s.last=m.lan;s.working=true;s.status='working';s.message='';exercise();
  const alive=()=>session===s&&token===run&&isActive();
  try{
   let ok=false,best=null,played=null,why=p.explanation||'',isGame=s.mode==='games';
   if(isGame&&m.lan===p.best)ok=true;
   else if(p.goal&&p.goal!=='engine'&&!isGame)ok=goalMet(p,m,b);
   else {
    const result=await evaluate(s.fen,m.lan);best=result.best;played=result.played;
    ok=nearBest(best.score,played.score,!!p.mateGoal);
    if(p.mateGoal)ok=played.score.mate>0&&played.score.mate<=2-s.step;
    why='Stockfish evaluates '+m.san+' at '+formatScore(played.score)+'; its preferred move '+sanFor(s.fen,best.best)+' is '+formatScore(best.score)+'. '+why;
   }
   if(!alive())return;s.working=false;
   if(!ok){s.status='wrong';s.message=''+m.san+' does not meet the goal. '+(best?'Stockfish found a stronger move.':'Recheck the lesson and look for a different move.');await save();if(alive())exercise();return;}
   progress.correct++;
   s.line.push(m.san);
   // Use real engine PV reply, then require another user move when a lesson is multi-step.
   if(p.steps>1&&s.step+1<p.steps&&!b.isGameOver()){
    let reply=played?.pv?.[1];
    if(!reply){const r=await evaluate(b.fen(),null);reply=r.best.best;}
    if(!alive())return;
    const rm=moveOf(b,reply);s.line.push(rm.san);s.step++;s.fen=b.fen();s.shown='';s.last=rm.lan;s.status='continue';s.message='Stockfish replied '+rm.san+'. Now play the next move.';await save();if(alive())exercise();return;
   }
   if(p.mateGoal&&!b.isCheckmate()){s.status='wrong';s.message='The line did not end in mate. Try again.';s.line.pop();exercise();return;}
   s.status='correct';s.message=(isGame?m.san+' is a strong engine-supported move.':why||m.san+' meets the goal.');
   if(s.mode==='course'){record(progress,p,s.attempts===s.step+1&&!s.hints);}
   else if(s.mode==='topics'){const id='topic:'+p.id;if(!progress.solved[id]){progress.solved[id]=true;progress.xp+=10;}}
   if(isGame){const summary=scoped().find(x=>x.id===p.sid),original=summary?.puzzles.find(x=>x.id===p.id);if(original){original.solved=true;await put('summaries',summary).catch(()=>toast('Could not save puzzle result.'));}}
   await save();if(alive())exercise();
  }catch(err){if(!alive())return;s.working=false;s.status='';s.shown='';s.last='';s.message='Could not check this move: '+err.message+'. Try again.';exercise();}
 }
 async function reveal(){
  const s=session;if(!s||s.working)return;const p=s.p,run=token;s.hints++;s.working=true;s.status='working';s.message='Finding the answer…';exercise();
  try{
   let u=s.mode==='games'?p.best:p.goal==='engine'?(await evaluate(s.fen,null)).best.best:legalAnswers({...p,fen:s.fen})[0];
   if(token!==run||session!==s||!isActive())return;
   s.working=false;s.answer=u;s.status='revealed';s.shown='';s.last='';s.selection='';s.message=(s.mode==='games'||p.goal==='engine'?'Best move: ':'One solution: ')+sanFor(s.fen,u)+'. '+(p.explanation||'Follow the arrow and try the next puzzle.');exercise();
  }catch(err){if(token!==run||!isActive())return;s.working=false;s.status='';s.message='Could not reveal the answer. '+err.message;exercise();}
 }
 return {render,leave,reset:()=>{owner='';reset()}};
}
