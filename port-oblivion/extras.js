const markets=[V(10,0,10),V(-31,0,-10),V(31,0,29)];
let courier=-1,deadline=0,jobs=0,autosave=0;
function trade(i){
 if(courier<0){
 courier=(i+1+Math.floor(rnd()*2))%3;deadline=28;alertWatch(2);tone(600);message('Contraband aboard. Reach the purple stall and press Use before time runs out.')
 }else if(courier===i){
 courier=-1;coins+=125;jobs++;hp=100;clearWatch();flash(man,brass);tone(1300);message('Delivered · 125 gold, full health and a clean record.');save()
 }else message('Your buyer is at the purple marker.')
}
const saveKey='port-oblivion-v1';
function voyage(){
 return {stage,sea,man:man.toArray(),boat:ship.toArray(),yaw,coins,hp,losses,ringIndex,foeHp,heat,alarm,grace,jobs,chests:loot.map(o=>o.visible)}
}
function save(){
 try{localStorage.setItem(saveKey,JSON.stringify(voyage()))}catch{}
}
function loadVoyage(file){
 clearWatch();
 stage=file.stage;sea=file.sea;man.fromArray(file.man);ship.fromArray(file.boat);yaw=file.yaw;coins=file.coins;hp=file.hp;losses=file.losses;ringIndex=file.ringIndex;foeHp=file.foeHp;heat=file.heat;alarm=file.alarm;grace=file.grace;jobs=file.jobs;
 loot.forEach((o,i)=>o.visible=file.chests[i]);if(heat){spawnGuard();spawnGuard()}
}
const firstVoyage=voyage();
function restore(){
 try{
  const file=JSON.parse(localStorage.getItem(saveKey));
  if(!file||file.hp<=0)return;
  loadVoyage(file);
  $('play').textContent='Continue';
  $('story').textContent=goal().title+' · '+goal().task+'\n'+coins+' gold · '+jobs+' deliveries · '+losses+' losses'
 }catch{}
}
restore();
const menuStory=$('story').textContent;
window.addEventListener('pagehide',()=>{if(started)save()});
$('fresh').hidden=$('play').textContent!=='Continue';
function confirmVoyage(show){
 $('menu').hidden=show;
 $('restart').hidden=!show;
 $('cover').scrollTop=0;
 $(show?'cancelFresh':'fresh').focus()
}
$('fresh').onclick=()=>confirmVoyage(true);
$('cancelFresh').onclick=()=>confirmVoyage(false);
$('startFresh').onclick=()=>{
 if(started||$('restart').hidden)return;
 // Only the title screen can start over. Reuse the pristine state from before restore.
 loadVoyage(firstVoyage);
 clearKeys();
 save();
 $('restart').hidden=true;
 $('menu').hidden=false;
 $('play').click()
};
$('play').addEventListener('click',()=>{$('fresh').hidden=true})
