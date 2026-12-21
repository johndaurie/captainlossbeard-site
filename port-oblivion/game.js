'use strict';
const music=new Audio('shanty.mp3'),voice=new Audio('loss.mp3');music.loop=true;music.volume=.23;
const man=hero.g.position,ship=boat.position,foe=enemy.position;
const radar=$('radar').getContext('2d'),keys={},particles=[],shots=[];
let stage=0,playing=false,started=false,sea=false,muted=false,coins=0,hp=100,heat=0,grace=0,stun=0,attack=0,hurt=0,alarm=0,clock=0,phase=0,yaw=0,tilt=.57,padX=0,padY=0,foeHp=6,fire=0,info=false,timer=0,losses=0,ringIndex=0,ctx,last=performance.now(),speed=0;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),here=()=>sea?ship:man,mainDock=V(0,0,48),eastDock=V(65,0,66),buoys=[V(-16,0,70),V(3,0,94),V(34,0,103)];
const opening=$('story').textContent;
const manual='Move with WASD or the left stick. Follow turns as you move. Lift and push again to steer from the new view. Tap Follow for Wide or Free. Drag with another finger to look. Hold Shift or Sprint to run. Space attacks. E uses nearby objects. On deck, fire within 42 m of the patrol.\n\nThinking about The Game means you lose. Say it aloud and press Q or “I lost” to distract the watch. Gold marks your mission. Purple stalls offer smuggling jobs. White dots mark loot.';
function message(s,d=3){$('msg').hidden=false;$('msg').textContent=s;timer=d}
function tone(f,d=.2){
 if(muted||!ctx)return;let o=ctx.createOscillator(),a=ctx.createGain(),t=ctx.currentTime;
 o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.23,t+d);
 a.gain.setValueAtTime(.3,t);a.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(a);a.connect(ctx.destination);o.start();o.stop(t+d)
}
function clearKeys(){for(let k in keys)keys[k]=false;stickPointer=lookPointer=null;keyTravel=false;padX=padY=0;$('nub').style.transform='none'}
function pause(){
 if(!playing)return;save();playing=false;music.pause();voice.pause();clearKeys();$('hud').hidden=true;$('cover').hidden=false;
 $('heading').innerHTML='Watch<br><i>paused</i>';$('story').textContent=info?manual:goal().title+' · '+goal().task;$('play').textContent='Resume'
}
$('how').onclick=()=>{info=!info;$('story').textContent=info?manual:started?goal().task:menuStory;$('how').textContent=info?'Back':'Controls'};
$('pause').onclick=pause;
$('play').onclick=()=>{
 playing=true;info=false;$('how').textContent='Controls';$('cover').hidden=true;$('hud').hidden=false;
 if(!muted)music.play().catch(()=>{});try{ctx??=new(window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch{}
 if(!started){started=true;message('Follow camera · Gold for story · Purple for smuggling',4)}last=performance.now()
};
$('sound').onclick=()=>{muted=!muted;voice.muted=music.muted=muted;if(!muted)music.play().catch(()=>{});$('sound').textContent=muted?'Sound off':'Sound on'};
onblur=pause;document.onvisibilitychange=()=>{if(document.hidden)pause()};
function inland(x,z){
 if(abs(x)<45.9&&abs(z)<39.95||abs(x)<2.18&&z>39&&z<48.42)return 1;
 if(abs(x-65)<17.9&&abs(z-91)<16.95||abs(x-65)<2.18&&z>65.55&&z<75)return 2;
 return 0
}
function nearWall(x,z){return walls.some(b=>abs(x-b.x)<b.w&&abs(z-b.z)<b.d)}
function walkable(x,z){return inland(x,z)&&!nearWall(x,z)}
function navigable(x,z){return abs(x)<110&&abs(z)<121&&!(abs(x)<48&&abs(z)<42)&&!(abs(x-65)<20&&abs(z-91)<19)&&!(abs(x)<3&&z>39&&z<50)&&!(abs(x-65)<3&&z>64&&z<76)}
function move(p,x,z,ok){if(ok(p.x+x,p.z))p.x+=x;if(ok(p.x,p.z+z))p.z+=z}
function goal(){
 let island=inland(man.x,man.z);if(courier>=0)return {title:'Smuggling · '+Math.ceil(deadline)+'s',task:'Deliver to the purple stall',pos:markets[courier]};
 const nav=(title,task,pos)=>({title,task,pos});
 if(stage<3&&!sea&&island===2)return nav('The getaway','Board your ship',ship);
 if(stage===0&&sea)return nav('01 · The ledger','Dock at the main pier',mainDock);if(stage===0)return nav('01 · The ledger','Steal the Governor’s ledger',loot[0].position);
 if(sea&&stage<3)return nav('Port Oblivion','Dock at the main pier',mainDock);
 if(stage===1)return nav('02 · The oldest trick','Announce your loss near a guard',watch.find(a=>a.g.visible)?.g.position||man);
 if(stage===2)return nav('03 · Bad news','Ring the town bell',bell.position);
 if(stage===8&&sea)return nav('Homeward','Dock at the main pier',mainDock);
 if(stage===8&&island===2)return nav('Homeward','Board your ship',ship);
 if(stage===8)return nav('08 · Rule three','Shout your loss at the bell',bell.position);
 if(stage===9)return nav('Free roam','Visit purple stalls for smuggling jobs',null);
 if(!sea){
 if(stage===7&&island===2)return nav('07 · Homeward','Board your ship',ship);
 if(stage===7&&island===1)return nav('07 · The vault','Board your ship',ship);
 if(stage===6&&island===2)return nav('06 · Skull Cay','Open the vault',loot[7].position);
 if(stage===6&&island===1)return nav('06 · Skull Cay','Board your ship',ship);
 if(stage===5||stage===4||stage===3)return nav('04 · The getaway','Board your ship',ship)
 }
 if(stage===3)return nav('04 · The getaway','Sail through the gold markers · '+ringIndex+'/3',buoys[ringIndex]);
 if(stage===4)return nav('05 · The blockade','Sink the patrol · '+foeHp+' hits left',foe);
 if(stage===5)return nav('06 · Skull Cay','Dock at Skull Cay',eastDock);
 if(stage===6)return nav('06 · Skull Cay','Return to Skull Cay',eastDock);
 return nav('07 · Homeward','Return to Port Oblivion',mainDock)
}
function spawnGuard(){
 let a=watch.find(b=>!b.g.visible);if(!a||sea)return;
 for(let i=0;i<80;i++){
 let r=6+rnd()*7,an=rnd()*pi*2,x=man.x+sin(an)*r,z=man.z+cos(an)*r;
 if(walkable(x,z)&&inland(x,z)===inland(man.x,man.z)){
 a.g.position.set(x,0,z);a.g.visible=true;a.life=3;a.strike=.7;a.path=[];a.next=0;return
 }}
}
function alertWatch(n){heat=Math.min(3,heat+n);alarm=18;spawnGuard();spawnGuard()}
function clearWatch(){heat=0;for(let a of watch)a.g.visible=false}
function flash(p,col,n=12){
 for(let i=0;i<n;i++){
 let m=mesh(scene,'gem',col,p.x,1.2,p.z,.13,.2,.13);particles.push({m,v:V(rnd()*5-2.5,rnd()*4,rnd()*5-2.5),t:.55})
 }}
function confess(){
 if(!playing||grace>0)return;
 losses++;grace=15;stun=5;fire=Math.max(fire,2);
 voice.currentTime=0;if(!muted)voice.play().catch(()=>{});
 if(!sea){
 if(stage===1&&watch.some(a=>a.g.visible&&gap(man,a.g.position)<12)){stage=2;grace=8}
 if(stage===8&&gap(man,bell.position)<4){
 stage=9;coins+=500;clearWatch();flash(man,brass,45);message('Port Oblivion lost The Game. You earned 500 gold. Free roam unlocked!',7);return}
 alertWatch(1)
 }
 message('“I lost The Game!” Everyone within earshot loses five seconds.',3);flash(here(),brass)
}
function context(){
 if(sea){
 let dock=gap(ship,mainDock)<10?1:gap(ship,eastDock)<10?2:0;
 return dock?['Dock',dock]:['Lookout',0]
 }
 if(gap(ship,man)<6)return ['Board',0];
 if(gap(bell.position,man)<3.9)return ['Ring bell',0];
 let i=loot.findIndex(a=>a.visible&&gap(a.position,man)<3.25);
 if(i>=0)return ['Loot',i];
 let m=markets.findIndex(p=>gap(p,man)<4);if(m>=0)return [courier<0?'Smuggle':'Deliver',m];return ['Use',0]
}
function act(){
 if(!playing)return;
 let [name,n]=context();if(name==='Smuggle'||name==='Deliver'){trade(n);return}
 if(name==='Loot'){
 if(n===7&&stage!==6&&stage!==9){message('The patrol captain holds the vault key.');return}
 loot[n].visible=false;coins+=50;hp=Math.min(100,hp+16);tone(890);flash(man,brass);alertWatch(2);
 if(n===0){stage=1;grace=0;message('The ledger says “THE GAME.” Say “I lost The Game” and press Q near the watch.',5)}
 else if(n===7&&stage===6){stage=7;message('You stole the list of everyone still winning. Take it to the town bell!',5)}
 else message('50 gold stolen · The watch is coming');return
 }
 if(name==='Ring bell'){
 tone(670,1.4);
 if(stage===2){stage=3;alertWatch(2);message('The harbor gate is open. Run south to your ship!')}
 else if(stage===8)confess();else message('The bell tolls for the forgetful.');return
 }
 if(name==='Board'){
 if(stage<3&&inland(man.x,man.z)===2){message('Return to the main pier.')}
 sea=true;clearWatch();yaw=ship.z>55?0:pi;tilt=.45;speed=0;message('Steer with the stick or WASD. Fire targets the nearest patrol.');return
 }
 if(name==='Dock'){
 sea=false;clearWatch();man.copy(n===1?mainDock:eastDock);ship.set(n===1?0:65,-.65,n===1?51:63);yaw=n===1?0:pi;hp=Math.min(100,hp+25);
 if(stage===1)alertWatch(2);if(n===2&&stage===5){stage=6;alertWatch(2)}
 if(n===1&&stage===7){stage=8;grace=0;alertWatch(3)}
 message('Ashore · '+(n===1?'Port Oblivion':'Skull Cay'));return
 }
 message(sea?'Sail near a pier to dock. The blue dots mark both docks.':'Stand beside a chest, the bell or your ship to interact.')
}
function fireBall(p,q,bad){
 let v=V(q.x-p.x,0,q.z-p.z).normalize().multiplyScalar(bad?14:34),m=oval(scene,bad?0xff5511:black,p.x,1.5,p.z,.64,.64,.64);
 shots.push({v,m,bad,t:3.5});tone(115,.48);flash(p,brass)
}
function fight(){
 if(attack>0)return;
 if(sea){
 attack=.75;
 if(foeHp&&gap(ship,foe)<42)fireBall(ship,foe,false);
 else{fireBall(ship,V(ship.x+sin(boat.rotation.y),0,ship.z+cos(boat.rotation.y)),false);if(stage===4)message('Move within 42 m of the patrol.',1)}
 }else{
 attack=.46;tone(410);let foes=watch.filter(a=>a.g.visible&&gap(man,a.g.position)<3);
 if(!foes.length&&heat===0)alertWatch(1);
 for(let a of foes){
 let p=a.g.position;hero.g.rotation.y=Math.atan2(p.x-man.x,p.z-man.z);flash(p,brass);a.strike=Math.max(.36,a.strike);
 if(--a.life<=0){a.g.visible=false;coins+=12;heat=Math.min(3,heat+1);alarm=16}
 }
 }
}
function damage(n){
 if(hurt>0)return;hp-=n;hurt=.64;tone(80,.28);
 if(hp<=0){courier=-1;
 clearKeys();hp=100;coins=Math.max(0,coins-35);clearWatch();sea=false;man.set(0,0,30);ship.set(0,-.65,51);yaw=0;for(let b of shots)scene.remove(b.m);shots.length=0;
 if(stage===7){stage=8;grace=0}if(stage===1||stage===2||stage===8)alertWatch(1);
 message('Caught! You lost up to 35 gold. Mission progress kept.',4)
 }
}
function animate(a,walk,slash){
 let f=sin(clock*12)*walk;
 a.body.position.y=.948+abs(f)*.044; a.body.rotation.y=f*.12; a.knees[0].rotation.x=Math.max(0,cos(clock*12))*.79*walk;a.knees[1].rotation.x=Math.max(0,-cos(clock*12))*.79*walk;
 a.legs[0].rotation.x=f*.59-.12*walk;a.legs[1].rotation.x=-f*.59-.12*walk;
 a.arms[0].rotation.x=slash?-1.12+sin(attack*7)*.75:-f*.48;
 a.arms[0].rotation.y=slash?sin(attack*12)*1.1:0;a.arms[1].rotation.x=f*.48
}
function chase(a,dt){
 let p=a.g.position;
 // Leave room for the captain and keep pursuers from stacking.
 for(let b of watch)if(b!==a&&b.g.visible){
  const q=b.g.position,r=gap(p,q);
  if(r<1.46){
   let side=Math.atan2(p.x-q.x,p.z-q.z),push=Math.min(dt*3.5,(1.46-r)*.52);
   move(p,sin(side)*push,cos(side)*push,walkable)
  }
 }
 let d=gap(man,p);
 if(d<1.45){
  let dir=Math.atan2(p.x-man.x,p.z-man.z),push=Math.min(dt*5,1.45-d);
  move(p,sin(dir)*push,cos(dir)*push,walkable)
 }
 if(stun>0){animate(a,0,false);a.body.rotation.z=.24;return}
 a.body.rotation.z=0;a.strike-=dt;
 if(d<1.72){animate(a,0,a.strike<.3);if(a.strike<=0){damage(13);a.strike=1.35}return}
 let angle=Math.atan2(man.x-p.x,man.z-p.z),step=(3.2+heat*.55)*dt;
 for(let offset of [0,.6,-.6,1.2,-1.2,1.65,-1.65]){
 let dx=sin(angle+offset),dz=cos(angle+offset);
 if(walkable(p.x+dx*.32,p.z+dz*.32)){p.x+=dx*step;p.z+=dz*step;a.g.rotation.y=angle+offset;break}
 }
 animate(a,1,false);if(d>32)a.g.visible=false
}
let guardClock=0;
function update(dt){
 autosave+=dt;if(autosave>2){autosave=0;save()}if(courier>=0){deadline-=dt;if(deadline<=0){courier=-1;message('Buyer gone. Visit a stall to try again.')}}clock+=dt;attack=Math.max(0,attack-dt);grace=Math.max(0,grace-dt);stun-=dt;hurt-=dt;timer-=dt;guardClock-=dt;alarm-=dt;
 if(timer<0)$('msg').hidden=true;
 if(keys.KeyZ||keys.KeyX)manualLook();if(keys.KeyZ)yaw+=dt*2;if(keys.KeyX)yaw-=dt*2;
 let u=padX+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),v=padY+Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp));
 let len=Math.hypot(u,v),sprint=keys.ShiftLeft||keys.ShiftRight,rate=sea?(sprint?16:10):(sprint?8:5);
 let heading=steering(u,v);
 let dx=(u*cos(heading)+v*sin(heading))/Math.max(1,len),dz=(-u*sin(heading)+v*cos(heading))/Math.max(1,len);
 follow(dt,dx,dz,len>.1);
 speed=len?rate:0;
 if(len){
 (sea?boat:hero.g).rotation.y=Math.atan2(dx,dz);
 move(here(),dx*dt*rate,dz*dt*rate,sea?navigable:walkable)
 }
 if(keys.Space)fight();
 ship.y=-.64+.09*sin(clock*2);boat.rotation.z=.033*sin(clock*1.8);
 if(sea){
 hero.g.position.set(ship.x-sin(boat.rotation.y)*2.5,ship.y+1.42,ship.z-cos(boat.rotation.y)*2.5);hero.g.rotation.y=boat.rotation.y;
 if(stage===3&&gap(ship,buoys[ringIndex])<5){ringIndex++;coins+=25;tone(860);if(ringIndex===3){stage=4;foeHp=6;message('The patrol has the key. Hold Fire and keep moving!')}}
 }
 animate(hero,sea?0:Math.min(1,len),!sea&&attack>0);
 for(let a of folk){let p=a.g.position;a.g.visible=gap(p,here())<26;if(stun<=0&&walkable(p.x,p.z+dt*a.speed))p.z+=dt*a.speed;else if(stun<=0)a.speed*=-1;a.g.rotation.y=a.speed>0?0:pi;animate(a,stun>0?0:.52,false)}
 if(heat&&alarm<0&&stage!==1){heat--;alarm=6;if(!heat)clearWatch()}
 if(stage===1&&!sea&&!heat)alertWatch(1);
 if(heat&&guardClock<=0&&watch.filter(a=>a.g.visible).length<heat+1){spawnGuard();guardClock=3.4}
 for(let a of watch)if(a.g.visible)chase(a,dt);
 enemy.visible=foeHp>0;foe.y=-.6+.12*sin(clock*1.9);
 if(enemy.visible){
 foe.x=32+6*sin(clock*.25);foe.z=84+4*cos(clock*.25);enemy.rotation.y=clock*.25+pi/2;
 if(sea&&stun<=0&&gap(ship,foe)<42){fire-=dt;if(fire<=0){fireBall(foe,ship,true);fire=1.95}}
 }
 for(let i=shots.length-1;i>=0;i--){
 let b=shots[i],p=b.m.position;p.addScaledVector(b.v,dt);b.t-=dt;
 if(b.t<=0||gap(p,b.bad?ship:foe)<3.8){
 scene.remove(b.m);shots.splice(i,1);
 if(b.t>0){
 flash(p,red,25);
 if(b.bad&&sea){damage(19);if(!sea)break}
 if(!b.bad&&foeHp>0&&--foeHp===0){
 coins+=150;if(stage===4){stage=5;message('Patrol sunk. Take the key to Skull Cay.')}else message('Patrol sunk · 150 gold')
 }
 }
 }}
 for(let i=particles.length-1;i>=0;i--){let b=particles[i];b.t-=dt;b.v.y-=9*dt;b.m.position.addScaledVector(b.v,dt);if(b.t<0){scene.remove(b.m);particles.splice(i,1)}}
}
function map(g){
 const c=radar,k=sea?1.48:2.56,p=here();
 c.save();c.fillStyle='#155467';c.fillRect(0,0,320,320);c.translate(160,160);c.rotate(yaw);c.scale(k,k);c.translate(-p.x,-p.z);c.fillStyle='#dcb780';c.fillRect(-46,-40,92,80);c.fillRect(47,74,36,34);c.fillRect(-2,40,4,8);c.fillRect(63,66,4,8);
 c.fillStyle='#764535';for(let b of walls)c.fillRect(b.x-b.w,b.z-b.d,2*b.w,2*b.d);
 function mark(v,col,r,edge=false){
 let f=edge?Math.min(1,144/(gap(p,v)*k||1)):1;c.beginPath();c.arc(p.x+(v.x-p.x)*f,p.z+(v.z-p.z)*f,r/k,0,2*pi);c.fillStyle=col;c.fill();c.strokeStyle='#182631';c.lineWidth=2/k;c.stroke()
 }
 for(let m of markets)mark(m,'#d68cff',8);for(let a of loot)if(a.visible)mark(a.position,'#fff2df',5);
 for(let a of watch)if(a.g.visible)mark(a.g.position,'#ff3a3a',8);
 if(!sea)mark(ship,'#00e4fc',9,true);else{for(let dock of [mainDock,eastDock])mark(dock,'#00e4fc',9,true);if(foeHp)mark(foe,'#fd433d',9)}
 if(g.pos)mark(g.pos,courier>=0?'#c462ff':'#ffce29',13,true);
 mark(p,'white',10);c.restore();c.fillStyle='white';c.beginPath();c.moveTo(160,138);c.lineTo(153,151);c.lineTo(167,151);c.fill()
}
function view(){
 let p=here();frameCamera();warnings();
 let g=goal();marker.material.color.setHex(courier>=0?0xc462ff:0xffcd32);hoop.visible=!!g.pos;marker.visible=!!g.pos&&(sea||gap(p,g.pos)>3.6);
 if(g.pos){marker.position.set(g.pos.x,(sea?5:3.4)+.3*sin(clock*3),g.pos.z);marker.rotation.y=clock*2;hoop.position.set(g.pos.x,sea?-.12:.09,g.pos.z);hoop.scale.setScalar(sea?2.3:1)}
 $('chapter').textContent=g.title;$('task').textContent=g.task+(g.pos?' · '+Math.round(gap(p,g.pos))+' m':'');
 $('life').style.width=hp+'%';$('gold').textContent=' · '+coins+' G';$('heat').textContent=heat?'Wanted '+'★'.repeat(heat):'Losses '+losses;
 $('act').textContent=context()[0]+' · E';$('attack').textContent=sea?'Fire':'Cutlass';$('run').textContent=sea?'Full sail':'Sprint';
 $('loss').disabled=grace>0;$('loss').textContent=grace>0?'Grace '+Math.ceil(grace)+'s':'I lost · Q';
 $('hit').style.opacity=Math.max(0,hurt);map(g);waves(clock);renderer.render(scene,cam)
}
function loop(now){
 let dt=clamp((now-last)/1000,0,.42);last=now;
 if(playing){adapt(dt);while(dt>.025){update(.025);dt-=.025}update(dt);view()}
 requestAnimationFrame(loop)
}
onkeydown=e=>{
 if(e.code==='Escape'){if(!$('restart').hidden){confirmVoyage(false);return}if(playing)pause();else if(started)$('play').click();return}
 if(!playing)return;
 keys[e.code]=true;if(e.code==='Space')e.preventDefault();
 if(!e.repeat){if(e.code==='KeyE')act();if(e.code==='KeyQ')confess()}
};
onkeyup=e=>keys[e.code]=false;
$('act').onclick=act;$('loss').onclick=confess;
for(let [id,key] of [['run','ShiftLeft'],['attack','Space']]){
 let b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[key]=true;if(id==='attack')fight()};
 b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>keys[key]=false
}
let pad=$('pad'),screenCanvas=$('screen'),mx,my;
function stick(e){
 const b=pad.getBoundingClientRect(),x=(e.clientX-b.x)/b.width-.5,y=(e.clientY-b.y)/b.height-.5,r=Math.max(.32,Math.hypot(x,y));
 padX=x/r;padY=y/r;
 if(Math.hypot(padX,padY)<.12){padX=padY=0;stickYaw=yaw}
 $('nub').style.transform='translate3d('+padX*34+'px,'+padY*34+'px,0)'
}
function stopStick(){stickPointer=null;padX=padY=0;$('nub').style.transform='none'}
function releaseInput(id){
 if(id===stickPointer)stopStick();
 if(id===lookPointer){lookPointer=null;manualLook()}
}
function beginInput(id,target,e){
 if(!playing)return;
 // A fresh press always replaces a stale contact, even after a lost cancel.
 if(target===pad){stopStick();stickPointer=id;stickYaw=yaw;stick(e)}
 else{lookPointer=id;mx=e.clientX;my=e.clientY}
}
function moveInput(id,e){
 if(id===stickPointer)stick(e);
 if(id===lookPointer){
  yaw-=(e.clientX-mx)*.008;tilt=clamp(tilt+(e.clientY-my)*.004,.19,1.45);
  mx=e.clientX;my=e.clientY;manualLook()
 }
}
// Native touch IDs stay tied to the starting surface even outside the pad.
// Reconcile against ALL live fingers on every event, including action buttons.
const nativeTouch='ontouchstart' in window;
function reconcile(e){
 let live=Array.from(e.touches,t=>'t'+t.identifier);
 for(let id of [stickPointer,lookPointer])if(typeof id==='string'&&!live.includes(id))releaseInput(id)
}
if(nativeTouch){
 for(let type of ['touchstart','touchmove','touchend','touchcancel'])
  window.addEventListener(type,reconcile,{capture:true,passive:true});
 for(let el of [pad,screenCanvas]){
  for(let type of ['touchstart','touchmove','touchend','touchcancel']){
   el.addEventListener(type,e=>{
    if(e.cancelable)e.preventDefault();
    for(let t of Array.from(e.changedTouches)){
     let id='t'+t.identifier;
     if(type==='touchstart')beginInput(id,el,t);
     else if(type==='touchmove')moveInput(id,t);
     else releaseInput(id)
    }
   },{passive:false})
  }
 }
}
for(let el of [pad,screenCanvas]){
 el.onpointerdown=e=>{
  if(nativeTouch&&e.pointerType==='touch')return;
  e.preventDefault?.();beginInput(e.pointerId,el,e);
  try{el.setPointerCapture(e.pointerId)}catch{}
 };
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>releaseInput(e.pointerId)
}
function pointerMotion(e){
 if(e.buttons===0&&e.pointerType==='mouse')releaseInput(e.pointerId);
 else moveInput(e.pointerId,e)
}
window.addEventListener('pointermove',pointerMotion,true);
for(let type of ['pointerup','pointercancel'])window.addEventListener(type,e=>releaseInput(e.pointerId),true);
for(let type of ['pagehide','pageshow','orientationchange','blur'])window.addEventListener(type,clearKeys);
document.addEventListener?.('visibilitychange',clearKeys);
man.set(0,0,26);$('play').textContent='Enter port';$('play').disabled=false;requestAnimationFrame(loop)
