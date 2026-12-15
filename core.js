import {Chess} from './vendor/chess.js';
export {Chess};
export const DAY=86400000;
export const categories=['Best','Excellent','Good','Inaccuracy','Mistake','Blunder'];
export const defaults={username:'ImHxwie',depth:globalThis.matchMedia?.('(pointer: coarse)').matches?12:15,retention:7};
export const completed=new Set(['1-0','0-1','1/2-1/2']);
export function parseGame(pgn,user,meta={}){
 const chess=new Chess(); chess.loadPgn(pgn);
 const h=chess.getHeaders(), moves=chess.history({verbose:true});
 if(!completed.has(h.Result)||!moves.length) throw Error('Only completed standard chess games with a final result can be reviewed.');
 const username=user.trim().toLowerCase();
 const side=h.White?.toLowerCase()===username?'w':h.Black?.toLowerCase()===username?'b':null;
 if(!side) throw Error('This PGN does not contain '+user+'. Check your username in Settings.');
 const normalized=[h.White,h.Black,h.Date,h.UTCTime,h.Result,moves.map(m=>m.lan).join(' ')].join('|');
 let hash=2166136261; for(const c of normalized) hash=Math.imul(hash^c.charCodeAt(0),16777619);
 const id=meta.url||('pgn-'+(hash>>>0).toString(16));
 return {id,fingerprint:'pgn-'+(hash>>>0).toString(16),pgn,side,white:h.White,black:h.Black,opponent:side==='w'?h.Black:h.White,username:user,result:h.Result==='1/2-1/2'?'Draw':(h.Result==='1-0')===(side==='w')?'Win':'Loss',date:meta.end_time?meta.end_time*1000:(Date.parse((h.UTCDate||h.Date||'').replaceAll('.','-')+'T'+(h.UTCTime||'00:00:00')+'Z')||Date.now()),rating:Number(side==='w'?h.WhiteElo:h.BlackElo)||null,opponentRating:Number(side==='w'?h.BlackElo:h.WhiteElo)||null,time:meta.time_class||h.TimeControl||'',opening:h.ECOUrl?.split('/').pop()?.replaceAll('-',' ')||h.Opening||h.ECO||'',url:meta.url||'',moves,initial:moves[0].before};
}
export function expired(r,retention,now=Date.now()){return !r.pinned&&Number(retention)>0&&now-(r.retentionAt||r.savedAt)>=Number(retention)*DAY;}
export function scoreValue(s){return s.mate!=null?(s.mate>0?10000-Math.abs(s.mate):s.mate<0?-10000+Math.abs(s.mate):-10000):s.cp??0;}
export function expectation(s){if(s.wdl) return (s.wdl[0]+s.wdl[1]*.5)/1000; return 1/(1+Math.exp(-scoreValue(s)/160));}
export function classify(best,played,same){if(same)return 'Best'; const loss=Math.max(0,expectation(best)-expectation(played)); return loss>=.20?'Blunder':loss>=.10?'Mistake':loss>=.05?'Inaccuracy':loss>=.02?'Good':'Excellent';}
export function numeric(s){return s.mate!=null?(s.mate>0?12:-12):Math.max(-12,Math.min(12,(s.cp||0)/100));}
export function formatScore(s){return s.mate!=null?'M'+(s.mate>0?'+':'')+s.mate:(s.cp>=0?'+':'')+(s.cp/100).toFixed(2);}
export function sanFor(fen,uci){try{return new Chess(fen).move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}).san}catch{return uci}}
export function lineFor(fen,pv){const b=new Chess(fen);let out=[];for(const u of pv.slice(0,8)){try{out.push(b.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch{break}}return out.join(' ')}
export function coaching(m){const b=new Chess(m.fen), best=m.bestUci, played=m.uci; if(!best)return 'This is a terminal position.';
 let bm,pm;try{bm=b.move({from:best.slice(0,2),to:best.slice(2,4),promotion:best[4]});}catch{return 'Review the engine variation.'}
 const isCheck=b.inCheck(), isMate=b.isCheckmate();const bestLine=lineFor(m.fen,m.pv||[]);
 let kind=isMate?'delivers checkmate':isCheck?'gives check':bm.captured?'captures a '+({p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[bm.captured]):bm.san.includes('O-O')?'castles to protect the king':'improves the engine evaluation';
 if(best===played)return 'Stockfish agrees with the move: '+bm.san+' '+kind+'.';
 const after=new Chess(m.fen);try{pm=after.move({from:played.slice(0,2),to:played.slice(2,4),promotion:played[4]});}catch{}
 let detail='';const reply=m.playedPv?.[1];if(reply&&pm){try{const rm=after.move({from:reply.slice(0,2),to:reply.slice(2,4),promotion:reply[4]});if(rm.captured)detail=' The engine reply '+rm.san+' captures material.';else if(after.inCheck())detail=' The engine reply '+rm.san+' gives check.';}catch{}}
 return bm.san+' '+kind+'. '+(m.label==='Blunder'||m.label==='Mistake'?'Compare the forcing line before committing. ':'')+detail+(bestLine?' Suggested line: '+bestLine+'.':'');
}
export function summary(g,rows){const own=rows.filter(r=>r.side===g.side);const counts=Object.fromEntries(categories.map(k=>[k,own.filter(r=>r.label===k).length]));const accuracy=own.length?100*(1-own.reduce((s,r)=>s+Math.max(0,expectation(r.bestScore)-expectation(r.playedScore)),0)/own.length):0;return {id:g.id,username:g.username,date:g.date,opponent:g.opponent,result:g.result,rating:g.rating,counts,accuracy,moves:own.length,puzzles:own.filter(r=>['Mistake','Blunder'].includes(r.label)).map(r=>({id:g.id+':'+r.ply,fen:r.fen,best:r.bestUci,san:r.bestSan,side:g.side,opponent:g.opponent,move:r.move,solved:false}))};}
export async function fetchGames(username,fetcher=fetch){
 if(!/^[\w-]{1,40}$/.test(username))throw Error('Enter a valid Chess.com username.');
 const get=async u=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);try{let r=await fetcher(u,{cache:'no-store',signal:ctrl.signal});if(!r.ok)throw Error('Chess.com returned HTTP '+r.status);return await r.json()}finally{clearTimeout(timer)}};
 const base='https://api.chess.com/pub/player/'+encodeURIComponent(username.toLowerCase())+'/games';
 let a=await get(base+'/archives');let result=[];
 for(const url of (a.archives||[]).slice(-2).reverse()){if(!url.startsWith(base+'/'))continue;const batch=await get(url);for(const x of batch.games||[]){if(x.rules!=='chess'||!x.end_time||!x.pgn)continue;try{result.push(parseGame(x.pgn,username,x))}catch{}}if(result.length>=25)break;}
 return result.sort((a,b)=>b.date-a.date).slice(0,60);
}
