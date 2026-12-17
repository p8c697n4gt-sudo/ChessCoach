import {Chess,scoreValue,formatScore} from './core.js';
import {Engine} from './engine.js';
const files='abcdefgh', values={p:1,n:3,b:3,r:5,q:9,k:0};
const pieceNames={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
function position(placement,turn='w'){
 const a=Array.from({length:8},()=>Array(8).fill(''));
 for(const [piece,sq] of placement.split(' ').map(x=>[x[0],x.slice(1)]))a[8-Number(sq[1])][files.indexOf(sq[0])]=piece;
 return a.map(row=>row.map(p=>p||'1').join('').replace(/1+/g,x=>String(x.length))).join('/')+' '+turn+' - - 0 1';
}
function ep(moves){const b=new Chess();for(const m of moves.split(' '))b.move(m);return b.fen();}
const seed=(pieces,goal,answer,explanation,hint)=>({fen:position(pieces),goal,answer,explanation,hint});
const eng=(fen,explanation,hint,steps=1)=>({fen,goal:'engine',explanation,hint,steps});
const opening=(moves,explanation,hint)=>eng(ep(moves),explanation,hint);
export const levels=[
 {id:'capture',title:'Capture a piece',icon:'♟',lesson:'A piece can capture an opposing piece on its legal destination. Look for unprotected material.',prompt:'Capture the undefended piece.',seeds:[
 seed('Ka1 kh8 Rc2 nc6','target','c2c6','Your rook travels along the open file and captures the knight.','Look up the c-file.'),
 seed('Ka1 kh8 Bc3 rf6','target','c3f6','The bishop captures diagonally.','Follow the bishop’s diagonal.')]},
 {id:'knights',title:'Knight jumps',icon:'♞',lesson:'Knights jump over other pieces in an L shape: two squares in one direction and one across.',prompt:'Use your knight to win the hanging piece.',seeds:[
 seed('Ka1 kh8 Nd4 qe6 Pc4 Pd5','target','d4e6','The knight jumps over the nearby pawns and wins the queen.','The knight can jump over pieces.'),
 seed('Ka1 kh8 Nc3 re4 Pb3 Pc4','target','c3e4','The knight moves two files and one rank to capture the rook.','Find the L-shaped jump.')]},
 {id:'checks',title:'Give check',icon:'+',lesson:'A check attacks the king. Your opponent must respond; you cannot capture the king.',prompt:'Make a legal move that gives check.',seeds:[
 seed('Ka1 kh8 Rd2','check','d2h2','A rook attacks the king along an open file.','Line up your rook with the king.'),
 seed('Ka1 kg8 Qd3','check','d3g3','The queen gives check along a file or diagonal.','Find a line to the king.')]},
 {id:'mate1',title:'Checkmate in one',icon:'♚',lesson:'Checkmate means the king is in check with no legal escape, capture or block.',prompt:'Deliver checkmate in one move.',seeds:[
 seed('Kf6 kh8 Qg6','mate','g6g7','The queen covers the escape squares while your king protects it.','Use the protection of your king.'),
 seed('Kf6 kh8 Ra7 Rb6','mate','b6b8','The two rooks restrict the king to the last rank.','Use the rooks together.')]},
 {id:'promotion',title:'Pawn promotion',icon:'♛',lesson:'A pawn reaching its final rank promotes to a queen, rook, bishop or knight.',prompt:'Promote your pawn to a queen.',seeds:[
 seed('Ka1 kh5 Pc7','promote','c7c8q','A queen is usually the strongest promotion choice.','Move the pawn to the last rank.'),
 seed('Ka2 kh5 Pf7','promote','f7f8q','Your passed pawn becomes a queen.','The final rank is one step away.')]},
 {id:'opening',title:'Opening principles',icon:'♙',lesson:'Control the centre, develop knights and bishops, and prepare to castle. Several good moves may exist.',prompt:'Find a sound developing or central move.',seeds:[
 opening('e4 e5','Develop efficiently and challenge the centre.','Look for a knight move or a central pawn advance.'),
 opening('d4 d5','Develop a minor piece or challenge the central pawn.','Develop toward the centre.'),
 opening('e4 c5','Choose development and central control against the Sicilian.','A central pawn or knight is a natural candidate.')]},
 {id:'hanging',title:'Hanging material',icon:'◎',lesson:'Before every move, count attackers and defenders. A free piece can be won without a tactical sacrifice.',prompt:'Win the hanging valuable piece.',seeds:[
 seed('Ka1 kh8 Re2 qe6','target','e2e6','The rook captures the undefended queen.', 'Check the open file.'),
 seed('Ka1 kh8 Bf1 qc4','target','f1c4','The exposed queen is on your bishop’s diagonal.','Trace each diagonal.')]},
 {id:'fork',title:'Forks & double attacks',icon:'♞',lesson:'Create two threats with one move, forcing the opponent to choose which to defend.',prompt:'Fork the king and queen with your knight.',seeds:[
 seed('Ka1 kh7 qd7 Nd5','fork','d5f6','The knight checks the king and attacks the queen at the same time.','Find a knight square attacking two targets.'),
 seed('Kb1 ke7 qa7 Nb4','fork','b4c6','The knight attacks the king and queen simultaneously.','A checking knight move can create a double attack.')]},
 {id:'pin',title:'Pins',icon:'↗',lesson:'An absolute pin prevents a piece from moving because doing so exposes its king.',prompt:'Pin the knight to its king.',seeds:[
 seed('Ka1 ke8 ne6 Rh2','pin','h2e2','Your rook pins the knight along the e-file.','Place a sliding piece behind the knight.'),
 seed('Ka1 kh8 nf6 Bc1','pin','c1b2','A bishop can pin a knight on a diagonal to its king.','Line up the bishop, knight and king.')]},
 {id:'skewer',title:'Skewers',icon:'↔',lesson:'A skewer attacks a higher-value piece first; after it moves, capture the piece behind it.',prompt:'Check the king with a queen behind it on the same line.',seeds:[
 seed('Ka1 ke5 qe7 Rh2','skewer','h2e2','The king must move, exposing the queen on the e-file.','Find a rook check along the king–queen line.'),
 seed('Kh2 kc6 qa8 Bf1','skewer','f1g2','A bishop can skewer along a diagonal.','Aim through the king toward the queen.')]},
 {id:'backrank',title:'Back-rank checkmates',icon:'♜',lesson:'A king trapped behind its own pawns can be mated by a rook or queen along the back rank.',prompt:'Deliver back-rank checkmate.',seeds:[
 seed('Ka1 kg8 pf7 pg7 ph7 Re1','backrank','e1e8','The rook controls the eighth rank and the pawns prevent escape.','The king is trapped behind its pawns.'),
 seed('Ka1 kb8 pa7 pb7 pc7 Qh5','backrank','h5e8','The queen mates along the back rank.','Look for a queen move to the top rank.')]},
 {id:'defend',title:'Defence & escaping check',icon:'⛨',lesson:'When checked, consider capturing the attacker, blocking the line, and moving your king. A good defence avoids losing material.',prompt:'Find the strongest legal response to check.',seeds:[
 eng(position('Ke1 ke8 Ra1 re2 Qd1'),'The strongest defence may be to capture the attacker instead of retreating.','Start by checking whether the attacking rook can be taken.'),
 eng(position('Kg1 ka8 Qd2 rb1 Rf1'),'Compare the legal check evasions and protect material.','Can you block or capture the checking rook?')]},
 {id:'discovered',title:'Discovered attacks',icon:'↗',lesson:'Move one piece away to uncover an attack from a bishop, rook or queen behind it.',prompt:'Uncover a rook check by moving the knight.',seeds:[
 seed('Ka1 kh8 Rh1 Nh5 qb6','discover','h5f4','Moving the knight opens the h-file and reveals check from the rook.','The knight blocks your rook’s line.'),
 seed('Ka1 ke8 Re1 Ne4 qh6','discover','e4f6','The knight uncovers a rook check on the e-file.','Move the piece between rook and king.')]},
 {id:'endgame',title:'Endgame technique',icon:'♔',lesson:'Activate your king, advance passed pawns and use opposition in pawn endings.',prompt:'Find the strongest endgame move.',seeds:[
 eng(position('Ke4 ke6 Pd4'),'Use king activity and the pawn to gain ground.','Consider king opposition and pawn advancement.'),
 eng(position('Kc5 kc7 Pa5'),'Make progress without allowing the opposing king to stop the pawn.','Calculate the pawn race and king access.'),
 eng(position('Kf5 kh7 Pg5'),'Keep your king active and support the passed pawn.','Think about the king’s route.')]},
 {id:'position',title:'Positioning & strategy',icon:'◇',lesson:'Improve your least active piece, target weaknesses, manage space and keep your king safe.',prompt:'Find a strong positional move.',seeds:[
 opening('d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3','Improve your development or challenge the centre before starting an attack.','Compare development and central pawn breaks.'),
 opening('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O','Prepare a central break or improve an undeveloped piece.','Consider the centre and your remaining undeveloped pieces.'),
 opening('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5','Choose a move that handles the central tension while improving your position.','Look at the centre and king safety.')]},
 {id:'mate2',title:'Calculate mate in two',icon:'♚',lesson:'Calculate your move, the opponent’s best reply, then the finishing move. Do not assume they cooperate.',prompt:'Find the forced mate in two (or faster).',seeds:[
 {...eng(position('Kf6 kh8 Qa3'),'Restrict the king, then finish the mating net.','Look for a move that leaves the king with no useful escape.',2),mateGoal:true},
 {...eng(position('Kc6 ka8 Qg4'),'Coordinate king and queen to finish the mating net.','Calculate the king’s possible replies.',2),mateGoal:true}]},
 {id:'advanced',title:'Calculate a tactical line',icon:'⚡',lesson:'Calculate forcing moves in advance. The engine will play a reply, then ask for your next move.',prompt:'Find the best continuation through two of your moves.',seeds:[
 eng(ep('e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5'),'Calculate forcing checks and captures rather than reacting automatically.','Look for threats against the exposed king and queen.',2),
 eng(ep('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5'),'Consider checks and forcing captures in this sharp opening position.','Examine the weak f7 square.',2),
 eng(ep('e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4'),'Calculate the tactical response to the captured central pawn.','Look at the open e-file.',2)]}
];
// Additional rule and tactical lessons are inserted in their natural learning order.
levels.splice(5,0,
 {id:'castle',title:'Castling & king safety',icon:'♔',lesson:'Castling moves the king and rook together. Neither may have moved, the path must be clear, and the king cannot cross an attacked square.',prompt:'Castle legally.',seeds:[
  ...['e4 e5 Nf3 Nc6 Bc4 Nf6','d4 d5 Nf3 Nf6 e3 e6 Bd3 Bd6','e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6'].map(m=>({fen:ep(m),goal:'castle',explanation:'Castling places your king behind its pawns and brings a rook into play.',hint:'Move the king two squares toward the rook.'}))]},
 {id:'enpassant',title:'En passant',icon:'♟',lesson:'When a neighboring pawn advances two squares past your pawn, you may capture it as if it had moved one square. Only on the very next turn.',prompt:'Capture en passant.',seeds:[
  ...['e4 a6 e5 d5','d4 a6 d5 e5','h4 a6 h5 g5'].map(m=>({fen:ep(m),goal:'enpassant',explanation:'The opposing pawn is taken from the neighboring file even though your pawn lands on the empty square behind it.',hint:'Move diagonally behind the pawn that just advanced.'}))]});
levels.splice(levels.findIndex(l=>l.id==='endgame'),0,
 {id:'defender',title:'Remove the defender',icon:'⚔',lesson:'Sometimes a piece guards a key square or piece. Capturing it can make another tactic possible.',prompt:'Capture the piece guarding the queen.',seeds:[
  seed('Ka1 kh8 qe6 nd4 Bc3','target','c3d4','The knight protects the queen on e6. Capture the knight to remove that defender.','Find which knight guards the queen.'),
  seed('Ka1 kh8 qg7 bf6 Rf2','target','f2f6','Capture the bishop guarding the queen on g7.','The bishop blocks your rook’s line.')]});
levels.splice(levels.findIndex(l=>l.id==='position'),0,
 {id:'stalemate',title:'Avoid stalemate',icon:'=',lesson:'If the opponent has no legal moves but is not in check, the game is drawn. When winning, keep an escape square or give mate.',prompt:'Play a winning queen move without stalemating the king.',seeds:[
  {...eng(position('Kf6 kh8 Qg5'),'Keep the opponent’s king mobile until you can deliver checkmate.','Watch the king’s escape squares before moving.'),goal:'avoid-stalemate'},
  {...eng(position('Kc6 ka8 Qb4'),'Avoid trapping the king without check.','Calculate the king’s legal moves after your queen move.'),goal:'avoid-stalemate'}]});
function transform(sq,variant){return files[variant&1?7-files.indexOf(sq[0]):files.indexOf(sq[0])]+(variant&2?9-Number(sq[1]):sq[1]);}
function variation(seed,v){
 const b=new Chess(seed.fen);
 // Castling/ep and real opening positions retain their original board.
 if(seed.fen.split(' ')[2]!=='-'||seed.fen.split(' ')[3]!=='-'||seed.fen.split(' ')[5]!=='1')return {...seed};
 const pieces=b.board().flat().filter(Boolean).map(p=>{let c=(v&2)?(p.color==='w'?'b':'w'):p.color;return (c==='w'?p.type.toUpperCase():p.type)+transform(p.square,v);}).join(' ');
 return {...seed,fen:position(pieces,(v&2)?(b.turn()==='w'?'b':'w'):b.turn()),answer:seed.answer?transform(seed.answer.slice(0,2),v)+transform(seed.answer.slice(2,4),v)+seed.answer.slice(4):undefined};
}
export function pool(level){
 const seen=new Set(),out=[];
 for(let v=0;v<4;v++)for(let i=0;i<level.seeds.length;i++){const p=variation(level.seeds[i],v);if(seen.has(p.fen))continue;seen.add(p.fen);out.push({...p,id:level.id+'-'+i+'-'+v,topic:level.id,side:new Chess(p.fen).turn(),prompt:level.prompt,
 // Coordinate-specific hints refer to original orientation only.
 hint:v&&level.seeds[i].fen!==p.fen?level.lesson:p.hint,explanation:v&&level.seeds[i].fen!==p.fen?level.lesson:p.explanation});}
 return out;
}
export function moveOf(b,uci){return b.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});}
function aligned(from,mid,end){let x=s=>files.indexOf(s[0]),y=s=>+s[1];let dx=x(mid)-x(from),dy=y(mid)-y(from),ex=x(end)-x(mid),ey=y(end)-y(mid);return dx*ey===dy*ex&&dx*ex+dy*ey>0}
function slides(m,a,c){let dx=Math.abs(files.indexOf(a[0])-files.indexOf(c[0])),dy=Math.abs(+a[1]-+c[1]);return (m.piece==='q'||m.piece==='r')&&(!dx||!dy)||(m.piece==='q'||m.piece==='b')&&dx===dy;}
export function goalMet(p,m,b){
 switch(p.goal){
 case 'target':return m.lan===p.answer;
 case 'check':return b.inCheck();
 case 'castle':return m.san==='O-O'||m.san==='O-O-O';
 case 'enpassant':return m.isEnPassant();
 case 'avoid-stalemate':return m.piece==='q'&&!b.isStalemate()&&!b.isInsufficientMaterial()&&!b.moves({verbose:true}).some(x=>x.captured==='q');
 case 'mate':return b.isCheckmate();
 case 'backrank':return b.isCheckmate()&&m.to[1]===(m.color==='w'?'8':'1');
 case 'promote':return m.promotion==='q';
 case 'fork':return m.piece==='n'&&b.inCheck()&&b.board().flat().some(t=>t?.color!==m.color&&t?.type==='q'&&b.attackers(t.square,m.color).includes(m.to));
 case 'pin':case 'skewer':{
  const enemy=b.board().flat().filter(t=>t&&t.color!==m.color),k=enemy.find(t=>t.type==='k');if(!k||!slides(m,m.to,k.square))return false;
  if(p.goal==='pin')return enemy.some(t=>t.type==='n'&&aligned(m.to,t.square,k.square)&&b.attackers(t.square,m.color).includes(m.to)&&!b.inCheck());
  return b.inCheck()&&enemy.some(t=>t.type==='q'&&aligned(m.to,k.square,t.square)&&b.attackers(k.square,m.color).includes(m.to));
 }
 case 'discover':return m.piece==='n'&&b.inCheck()&&b.board().flat().some(t=>t?.type==='k'&&t.color!==m.color&&b.attackers(t.square,m.color).some(s=>b.get(s)?.type==='r'));
 default:return false;
 }
}
export function legalAnswers(p){const b=new Chess(p.fen);return b.moves({verbose:true}).filter(m=>{const c=new Chess(p.fen);const move=moveOf(c,m.lan);return goalMet(p,move,c)}).map(m=>m.lan);}
export function nearBest(best,played,strict=false){
 if(best.mate!=null){if(best.mate>0)return played.mate>0&&played.mate<=best.mate+(strict?0:1);return played.mate==null||played.mate<=best.mate;}
 if(played.mate!=null)return played.mate>0;
 return scoreValue(best)-scoreValue(played)<=(strict?35:60);
}
export async function assess(fen,uci,depth=13,factory){
 const e=new Engine(factory);try{await e.init();const best=await e.analyze(fen,depth);const played=uci?(best.best===uci?best:await e.analyze(fen,depth,uci)):null;return {best,played};}finally{e.close();}
}
export const levelGoal=l=>Math.min(3,pool(l).length);
export const freshProgress=()=>({solved:{},attempts:0,correct:0,xp:0});
export function unlocked(progress){let i=0;while(i<levels.length&&pool(levels[i]).filter(p=>progress.solved[p.id]).length>=levelGoal(levels[i]))i++;return i;}
export function record(progress,p,firstTry){if(!progress.solved[p.id]){progress.solved[p.id]=true;progress.xp+=firstTry?30:15;}return progress;}
