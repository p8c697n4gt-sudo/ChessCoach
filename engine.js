import {classify,sanFor,summary} from './core.js';
export class Engine{
 constructor(workerFactory=()=>new Worker(new URL('./vendor/stockfish-19-lite-single.js',import.meta.url))){
  this.worker=workerFactory();this.waiter=null;this.id='Stockfish';this.worker.onmessage=e=>{for(const l of String(e.data).split('\n'))this.line(l.trim())};this.worker.onerror=e=>this.fail(Error(e.message||'Stockfish failed to load'));
 }
 line(l){if(l.startsWith('id name '))this.id=l.slice(8);if(this.waiter)this.waiter.handle(l);}
 fail(e){if(this.waiter){const w=this.waiter;this.waiter=null;clearTimeout(w.timer);w.reject(e)}}
 send(s){this.worker.postMessage(s);}
 wait(command,until,collect=()=>{},timeout=90000){if(this.waiter)return Promise.reject(Error('Engine already busy'));return new Promise((resolve,reject)=>{const timer=setTimeout(()=>this.fail(Error('Engine timed out')),timeout);this.waiter={timer,reject,handle:l=>{collect(l);if(until(l)){clearTimeout(timer);this.waiter=null;resolve(l)}}};this.send(command)})}
 async init(){await this.wait('uci',l=>l==='uciok');this.send('setoption name UCI_ShowWDL value true');this.send('setoption name Hash value 32');await this.wait('isready',l=>l==='readyok');}
 async analyze(fen,depth,root,history=[]){this.send('position fen '+fen+(history.length?' moves '+history.join(' '):''));let info=null;const end=await this.wait('go depth '+depth+(root?' searchmoves '+root:''),l=>l.startsWith('bestmove '),l=>{if(!l.startsWith('info depth ')||l.includes(' upperbound')||l.includes(' lowerbound'))return;let d=l.match(/\bdepth (\d+)/),s=l.match(/\bscore (cp|mate) (-?\d+)/),w=l.match(/\bwdl (\d+) (\d+) (\d+)/),pv=l.match(/\bpv (.+)/);if(d&&s&&pv){info={depth:+d[1],score:{[s[1]]:+s[2],wdl:w?w.slice(1).map(Number):null},pv:pv[1].split(/\s+/)}}});if(!info)throw Error('Engine returned no evaluation');return {...info,best:end.split(' ')[1]};}
 close(){this.fail(Error('Analysis cancelled'));this.worker.terminate();}
}
export async function reviewGame(game,depth,onProgress=()=>{},onEngine=()=>{},factory){
 const engine=new Engine(factory);onEngine(engine);try{await engine.init();let rows=[],history=[];
 for(let i=0;i<game.moves.length;i++){let m=game.moves[i],uci=m.from+m.to+(m.promotion||'');let b=await engine.analyze(game.initial,depth,null,history),p=b.best===uci?b:await engine.analyze(game.initial,depth,uci,history);
 rows.push({ply:i+1,move:Math.floor(i/2)+1,side:m.color,fen:m.before,after:m.after,uci,san:m.san,bestUci:b.best,bestSan:sanFor(m.before,b.best),bestScore:b.score,playedScore:p.score,pv:b.pv,playedPv:p.pv,label:classify(b.score,p.score,b.best===uci),depth:b.depth});history.push(uci);onProgress(i+1,game.moves.length,rows.at(-1));}
 let now=Date.now();return {review:{...game,rows,depth,engine:engine.id,savedAt:now,retentionAt:now,pinned:false},summary:summary(game,rows)};
 }finally{engine.close()}
}
