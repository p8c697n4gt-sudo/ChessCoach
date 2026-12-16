import {Chess,expectation,formatScore,lineFor} from './core.js';
const cap=(v,l,h)=>Math.min(h,Math.max(l,v));
const names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const band=p=>p>=.72?'winning':p<=.28?'losing':'competitive';
const scoreFor=(m,s,side)=>m.side===side?s:{...s,cp:s.cp==null?undefined:-s.cp,mate:s.mate==null?undefined:-s.mate,wdl:s.wdl?[s.wdl[2],s.wdl[1],s.wdl[0]]:null};
export const evalFor=(m,s,side)=>formatScore(scoreFor(m,s,side));
export function impact(m,side){
 const before=expectation(scoreFor(m,m.bestScore,side)),after=expectation(scoreFor(m,m.playedScore,side));
 const shift=after-before,loss=Math.max(0,expectation(m.bestScore)-expectation(m.playedScore));
 const mateMiss=m.bestScore.mate>0&&!(m.playedScore.mate>0);
 const mateAllowed=!(m.bestScore.mate<0)&&m.playedScore.mate<0;
 const cpGap=m.bestScore.cp!=null&&m.playedScore.cp!=null?Math.max(0,m.bestScore.cp-m.playedScore.cp):0;
 const substantial=loss>=.12||mateMiss||mateAllowed||(cpGap>=170&&Math.min(Math.abs(m.bestScore.cp),Math.abs(m.playedScore.cp))<350);
 const kind= m.side===side?(mateMiss?'Missed checkmate':mateAllowed?'Allowed a mating attack':band(before)==='winning'&&band(after)!=='winning'?'Winning advantage lost':band(before)!=='losing'&&band(after)==='losing'?'Fell behind':'Missed opportunity'):(mateMiss?'Opponent missed mate':mateAllowed?'Opponent allowed mate':band(after)==='winning'&&band(before)!=='winning'?'Winning chance opened':band(before)==='losing'&&band(after)!=='losing'?'Back in the game':'Opponent mistake');
 return {before,after,shift,loss,cpGap,kind,substantial,priority:loss+((mateMiss||mateAllowed)?.28:0)+(band(before)!==band(after)?.13:0)+Math.min(cpGap/3000,.15)};
}
function moveIn(b,u){try{return b.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch{return null}}
function tactical(m){
 const b=new Chess(m.fen), bm=moveIn(b,m.bestUci);if(!bm)return null;
 if(b.isCheckmate())return 'checkmate';
 if(bm.captured&&bm.captured!=='p')return 'material';
 if(b.inCheck())return 'check';
 return null;
}
export function keyMoments(review,limit=8){
 const all=review.rows.map((m,i)=>({i,m,...impact(m,review.side)}));
 let selected=all.filter(x=>x.substantial&&x.m.bestUci!==x.m.uci).sort((a,b)=>b.priority-a.priority);
 // Preserve at least one decisive moment from each side where relevant, and one genuinely executed tactic if available.
 let chosen=selected.slice(0,Math.max(1,limit-1));
 if(limit>=3){for(const color of ['w','b']){const best=selected.find(x=>x.m.side===color);if(best&&!chosen.some(x=>x.m.side===color))chosen[chosen.length-1]=best;}}
 const good=all.filter(x=>x.m.side===review.side&&x.m.bestUci===x.m.uci&&tactical(x.m)).sort((a,b)=>{
  const rank=x=>tactical(x.m)==='checkmate'?3:tactical(x.m)==='material'?2:1;
  return rank(b)-rank(a)||b.after-a.after;
 })[0];
 if(good&&chosen.length<limit)chosen.push({...good,kind:tactical(good.m)==='checkmate'?'Checkmate delivered':'Strong tactical move',strength:true});
 if(!good&&selected.length>chosen.length&&chosen.length<limit)chosen.push(selected[chosen.length]);
 if(!chosen.length&&all.length){const x=all.filter(x=>x.m.side===review.side).sort((a,b)=>b.loss-a.loss)[0]||all[0];chosen.push({...x,kind:x.loss>.02?'Review opportunity':'Solid play',strength:x.loss<=.02})}
 return chosen.sort((a,b)=>a.i-b.i);
}
export function gameOverview(review,moments){
 const own=moments.filter(x=>x.m.side===review.side&&!x.strength).sort((a,b)=>b.priority-a.priority);
 const best=own[0], peak=review.rows.reduce((n,m)=>Math.max(n,expectation(scoreFor(m,m.playedScore,review.side))),0);
 const result=review.result==='Win'?'You won':review.result==='Loss'?'You lost':'The game ended in a draw';
 if(!best)return result+'. '+(peak>=.72?'You created a strong advantage.':'The review highlights your strongest play.')+' Explore the selected moments below.';
 const move=best.m.move+(best.m.side==='b'?'…':'.')+best.m.san;
 return result+'. '+(peak>=.72?'You reached a winning evaluation during the game. ': '')+'Your biggest missed opportunity was '+move+'. '+(best.kind==='Winning advantage lost'?'You let a winning position slip.':best.kind==='Missed checkmate'?'You had a mating continuation.':'Compare the played move with the engine’s recommendation.');
}
function describeMove(m,b,side){
 const move=moveIn(b,m);if(!move)return null;
 const who=names[move.piece],dest=move.to;
 return {move,phrase:move.san.startsWith('O-O')?'king castles':who+' '+(move.captured?'captures the '+names[move.captured]+' on ':'moves to ')+dest,check:b.inCheck(),mate:b.isCheckmate()};
}
function targets(b,square,color){const out=[];if(!b.attackers)return out;for(const row of b.board())for(const p of row){if(!p||p.color===color||p.type==='p')continue;try{if(b.attackers(p.square,color).includes(square))out.push(names[p.type]+' on '+p.square)}catch{}}return out;}
export function explanation(m,side){
 const own=m.side===side,actor=own?'You':'Your opponent',subject=own?'your':'their',a=impact(m,side);
 const b=new Chess(m.fen),playedBoard=new Chess(m.fen), best=describeMove(m.bestUci,b,m.side),actual=describeMove(m.uci,playedBoard,m.side);
 if(!best||!actual)return 'Review this position with the engine continuation.';
 const same=m.bestUci===m.uci, parts=[];
 if(same){
  if(best.mate)return actor+' delivered checkmate. '+(own?'Excellent finish.':'Look for an earlier opportunity to defend.') ;
  parts.push(actor+' played the engine’s top choice, '+m.san+'.');
 }else{
  if(a.kind==='Winning advantage lost')parts.push('This move gave up a winning advantage.');
  else if(a.kind==='Fell behind')parts.push('This move put you in a losing position.');
  else if(a.kind==='Winning chance opened')parts.push('Your opponent gave you a winning opportunity.');
  else if(a.kind==='Back in the game')parts.push('Your opponent let you back into the game.');
  else if(a.loss>=.10||a.substantial)parts.push(actor+' missed a stronger continuation.');
  else parts.push(actor+' played '+m.san+'. The alternatives are close in evaluation.');
  const reply= m.playedPv?.[1] ? describeMove(m.playedPv[1],playedBoard,m.side==='w'?'b':'w') : null;
  if(reply?.mate)parts.push('The engine shows '+reply.move.san+' as immediate checkmate in reply.');
  else if(reply?.move.captured)parts.push('In the engine line, the reply '+reply.move.san+' captures '+(own?'your':'their')+' '+names[reply.move.captured]+' on '+reply.move.to+'.');
  else if(reply?.check)parts.push('The reply '+reply.move.san+' gives check and forces a response.');
  parts.push('Instead, '+(own?'play ':'they could have played ')+m.bestSan+'. The '+best.phrase+'.');
 }
 if(best.mate)parts.push('That move delivers checkmate immediately.');
 else if(m.bestScore.mate>0&&m.bestScore.mate<=10)parts.push('The engine finds mate in '+m.bestScore.mate+' with best play.');
 else {
  const t=targets(b,best.move.to,m.side);
  if(t.length>=2)parts.push('The '+names[best.move.piece]+' attacks '+t.slice(0,3).join(' and ')+'.');
  else if(best.check)parts.push('It gives check, limiting the opponent’s replies.');
  else if(best.move.captured&&same)parts.push('It captures the '+names[best.move.captured]+' on '+best.move.to+'.');
  else if(best.move.san.startsWith('O-O'))parts.push('Castling improves king safety and connects development.');
  else if(t.length===1)parts.push('It attacks the '+t[0]+'.');
 }
 if(!same&&a.loss>=.10)parts.push('Before committing, check for forcing moves: checks, captures and threats.');
 return parts.join(' ');
}
export function variationPositions(m){const b=new Chess(m.fen),result=[];for(const u of (m.pv||[]).slice(0,8)){const move=moveIn(b,u);if(!move)break;result.push({fen:b.fen(),uci:u,san:move.san})}return result;}
export function speakable(text){return text.replace(/\bO-O-O\b/g,'castles queenside').replace(/\bO-O\b/g,'castles kingside').replace(/\b([KQRBN])?(?:([a-h][1-8]?)?x)?([a-h][1-8])([+#])?/g,(full,p,origin,square,check)=>{if(full.length<2)return full;return (p?({K:'king',Q:'queen',R:'rook',B:'bishop',N:'knight'}[p])+' ':'')+(full.includes('x')?' takes ':'')+square[0]+' '+square[1]+(check==='#'?' checkmate':check==='+'?' check':'')});}
