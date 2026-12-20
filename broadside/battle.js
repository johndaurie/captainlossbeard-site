'use strict';
const $=id=>document.getElementById(id),can=$('sea'),c=can.getContext('2d'),rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),tau=Math.PI*2;
let savedDesc,savedControls,W,H,U,P,mode='menu',time=0,age=0,aim={x:.5,y:.5},held=false,keys={},ships=[],balls=[],shots=[],fx=[],wave,hp,score,combo,cool=0,kick=0,shake=0,red=0,power=0,charged,spawn,count,notice='',life=0,delay=0,best=0,muted=false,audio,noise,help=false;
const ice=new Image(),lava=new Image(),beast=new Image();const sky=new Image(),ship=new Image(),gun=new Image();
try{best=Number(localStorage.broadsideBest)||0}catch{}
function resize(){W=innerWidth;H=innerHeight;U=Math.min(W,H);P=W<H;let r=Math.min(devicePixelRatio||1,2);can.width=W*r;can.height=H*r;c.setTransform(r,0,0,r,0,0)}
resize();onresize=resize;
function unlock(){
 try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=rand(-1,1)}
 audio.resume()}catch{}
}
function sound(f,d,v,n=false){
 if(!audio||muted)return;
 let t=audio.currentTime,g=audio.createGain(),o;
 if(n){o=audio.createBufferSource();o.buffer=noise;let l=audio.createBiquadFilter();l.frequency.setValueAtTime(f,t);l.frequency.exponentialRampToValueAtTime(75,t+d);o.connect(l);l.connect(g)}
 else{o=audio.createOscillator();o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.36,t+d);o.connect(g)}
 g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);g.connect(audio.destination);o.start(t);o.stop(t+d)
}
function boom(v){sound(150,.46,v*.4);sound(3200,.72,v,true)}
$('sound').onclick=()=>{unlock();muted=!muted;$('sound').setAttribute('aria-label',muted?'Enable effects':'Mute effects');$('waves').setAttribute('d',muted?'M16 10l6 5m0-5-6 5':'M16 8q4 4 0 8M19 5q7 7 0 14');sound(700,.23,.15)};
const intro=$('desc').textContent;
function overlay(show){$('shade').hidden=!show;$('hud').hidden=show;$('pause').hidden=show;held=false;keys={}}
function ui(){
 $('points').textContent=String(score).padStart(5,'0');$('round').textContent=(level+1)+' / 12 · '+voyage[level][0]+' · Wave '+wave+'/3';
 $('hull').innerHTML=Array.from({length:maxHp()},(_,i)=>'<i style="opacity:'+(i<hp?1:.2)+'"></i>').join('');
 $('chain').textContent=combo>1?'×'+Math.min(combo,5)+' streak':'';
 $('burst').disabled=!charged;$('burst').innerHTML=charged?'I lost The Game<span>Fire broadside'+(P?'':' · Space')+'</span>':'Broadside spent<span>'+(wave<3?'Reloads next wave':'Last stand')+'</span>'
}
function announce(msg,d=1.6){notice=msg;life=d}
function next(){
 wave++;plan();hp=Math.min(maxHp(),hp+(ruthless?0:1));charged=true;age=0;delay=0;spawn=.1;count=0;
 announce(bossWave()?'Aim for the gold mark':wave===1?voyage[level][1]:'Wave '+wave+' · Broadside ready',2.7);ui();sound(180,.8,.22)
}
const voyage=[
 ['Smuggler’s Wake','Sink the raiders. Shoot gold coins for bonus points.'],
 ['The Powder Run','Blast the spiked mines before they reach your hull.'],
 ['Dead Man’s Drift','Shoot life rings to haul survivors aboard and repair your hull.'],
 ['The Black Admiral','Break the admiral’s blockade. Hit the glowing weak spot.'],
 ['Frostbite Pass','Fast cutters weave across your sights. Lead your shots.'],
 ['The Pale Fleet','Ghost ships fade in the mist. Track their wake and keep firing.'],
 ['Thin Ice','Clear drifting mines and rescue survivors among the ice.'],
 ['The Leviathan','Aim for the glowing mark on the sea monster. Shoot down its volleys.'],
 ['Cinder Strait','Armored hulls take extra hits. Strike the marked spot for triple damage.'],
 ['Fire Rain','Shoot down double volleys. Save your broadside for a crowded sky.'],
 ['Ashes of Memory','Ghost cutters guard the minefield. Fire at their wakes.'],
 ['The Last Thought','Face the admiral, the armored fleet and the Kraken.']
];
const perks=[
 ['Powder','Faster reloads',4],['Ironclad','One more hull point',4],['Heavy shot','Extra damage every third hit',4],['Chain shot','Shorter chain cooldown',4]
];
let level=0,stageScore=0,up=[0,0,0,0],checkpoint=0,unlocked=0,charted=[],loot=[],drops=0,recovered=0,chainTime=0,chainWait=0,hitCount=0,track=-1,quiet=false,prior='menu',token='lossbeard.campaign.1';
const song=new Audio();song.loop=true;song.volume=.46;
try{
 const save=JSON.parse(localStorage.getItem(token));
 if(save&&save.index>=0&&save.index<12){charted=save.chart;checkpoint=save.index;unlocked=charted.length-1}
 quiet=localStorage.getItem('broadsideSilent')==='1'
}catch{}
if(!charted.length)charted=[{up:[0,0,0,0],score:0}];
function saveGame(){try{localStorage.setItem(token,JSON.stringify({index:checkpoint,chart:charted}))}catch{}}
function music(){
 $('music').style.opacity=quiet?.5:1;$('music').setAttribute('aria-label',quiet?'Play music':'Mute music');
 $('slash').style.display=quiet?'':'none';
 if(quiet||mode==='pause'||document.hidden){song.pause();return}
 let num=Math.floor(level/4);
 if(track!==num){song.src='sea'+num+'.mp3';track=num}
 song.volume=mode==='live'?.46:.26;
 song.play().catch(()=>{})
}
$('music').onclick=()=>{quiet=!quiet;try{localStorage.setItem('broadsideSilent',quiet?'1':'0')}catch{}music()};
$('slash').style.display=quiet?'':'none';$('music').setAttribute('aria-label',quiet?'Play music':'Mute music');
const maxHp=()=>(ruthless?4:6)+up[1];
function panel(title,words){
 overlay(true);$('shade').hidden=true;$('port').hidden=false;$('portTitle').textContent=title;$('words').textContent=words;$('choices').replaceChildren()
}
function option(name,sub,fn,disabled=false){
 let el=document.createElement('button');el.textContent=name;let info=document.createElement('span');info.textContent=sub;el.append(info);el.disabled=disabled;el.onclick=fn;$('choices').append(el)
}
function chart(){
 prior=mode;mode='chart';panel('Sailing orders','Choose an unlocked level. Each starts with its saved loadout and a full hull.');
 voyage.forEach(([name],i)=>option((i+1)+' · '+name,i>unlocked?'Locked':i===checkpoint?'Continue':'Replay',()=>start(i),i>unlocked));
 $('return').hidden=false;$('return').onclick=()=>{mode=prior;$('port').hidden=true;overlay(true)}
}
$('chart').onclick=chart;
function dock(){
 if(level===11){finish(true);return}
 mode='dock';music();panel('Choose an upgrade','Level '+(level+1)+' cleared · '+recovered+' pickups · '+score+' points. Next up, '+voyage[level+1][0]+'. '+voyage[level+1][1]);
 $('return').hidden=true;
 perks.forEach(([name,sub,limit],i)=>option(name+' '+up[i]+'/'+limit,sub,()=>{
 const upgrade=up.slice();upgrade[i]++;
 checkpoint=level+1;
  charted[checkpoint]={up:upgrade,score};
 unlocked=Math.max(unlocked,checkpoint);saveGame();start(checkpoint,{up:upgrade,score})
 },up[i]>=limit))
}
function start(i=checkpoint,data=charted[i]){
 level=i;up=data.up.slice();stageScore=score=data.score;recovered=hitCount=0;
 unlock();ships=[];balls=[];shots=[];fx=[];loot=[];combo=wave=kick=shake=cool=power=red=chainTime=chainWait=0;hp=maxHp();mode='live';aim={x:.5,y:.5};$('port').hidden=true;overlay(false);next();music()
}
let links=[],ruthless=false;
try{ruthless=localStorage.getItem('broadsideMode')==='ruthless'}catch{}
function difficulty(){
 $('difficulty').textContent=ruthless?'Difficulty · Ruthless':'Difficulty · Captain';
 $('difficulty').setAttribute('aria-pressed',String(ruthless));$('difficulty').title=ruthless?'Four hull points, double volleys, no automatic repairs':'Six hull points, one repair per wave'
}
difficulty();
$('difficulty').onclick=()=>{
 ruthless=!ruthless;difficulty();$('controls').textContent=ruthless?'4 hull · Double volleys · No automatic repairs':'6 hull · Faster fleets · One repair per wave';
 try{localStorage.setItem('broadsideMode',ruthless?'ruthless':'captain')}catch{}
};
function chain(){
 if(mode!=='live'||chainWait>0)return;
 let targets=ships.filter(s=>!s.dead);
 if(!targets.length){announce('No ships in range',.7);return}
 let cursor={x:aim.x*W,y:aim.y*H};
 links=[];
 while(targets.length&&links.length<3){
  const dist=s=>{let g=target(s);return Math.hypot(g.x-cursor.x,g.y-.4*g.size-cursor.y)};
  targets.sort((a,b)=>dist(a)-dist(b));
  let s=targets.shift(),g=target(s);
  cursor={x:g.x,y:g.y-g.size*.4};
  let amount=s.boss?12:5;
  links.push({...cursor,amount});
  s.stun=2;hurt(s,amount);puff(cursor.x,cursor.y,17,.65,true);
 }
 chainTime=1.15;chainWait=14-up[3]*1.8;kick=1;shake=5;
 sound(1550,.8,.32);sound(980,.55,.22);boom(.55);
 announce('Chain shot · '+links.length+(links.length===1?' target':' targets'),1.25);ui()
}
function drawChain(){
 if(chainTime<=0)return;
 let origin=barrel();
 c.save();c.globalAlpha=Math.min(1,chainTime*2.5);c.shadowBlur=12;c.shadowColor='#14e4ff';
 for(let link of links){
  let dx=link.x-origin.x,dy=link.y-origin.y,len=Math.hypot(dx,dy);
  c.save();c.translate(origin.x,origin.y);c.rotate(Math.atan2(dy,dx));
  c.strokeStyle='#00cdef';c.lineWidth=4;c.beginPath();c.moveTo(0,0);c.lineTo(len,0);c.stroke();
  c.strokeStyle='#e6ffff';c.lineWidth=2;
  for(let i=0;i<len;i+=14){c.beginPath();c.ellipse(i,0,9,3+2*Math.sin(i+time*18),0,0,tau);c.stroke()}
  c.restore();
  dot(link.x,link.y,13,'#44efff');dot(link.x,link.y,8,'white');
  c.font='bold 23px Georgia';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#032030';c.fillStyle='white';
  let y=link.y-22-32*(1.15-chainTime);c.strokeText('−'+link.amount,link.x,y);c.fillText('−'+link.amount,link.x,y);origin=link
 }
 c.restore()
}
$('scatter').onclick=chain;
function cargo(dt){
 chainWait=Math.max(0,chainWait-dt);chainTime=Math.max(0,chainTime-dt);$('scatter').disabled=chainWait>0;
 const text=chainWait>0?'Chain · '+Math.ceil(chainWait)+'s':'Chain shot';
 if($('scatter').textContent!==text)$('scatter').textContent=text;
 if(age>drops&&count<lanes.length){
 drops=age+rand(4,6);
 let types=[['gold'],['mine','mine','gold'],['ring'],['gold','ring'],['gold','ring'],['ring','gold'],['mine','ring'],['ring','gold'],['mine','gold'],['ring'],['mine','mine','ring'],['mine','ring','gold']][level];
 loot.push({kind:pick(types),x:rand(.13,.87),p:0})
 }
 for(let item of loot){item.p+=dt/6;item.X=W*item.x+Math.sin(item.p*9)*U*.045;item.Y=H*(.51+item.p*.34);item.R=clamp(U*.037,17,35)*(1+item.p*.38);
 if(item.p>=1&&item.kind==='mine'){damage(1);if(mode!=='live')return}}
 loot=loot.filter(a=>a.p<1)
}
function pickup(x,y){
 let a=loot.find(o=>Math.hypot(x-o.X,y-o.Y)<o.R+16);
 if(!a)return false;
 loot.splice(loot.indexOf(a),1);recovered++;score+=a.kind==='gold'?550:200;
 if(a.kind==='ring'){hp=Math.min(hp+1,maxHp());announce('Survivor rescued · +200',1)}
 if(a.kind==='mine'){boom(.55);for(let s of ships)if(Math.abs(target(s).x-a.X)<U*.35)hurt(s,4);puff(a.X,a.Y,35)}
 else{sound(1100,.36,.2);if(a.kind==='gold')announce('+550 gold',.8)}
 ui();return true
}
function paintCargo(){
 for(let a of loot){
 c.save();c.translate(a.X,a.Y);c.rotate(time*.7);let r=a.R;c.shadowColor='#07101b';c.shadowBlur=6;
 if(a.kind==='ring'){
 c.lineWidth=r*.39;for(let i=0;i<8;i++){c.strokeStyle=i%2?'#fffbe9':'#ee3c17';c.beginPath();c.arc(0,0,r*.76,i*tau/8,(i+1)*tau/8+.02);c.stroke()}
 }else if(a.kind==='gold'){
 glow(0,0,r*1.8);dot(0,0,r,'#ffdc76');dot(0,0,r*.86,'#9d5008');dot(0,0,r*.76,'#efaa29');c.fillStyle='#fff7a4';c.font='bold '+r+'px Georgia';c.textAlign='center';c.fillText('$',0,r*.34)
 }else{
 for(let j=0;j<8;j++){c.rotate(tau/8);c.fillStyle='#151320';c.fillRect(-3,0,6,r*1.18);dot(0,r*1.18,4,'#f59a72')}
 dot(0,0,r,'#f0542c');dot(0,0,r*.9,'#151221');glow(0,0,r*(.7+.25*Math.sin(time*9)),'#ff2711')
 }
 c.restore()
 }
}
const pick=a=>a[Math.floor(Math.random()*a.length)];
let lanes=[];
function plan(){
 const n=10+Math.floor(level/2)+wave+(ruthless?2:0);let k=pick([0,1,2]);
 lanes=Array.from({length:n},(_,i)=>[.2,.5,.8][(i+k)%3]);
 if(bossWave())lanes=[.5,...Array.from({length:Math.floor(n*.7)},(_,i)=>i%2?.8:.2)]
 drops=3;loot=[]
}
function bossWave(){return wave===3&&[3,7,11].includes(level)||level===11&&wave===1}
function deploy(){
 const boss=bossWave()&&count===0,monster=boss&&level>=7&&wave===3;
 const fast=!boss&&level>=4&&count%3===1,armor=!boss&&level>=8&&!fast&&count%2===0;
 const max=(boss?65+level*5:5+Math.floor(level*.55)+(armor?4:0))+(ruthless?(boss?20:1):0);
 ships.push({lane:lanes[count++],z:0,drift:boss?.041:fast?.108:.06,phase:rand(0,tau),max,hp:max,boss,fast,armor,monster,ghost:[5,10].includes(level),fire:boss?1.45:rand(1.12,1.68)-(ruthless?.36:0),flash:0});
 spawn=count%3===1?.44:Math.max(.88,2.04-level*.044-wave*.095-(ruthless?.32:0))
}
function weakSpot(g){return {x:g.x,y:g.y-g.size*.41,r:clamp(g.size*.103,15,43)}}
function pause(){
 if(mode!=='live')return;
 mode='pause';music();overlay(true);$('difficulty').hidden=true;$('label').textContent='Captain Lossbeard';$('title').textContent='Paused';$('desc').textContent='Your cannon is ready. Hold to shoot and drag across the fleet.';$('play').textContent='Resume';$('help').textContent='Restart'
}
$('pause').onclick=pause;
$('play').onclick=()=>{if(mode==='pause'){mode='live';music();overlay(false)}else start(mode==='over'?level:checkpoint)};
$('help').onclick=()=>{
 if(mode==='pause'){start(level);return}
 if(!help){savedDesc=$('desc').textContent;savedControls=$('controls').textContent}help=!help;$('desc').textContent=help?'Hold to fire. Shoot fireballs and mines. Hit life rings for repairs and gold marks for triple damage. Chain shot instantly hits up to three ships and jams their guns for two seconds. Say “I lost The Game” and tap the red button to blast the fleet once per wave.':savedDesc;
 $('help').textContent=help?'Back':'How to play';$('controls').textContent=help?'Unused broadside +500 per wave · Arrows aim · F fires · Q chains · Space blasts':savedControls
};
function finish(win){
 mode='over';music();shake=red=kick=power=0;balls=[];fx=[];shots=[];overlay(true);$('difficulty').hidden=false;best=Math.max(best,score);try{localStorage.broadsideBest=best}catch{}
 $('label').textContent='Score '+score+'   /   Best '+best;$('title').textContent=win?'Victory':'Sunk';
 $('desc').textContent=win?'“Ye sank the entire fleet. Now, what was that one thing ye were trying to forget?” You just lost The Game.':'“Six feet under and still thinking about it.” You lost the ship and The Game.';
 $('play').textContent=win?'Replay finale':'Retry level';$('help').textContent='How to play';help=false;$('controls').textContent='Level '+(level+1)+' · Wave '+wave+' · Captain Lossbeard';sound(win?660:110,.95,.22)
}
function point(e){aim.x=e.clientX/W;aim.y=e.clientY/H}
can.onpointerdown=e=>{if(mode!=='live'||!e.isPrimary)return;can.setPointerCapture(e.pointerId);held=true;point(e)};
can.onpointermove=e=>{if(e.isPrimary&&mode==='live')point(e)};
can.onpointerup=can.onpointercancel=e=>{if(e.isPrimary){if(e.type==='pointerup'&&held&&cool<=0&&mode==='live')fire();held=false}};
can.oncontextmenu=e=>e.preventDefault();
onkeydown=e=>{if(e.code==='Escape'&&!e.repeat){if(mode==='pause')$('play').click();else pause();return}if(mode!=='live')return;
 if(e.code==='KeyQ'&&!e.repeat)chain();
 if(['Space','KeyF','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys[e.code]=true;if(e.code==='Space'&&!e.repeat)broadside()}}
onkeyup=e=>keys[e.code]=false;onblur=pause;document.onvisibilitychange=()=>{if(document.hidden){pause();song.pause()}else if(mode==='dock'||mode==='over')music()};
function puff(x,y,n,size=1,water=false){
 for(let i=0;i<n;i++){let v=rand(.15,1)*U*.25*size,a=rand(0,tau),d=rand(.25,.82);fx.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a)-U*.09*size,d,max:d,r:rand(2,8)*size*clamp(U/650,.7,1.6),water,smoke:!water&&i%4===0})}
}
function damage(n){
 hp=Math.max(0,hp-n);combo=0;red=.5;shake=13;boom(.9);ui();if(!hp)finish(false)
}
function target(s){
 let size=U*(s.boss?.39:.21)*(1+s.z*.75)*(P?1.1:1);
 let x=(s.lane+Math.sin(s.phase+time*(s.fast?2.05:1.12))*s.drift)*W,y=H*((P?.43:.47)+s.z*(P?.29:.32))+Math.sin(time*2+s.phase)*U*.008;
 return {x,y,size}
}
function hurt(s,n){
 if(s.dead)return;
 let {x,y,size}=target(s);s.hp-=n;s.flash=.12;
 if(s.hp<=0){s.dead=1;s.sink=.85;puff(x,y-size*.25,52,1.4);score+=s.boss?1500:250;boom(.7);shake=6}
}
function broadside(){
 if(!charged||mode!=='live'||(!balls.length&&!ships.some(s=>!s.dead)))return;charged=false;power=.65;shake=12;boom(1.2);annon();
 for(let b of balls){puff(b.x,b.y,17);score+=50}balls=[];
 for(let s of ships)hurt(s,5);ui()
}
function annon(){announce('I lost The Game!',1.4)}
$('burst').onclick=broadside;
function barrel(){
 let a=clamp(Math.atan2(aim.x*W-W/2,H*1.04-aim.y*H),-.97,.97),h=U*(P?.46:.36);
 let l=h*.75-kick*U*.05;
 return {a,h,x:W/2+Math.sin(a)*l,y:H*1.045-Math.cos(a)*l}
}
function fire(){
 const g=barrel();cool=.265-up[0]*.016;kick=1;shake=Math.max(shake,3);boom(.43);
 shots.push({x:g.x,y:g.y,tx:aim.x*W,ty:aim.y*H,p:0});puff(g.x,g.y,12,.55)
}
function impact(x,y){
 if(pickup(x,y))return;
 let b=balls.find(b=>Math.hypot(b.x-x,b.y-y)<Math.max(P?39:32,b.r*(P?2.85:2.3)));
 if(b){balls.splice(balls.indexOf(b),1);score+=120;puff(x,y,25);sound(900,.2,.18);ui();return}
 let s=ships.filter(s=>!s.dead).reverse().find(s=>{let g=target(s);return Math.abs(g.x-x)<g.size*.46+9&&y>g.y-g.size*.94-6&&y<g.y+10});
 if(s){combo++;score+=20*Math.min(5,combo);puff(x,y,21);let spot=weakSpot(target(s)),critical=(s.armor||s.boss)&&Math.hypot(spot.x-x,spot.y-y)<spot.r+6;hitCount++;hurt(s,(critical?3:1)+(hitCount%3===0?up[2]:0));sound(480,.22,.12)}
 else{combo=0;puff(x,y,13,.6,true)}
 ui()
}
function launch(s){
 let g=target(s);balls.push({x:g.x,y:g.y-g.size*.18,sx:g.x,sy:g.y-g.size*.18,tx:rand(.24,.76)*W,p:0,r:9,d:rand(2.25,2.95)-(ruthless?.38:0)-level*.024});sound(300,.44,.13)
}
function update(dt){
 age+=dt;cool-=dt;life-=dt;kick=Math.max(0,kick-dt*5);power=Math.max(0,power-dt);red=Math.max(0,red-dt);shake=Math.max(0,shake-38*dt);
 for(let [key,axis,v] of [['ArrowLeft','x',-1],['ArrowRight','x',1],['ArrowUp','y',-1],['ArrowDown','y',1]])if(keys[key])aim[axis]=clamp(aim[axis]+v*dt*.64,0,1);
 if((held||keys.KeyF)&&cool<=0)fire();
 cargo(dt);if(mode!=='live')return;
 spawn-=dt;
 if(count<lanes.length&&spawn<=0&&!ships.some(s=>!s.dead&&s.lane===lanes[count]))deploy();
 for(let s of ships){
 if(s.dead){s.sink-=dt;continue}
 s.flash-=dt;
 if(s.stun>0){s.stun=Math.max(0,s.stun-dt);continue}
 s.z+=dt/(s.boss?36:s.fast?8:13-wave);s.fire-=dt;
 if(s.fire<=0){launch(s);if(s.boss||level===9||(ruthless&&Math.random()<.32))launch(s);s.fire=s.boss?1.95:rand(2.6,3.4)}
 if(s.z>=1){s.dead=1;s.sink=.4;damage(s.boss?maxHp():3);if(mode!=='live')return}
 }
 ships=ships.filter(s=>!s.dead||s.sink>0);
 for(let b of balls){b.p+=dt/b.d;b.x=b.sx+(b.tx-b.sx)*b.p;b.y=b.sy+(H*.91-b.sy)*b.p*b.p-Math.sin(b.p*Math.PI)*H*.16;b.r=U*(.016+.042*b.p)+5}
 for(let i=shots.length-1;i>=0;i--){let q=shots[i];q.p+=dt/.14;if(q.p>=1){impact(q.tx,q.ty);shots.splice(i,1)}}
 for(let i=balls.length-1;i>=0;i--)if(balls[i].p>=1){balls.splice(i,1);damage(1);if(mode!=='live')return}
 for(let p of fx){p.d-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=U*(p.smoke?-.12:.5)*dt}fx=fx.filter(p=>p.d>0);
 if(count===lanes.length&&!ships.length&&!balls.length){delay+=dt;if(delay>1){if(charged)score+=500;if(wave===3)dock();else next()}}
}
function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function glow(x,y,r,hot='#ff8c19'){
 let a=c.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,'#fffacc');a.addColorStop(.27,hot);a.addColorStop(1,'#ff421000');dot(x,y,r,a)
}
function vessel(x,y,l,a,s){
 c.save();c.translate(x,y);
 c.fillStyle='#03122380';c.beginPath();c.ellipse(0,0,l*.47,l*.046,0,0,tau);c.fill();
 c.save();c.beginPath();c.rect(-l,-l*1.3,2*l,1.3*l);c.clip();
 if(s?.dead){c.translate(0,l*(.85-s.sink));a+=.55*(.85-s.sink);c.globalAlpha=Math.min(1,s.sink*2)}
 c.rotate(a);if(s?.ghost)c.globalAlpha*=.51+.44*Math.cos(time*2);c.drawImage(s?.monster?beast:ship,-l*.5,-l*.947,l,l);
 if(s?.flash>0)glow(0,-l*.25,l*.46);
 if(s?.fire<.65&&!s.dead&&!s.stun)glow(0,-l*.17,l*(.13+.05*Math.sin(time*22)));
 c.restore();
 for(let i=0;i<48;i++){
 let z=(time*.65+i*.31)%1;c.globalAlpha=(1-z)*.8;c.fillStyle=i%3?'#daf8eb':'#85c8c0';
 c.fillRect((Math.sin(i*137)*.36*(1+z*.45)-.015)*l,l*(Math.sin(i*51)*.013+z*.03),l*.052,l*.005)
 }
 c.globalAlpha=1;
 if(s&&!s.dead){
 if(s.boss||s.armor){let spot=weakSpot({x:0,y:0,size:l});c.beginPath();c.arc(0,spot.y,spot.r,0,tau);c.strokeStyle='#ffd663';c.lineWidth=3;c.stroke();dot(0,spot.y,4,'#fff6b0')}
 if(s.stun>0){
   c.fillStyle='#003342';c.fillRect(-34,-l*.64-10,68,21);c.fillStyle='#92ffff';c.textAlign='center';c.font='bold 12px Arial';c.fillText('JAMMED',0,-l*.64+5)
  }
  let w=l*.52;c.fillStyle='#031117';c.fillRect(-w/2,9,w,6);c.fillStyle=s.boss?'#ff8848':'#88f6d5';c.fillRect(-w/2+1,10,(w-2)*s.hp/s.max,4)
 }
 c.restore()
}
function draw(){
 c.save();if(shake>0)c.translate(rand(-shake,shake),rand(-shake,shake));
 let wide=Math.max(W,H*1.35);
 c.drawImage([sky,ice,lava][Math.floor(level/4)],(W-wide)/2-14,-12,wide+28,H+25);
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<190;i++){
 let p=(i*.2173+time*.04)%1;
 c.globalAlpha=.13*(1+Math.sin(i+time*3));c.fillStyle=i%2?'#acecdf':'#ffd091';
 c.fillRect(W*(.5+.5*Math.sin(i*24.1))+5*Math.cos(time+i),H*(.345+p*p*.68),U*(.005+p*.04),1+p*1.3)
 }
 c.restore();
 if(mode==='menu'||mode==='over'){
 vessel(W*(P?.59:.763),H*(P?.45:.73),Math.min(W*.78,H*.63)*(P?.96:1),.035*Math.sin(time*1.6));
 
 }else{
 for(let s of ships){let g=target(s);vessel(g.x,g.y,g.size,Math.sin(s.phase+time*2)*.046,s)}
 }
 if(mode==='live')paintCargo();let g=barrel();c.save();c.translate(W/2,H*1.045);c.rotate(g.a);c.drawImage(gun,-g.h*.46,-g.h*.75+kick*U*.05,g.h*.92,g.h);c.restore();
 if(kick>.3)glow(g.x,g.y,U*kick*.19);
 for(let q of shots){
 let p=q.p,x=q.x+(q.tx-q.x)*p,y=q.y+(q.ty-q.y)*p-Math.sin(p*Math.PI)*U*.07;
 glow(x,y,20);dot(x,y,9-5*p,'#16131c')
 }
 for(let p of fx){
 c.globalAlpha=p.d/p.max;
 if(p.smoke)dot(p.x,p.y,p.r*(1+p.max-p.d)*3,'#443934ae');else dot(p.x,p.y,p.r*(p.d/p.max+.2),p.water?'#cdf7ff':p.d>p.max*.66?'#fff6a1':p.d>p.max*.36?'#ff8a1b':'#da3813')
 }
 c.globalAlpha=1;
 for(let b of balls){
 let r=b.r;
 for(let i=6;i>=0;i--)glow(b.x+(b.sx-b.tx)*.012*i,b.y-i*r*.32,r*(2.25-i*.24));
 dot(b.x,b.y,r,'#ff5217');dot(b.x,b.y,r*.73,'#ffb22e');dot(b.x,b.y,r*.52,'#fff8bc');
 c.beginPath();c.arc(b.x,b.y,r+6,0,tau);c.strokeStyle='#fff6b5';c.lineWidth=1.6;c.stroke()
 }
 if(mode==="live")drawChain();
 if(power>0){c.strokeStyle='#fff3a9';c.lineWidth=6;c.globalAlpha=power;c.beginPath();c.arc(W/2,H,(.66-power)*Math.max(W,H)*2.4,0,tau);c.stroke();c.fillStyle='#ffc47177';c.fillRect(0,0,W,H);c.globalAlpha=1}
 if(red>0){c.globalAlpha=red;c.fillStyle='#d62f15';c.fillRect(0,0,W,H);c.globalAlpha=1}
 c.restore();
 if(mode==='live'){
 let x=aim.x*W,y=aim.y*H;
 c.save();c.translate(x,y);c.shadowColor='black';c.shadowBlur=3;c.strokeStyle='#fffad9';c.lineWidth=2;c.beginPath();c.arc(0,0,19,0,tau);c.stroke();
 for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(0,11);c.lineTo(0,26);c.stroke()}
 dot(0,0,2,'white');c.restore();
 if(life>0){c.save();c.globalAlpha=Math.min(1,life*3);c.textAlign='center';c.shadowColor='#000';c.shadowBlur=8;c.fillStyle='#fff0cb';c.font='bold '+clamp(U*.042,20,46)+'px Georgia';c.fillText(notice,W/2,H*(P?.19:.2),W*.92);c.restore()}
 }
}
let last=performance.now();
function frame(now){
 let dt=clamp((now-last)/1000,0,.055);last=now;
 if(mode!=='pause'){time+=dt;if(mode==='live')update(dt);draw()}
 requestAnimationFrame(frame)
}
Promise.all([sky,gun,ship,ice,lava,beast].map((img,i)=>new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=['sky','gun','ship','ice','lava','beast'][i]+'.webp'}))).then(()=>{$('play').disabled=false;$('play').textContent=checkpoint?'Continue · '+(checkpoint+1):'Start battle';requestAnimationFrame(frame)}).catch(()=>{$('desc').textContent='The artwork could not load. Keep all six WebP files beside index.html and reload.'})
