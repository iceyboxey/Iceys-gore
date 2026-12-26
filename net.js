// Multiplayer. Every player and NPC is a "body"; whoever's brain is inside a body drives it.
(()=>{
const bodies=new Map();let me=null,myId='',host=false,cur=null,clock=0,ws;const players=new Set();
const makeDummy=spawn;spawn=()=>{};clearDummies=()=>{};   // the tablet can't add or remove bodies online
const who=d=>d.hadBrain?(d.brain?d.brain.who:null):d.bid;
function addBody(bid){if(bodies.has(bid))return;const n=+bid.slice(1);spawned=bid[0]=='p'?n+1:n;makeDummy();
  const d=dummies[dummies.length-1];d.bid=bid;d.pose=null;d.g.position.set(bid[0]=='p'?n-2:n*2-1,0,bid[0]=='p'?.5:-2.5);d.goal.copy(d.g.position);bodies.set(bid,d);d.last=JSON.stringify(cond(d))}
const cond=d=>({a:d.sides.map(s=>[s.arm,s.hand,!!s.tArm,!!s.tHand]),h:d.headOn,s:d.sliced,l:!!d.lidLoose,n:!!d.neckLoose,o:!!d.hadBrain,b:who(d)});
const heldItem=m=>items.find(i=>i.mesh==m);
function dropMesh(m){const i=heldItem(m);if(i){items.splice(items.indexOf(i),1);for(const s of Object.values(sides))if(s.held==i)s.held=null}}
function apply(d,c){
  d.sides.forEach((s,i)=>{[s.arm,s.hand,s.tArm,s.tHand]=c.a[i]});
  if(c.h){if(d.hd.parent!=d.g){dropMesh(d.hd);d.g.add(d.hd);d.hd.position.set(0,HEAD,0);d.hd.quaternion.set(0,0,0,1)}}
  d.headOn=c.h;d.hd.visible=c.h||d.hd.parent!=d.g;
  if(!c.s||c.l){if(d.lid.parent!=d.hd){dropMesh(d.lid);d.hd.add(d.lid);d.lid.position.set(0,.1,0);d.lid.quaternion.set(0,0,0,1)}d.lid.visible=true}
  else if(d.lid.parent==d.hd)d.lid.visible=false;
  d.sliced=c.s;d.lidLoose=c.l;d.neckLoose=c.n;d.disc.visible=c.s;d.hadBrain=c.o;
  if(d.brain&&d.brain.who!=c.b){const i=items.indexOf(d.brain);if(i>=0&&d.brain.seat==d){S.remove(d.brain.mesh);items.splice(i,1)}d.brain=null}
  if(c.o&&c.b&&!d.brain){const b=item('brain',null,brainMesh((bodies.get(c.b)||d).col),headAt(d));b.who=c.b;b.seat=d;b.r=.055;d.brain=b}
  d.last=JSON.stringify(cond(d))}
// Move your view into the body that now holds your brain (or make you a ghost)
function embody(){const next=[...bodies.values()].find(d=>who(d)==me)||null;
  if(next==cur){return}
  for(const s of Object.values(sides))if(s.held||s.body)release(s);
  if(cur){cur.g.visible=true;if(!dummies.includes(cur))dummies.push(cur);cur.goal.copy(cur.g.position)}
  cur=next;torso.visible=!!cur;
  if(!cur){for(const s of Object.values(sides)){s.arm=1;s.hand=1}vel.set(0,0,0);return}
  dummies.splice(dummies.indexOf(cur),1);cur.g.visible=false;for(const s of cur.sides){s.limb.visible=s.mesh.visible=s.bA.visible=s.bH.visible=s.wA.visible=s.wH.visible=false}
  rig.position.x+=cur.g.position.x-head.x;rig.position.z+=cur.g.position.z-head.z;
  Object.values(sides).forEach((s,i)=>{const t=cur.sides[i];s.arm=t.arm;s.hand=t.hand;s.tArm=t.tArm;s.tHand=t.tHand;paint(s,t.cA,t.cH)})}
const msg=m=>ws.readyState==1&&ws.send(JSON.stringify(m));
const arr=v=>v.toArray().map(n=>+n.toFixed(3));
const base=step;
step=function(dt,frame){
  if(me==null)return base(dt,frame);
  // Bodies driven by someone else don't wander
  for(const d of bodies.values()){const w=who(d);if(d!=cur&&w&&(w[0]=='p'||!host))d.goal.copy(d.g.position)}
  const y=rig.position.y;base(dt,frame);
  if(!cur){vel.set(0,0,0);rig.position.y=Math.max(y,shift+.3);torso.visible=false}   // ghost: floats, no body
  for(const b of items)if(b.kind=='brain'&&!b.who&&b.seat)b.who=b.seat.bid;
  if(cur){const e=new T.Euler().setFromQuaternion(hq,'YXZ');cur.g.position.set(head.x,rig.position.y-shift,head.z);cur.g.rotation.set(0,e.y,0);
    Object.values(sides).forEach((s,i)=>{const t=cur.sides[i];t.arm=s.arm;t.hand=s.hand;t.tArm=s.tArm;t.tHand=s.tHand})}
  for(const d of bodies.values()){
    const p=d.pose;if(d!=cur&&p&&!d.rag&&!d.grab){d.g.position.fromArray(p.p);d.g.rotation.set(0,p.y,0);d.g.updateMatrixWorld(true);
      d.sides.forEach((s,i)=>{s.sh.set(s.x*.12,.76,0).applyMatrix4(d.g.matrixWorld);if(!s.arm&&p.w){s.wr.fromArray(p.w[i]);tube(s.limb,s.sh,s.wr);s.mesh.position.copy(s.wr)}})}
    const j=JSON.stringify(cond(d));if(j!=d.last){d.last=j;msg({t:'cond',b:d.bid,c:JSON.parse(j)})}}
  embody();
  if((clock+=dt)>.066){clock=0;for(const d of bodies.values()){const w=who(d);
    if(d==cur)msg({t:'pose',b:d.bid,p:arr(d.g.position),y:d.g.rotation.y,w:Object.values(sides).map(s=>arr(s.pos))});
    else if(host&&w&&w[0]=='n')msg({t:'pose',b:d.bid,p:arr(d.g.position),y:d.g.rotation.y})}}};
function setHost(){host=+me.slice(1)==Math.min(...players)}
const note=t=>{const m=document.getElementById('msg');if(m)m.textContent=t};
ws=new WebSocket((typeof location!='undefined'&&location.protocol=='https:'?'wss://':'ws://')+location.host);
ws.onmessage=ev=>{const m=JSON.parse(ev.data);
  if(m.t=='hi'){me='p'+m.id;players.add(m.id);addBody('n0');addBody('n1');for(const id of m.peers){players.add(id);addBody('p'+id)}addBody(me);
    for(const[b,c]of m.conds){const d=bodies.get(b);if(d)apply(d,c)}setHost();embody();note('Online as player '+(m.id+1)+'. Enter VR or play on phone.')}
  else if(m.t=='join'){players.add(m.id);addBody('p'+m.id);setHost()}
  else if(m.t=='bye'){players.delete(m.id);setHost();const gone='p'+m.id,d=bodies.get(gone);
    // Return any swapped brains before removing the body
    if(d){for(const x of bodies.values())if(x!=d&&(who(x)==gone||who(d)==x.bid)){if(x.brain){S.remove(x.brain.mesh);items.splice(items.indexOf(x.brain),1)}x.hadBrain=false;x.brain=null}
      embody();S.remove(d.g,d.hd,d.lid);for(const s of d.sides)S.remove(s.limb,s.mesh,s.bA,s.bH,s.wA,s.wH);const i=dummies.indexOf(d);if(i>=0)dummies.splice(i,1);bodies.delete(gone)}}
  else if(m.t=='cond'){const d=bodies.get(m.b);if(d){apply(d,m.c);if(d==cur)Object.values(sides).forEach((s,i)=>{[s.arm,s.hand,s.tArm,s.tHand]=m.c.a[i]});embody()}}
  else if(m.t=='pose'){const d=bodies.get(m.b);if(d)d.pose=m}};
ws.onclose=()=>note('Disconnected from the server. Reload to reconnect.');
window.popoffNet={bodies,who,current:()=>cur};
})();
