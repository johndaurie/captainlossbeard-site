// Anchor each stick gesture to its starting view. Following the player must
// never turn a steady sideways input into continuous circular movement.
let stickPointer=null,lookPointer=null,stickYaw=0,steerYaw=0,keyTravel=false,lookHold=0,
 cameraMode=0,threat=0,lookAhead=0,runZoom=0,turnDelay=0,desiredYaw=0,camSide=false;
const cameraNames=['Follow','Wide','Free'];
const threatCanvas=$('bearings'),ink=threatCanvas.getContext('2d');
function turn(a,b){return Math.atan2(sin(b-a),cos(b-a))}
function manualLook(){lookHold=2.1}
function steering(u,v){
 if(!u&&!v){keyTravel=false;return yaw}
 if(stickPointer!==null)return stickYaw;
 if(!keyTravel){steerYaw=yaw;keyTravel=true}
 return steerYaw
}
function follow(dt,dx,dz,moving){
 const auto=cameraMode!==2,wide=cameraMode===1;
 if(camSide!==sea){camSide=sea;lookHold=0;desiredYaw=yaw;turnDelay=0;stickYaw=steerYaw=yaw}
 let danger=sea?(foeHp&&gap(ship,foe)<46?1:0):0;
 if(!sea)for(let a of watch)if(a.g.visible)danger=Math.max(danger,clamp((16-gap(man,a.g.position))/10,0,1));
 threat+=(danger-threat)*(1-Math.exp(-dt*(danger>threat?4:1.4)));
 lookHold=Math.max(0,lookHold-dt);
 let manual=lookPointer!==null||lookHold>0||keys.KeyZ||keys.KeyX;
 if(moving){
  desiredYaw=Math.atan2(-dx,-dz);
  turnDelay+=dt;
 }else turnDelay=0;
 if(auto&&!manual){
  if(turnDelay>.09){
   let diff=turn(yaw,desiredYaw);
   yaw+=clamp(diff*(1-Math.exp(-5.2*dt)),-3.8*dt,3.8*dt)
  }
  let pitch=(sea?.53:.57)+(wide?.29:0)+threat*(sea?.16:.48);
  tilt+=(pitch-tilt)*(1-Math.exp(-3.7*dt))
 }
 let facing=Math.max(0,cos(turn(yaw,desiredYaw)));
 let lead=auto&&!manual&&moving?facing*(sea?6:2.65)*(1-.74*threat):0;
 lookAhead+=(lead-lookAhead)*(1-Math.exp(-4.2*dt));
 runZoom+=((moving?1:0)-runZoom)*(1-Math.exp(-3*dt))
}
function frameCamera(){
 const p=here(),portrait=cam.aspect<1,free=cameraMode===2,wide=cameraMode===1;
 const extra=free?0:threat*(portrait?3.2:2.1)+runZoom*.7+(wide?2:0);
 const back=sea?17+extra*1.6:(portrait?7.25:6.65)+extra;
 const focus=sea?2.35:1.2;
 cam.position.set(p.x+back*sin(yaw),focus+back*tilt,p.z+back*cos(yaw));
 cam.lookAt(p.x-lookAhead*sin(yaw),focus,p.z-lookAhead*cos(yaw));
 cam.updateMatrixWorld();sky.position.copy(cam.position);
 cutaway.value.set(p.x,sea?2.3:1.18,p.z);
 cutRadius.value=sea?3.3:1.48+threat*1.08;
}
function warnings(){
 const w=innerWidth,h=innerHeight,r=Math.min(devicePixelRatio,2);
 if(threatCanvas.width!==Math.round(w*r)||threatCanvas.height!==Math.round(h*r)){
  threatCanvas.width=Math.round(w*r);threatCanvas.height=Math.round(h*r)
 }
 ink.setTransform(r,0,0,r,0,0);ink.clearRect(0,0,w,h);
 let p=here();
 function signal(pos,height,col){
  const delta=V(pos.x,height,pos.z).applyMatrix4(cam.matrixWorldInverse);
  let ndc=delta.clone().applyMatrix4(cam.projectionMatrix);
  let x=(1+ndc.x)*w/2,y=(1-ndc.y)*h/2;
  let on=delta.z<0&&x>22&&x<w-22&&y>(w<h?155:74)&&y<h-115;
  let a=0;
  if(!on){
   let X=pos.x-p.x,Z=pos.z-p.z;
   a=Math.atan2(X*cos(yaw)-Z*sin(yaw),-Z*cos(yaw)-X*sin(yaw));
   let width=w*.45,height=Math.max(70,h*.5-(w<h?164:88));
   let dist=Math.min(width/(abs(sin(a))||.001),height/(abs(cos(a))||.001));
   x=w/2+sin(a)*dist;y=h/2-cos(a)*dist;
  }
  ink.save();ink.translate(x,y);ink.rotate(on?pi:a);
  ink.strokeStyle='#331c23';ink.lineWidth=2.5;ink.fillStyle=col;
  ink.beginPath();ink.moveTo(0,-10);ink.lineTo(8,5);ink.lineTo(0,2);ink.lineTo(-8,5);ink.closePath();ink.stroke();ink.fill();ink.restore()
 }
 if(sea){if(foeHp>0&&gap(ship,foe)<52)signal(foe,9.2,'#ff5941')}
 else for(let a of watch)if(a.g.visible&&gap(man,a.g.position)<23)signal(a.g.position,2.78,stun>0?'#71f5ee':'#ff5037');
}
$('angle').onclick=()=>{
 cameraMode=(cameraMode+1)%3;
 $('angle').textContent=cameraNames[cameraMode];lookHold=0;
 message(['Follow · Turns with your movement','Wide · Higher view for combat','Free · Drag to look around'][cameraMode],1.6)
}
