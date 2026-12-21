'use strict';
const T=THREE,$=id=>document.getElementById(id),pi=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),V=(...a)=>new T.Vector3(...a);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.09,330),renderer=new T.WebGLRenderer({canvas:$('screen'),antialias:true});
const cutaway={value:V()},cutRadius={value:1.4};
const maps={};
for(let [name,u,v] of [['stone',1,1],['plaster',1.7,1],['tile',1.35,1.2]]){
 let map=new T.TextureLoader().load(name+'.webp');
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(u,v);map.anisotropy=4;maps[name]=map
}
// Cut a sight line through foreground architecture. Keep solid geometry
// outside this narrow corridor, including the buildings beyond the player.
function cutMaterial(mat){
 mat.onBeforeCompile=shader=>{
  shader.uniforms.playerPos=cutaway;shader.uniforms.clearance=cutRadius;
  shader.vertexShader='varying vec3 portWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    portWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
  `);
  shader.fragmentShader='varying vec3 portWorld; uniform vec3 playerPos; uniform float clearance;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    vec3 ray=playerPos-cameraPosition;
    float t=dot(portWorld-cameraPosition,ray)/dot(ray,ray);
    if(t>0. && t<0.98 && portWorld.y>.12){
      float d=length(portWorld-cameraPosition-ray*t);
      float r=clearance*(.85+.15*t);
      if(d<r && (d<r*.87 || mod(gl_FragCoord.x+gl_FragCoord.y,3.)<1.5))discard;
    }
  `).replace('#include <color_fragment>',`#include <color_fragment>
    float base=smoothstep(.01,1.4,portWorld.y);
    diffuseColor.rgb*=.64+.36*base;
  `)
 };
 return mat
}
let maxRatio=1,slowFrames=0,fastFrames=0;
function adapt(dt){
 slowFrames=dt>.044?slowFrames+1:0;fastFrames=dt<.021?fastFrames+1:0;
 if(slowFrames>=9||fastFrames>115){
  const ratio=renderer.getPixelRatio(),next=Math.min(maxRatio,Math.max(.78,ratio*(slowFrames?.85:1.1)));
  if(abs(next-ratio)>.02)renderer.setPixelRatio(next);
  slowFrames=fastFrames=0
 }
}
function paving(x,z,w,d){
 const stone=maps.stone.clone();stone.repeat.set(w/5.6,d/5.6);
 let floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshPhongMaterial({map:stone,bumpMap:stone,bumpScale:.045,specular:0x17140f,color:0xc3c1be}));
 floor.rotation.x=-pi/2;floor.position.set(x,.012,z);floor.receiveShadow=true;scene.add(floor)
}
const roofGeo=(()=>{
 const pos=[],uv=[];
 for(let j=0;j<4;j++){
 let a=j*pi/2;
 for(let [x,y,z] of [[-.5,-.5,.5],[.5,-.5,.5],[0,.5,0]])pos.push(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a));
 uv.push(0,0,1,0,.5,1)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
})();

function resize(){maxRatio=Math.min(devicePixelRatio,2.25,Math.sqrt(2600000/(innerWidth*innerHeight)));renderer.setPixelRatio(maxRatio);renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?73:59;cam.updateProjectionMatrix()}
resize();window.onresize=resize;
scene.background=new T.Color(0xffdaaf);scene.fog=new T.FogExp2(0xffdab0,.011);
scene.add(new T.HemisphereLight(0xfff6ea,0x96aedb,1.32));
const sun=new T.DirectionalLight(0xffe1b3,2.18);sun.position.set(-41,56,32);scene.add(sun);
const sky=new T.Mesh(new T.SphereGeometry(270,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;void main(){vec3 d=normalize(v);float t=smoothstep(-.08,.48,d.y);float l=max(dot(d,normalize(vec3(-.5,.24,-1.))),0.);gl_FragColor=vec4(mix(vec3(1.,.80,.59),vec3(.19,.63,.81),t)+vec3(1.,.66,.32)*(pow(l,25.)*.52+smoothstep(.998,.9985,l)),1.);}'}));scene.add(sky)
const mats={},shapes={box:new T.BoxGeometry(),ball:new T.SphereGeometry(.5,10,8),tube:new T.CylinderGeometry(.5,.5,1,12),peak:new T.ConeGeometry(.5,1,4),gem:new T.OctahedronGeometry(.5),rock:new T.DodecahedronGeometry(.5,1)};
function group(parent=scene,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function mesh(p,type,col,x,y,z,w,h,d){let m=new T.Mesh(shapes[type],mats[col]??=new T.MeshLambertMaterial({color:col}));m.scale.set(w,h,d);m.position.set(x,y,z);p.add(m);return m}
function box(p,...a){return mesh(p,'box',...a)}
function oval(p,...a){return mesh(p,'ball',...a)}
function post(p,c,x,y,z,w,h,d=w){return mesh(p,'tube',c,x,y,z,w,h,d)}
function beam(g,col,a,b,r){let u=V(...a),v=V(...b),m=post(g,col,...u.clone().lerp(v,.5).toArray(),r,u.distanceTo(v));m.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize());return m}
const black=0x241c24,wood=0x6b3424,oak=0xad6235,brass=0xf8b63c,red=0xb41e20,cream=0xffe8b6,teal=0x106572,hair=0x482b23;
let seed=1461;function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
// A shared parametric grid for curved timber, canvas, foliage and tailored clothing.
function surface(name,n,m,fn){
 let geo=new T.PlaneGeometry(1,1,n,m),pos=geo.attributes.position;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)pos.setXYZ(j*(n+1)+i,...fn(i/n,j/m));
 geo.computeVertexNormals();shapes[name]=geo
}
function profile(name,rings,n=16){
 surface(name,n,rings.length-1,(u,v)=>{
  let [y,x,z,offset=0]=rings[Math.round(v*(rings.length-1))];
  return [x*sin(2*pi*u),y,z*cos(2*pi*u)+offset]
 })
}
profile('jacket',[[-.08,0,0],[-.07,.315,.195],[.08,.27,.184],[.26,.285,.198],[.5,.345,.216],[.606,.37,.182],[.676,.25,.145],[.708,.127,.121],[.708,0,0]]);
profile('face',[[.696,0,0],[.724,.09,.116,.053],[.786,.155,.165,.036],[.87,.184,.199,.012],[.934,.193,.202],[1.02,.188,.198],[1.097,.146,.16],[1.132,0,0]],20);
profile('sleeve',[[.073,0,0],[.05,.091,.098],[-.065,.114,.115],[-.25,.089,.095],[-.32,.1,.11],[-.35,.082,.09],[-.45,.088,.085,.045],[-.61,.068,.077,.074],[-.615,0,0]]);
profile('thigh',[[.05,0,0],[.03,.145,.16],[-.12,.151,.147],[-.36,.105,.121],[-.445,.116,.118],[-.49,0,0]]);
profile('boot',[[0,.09,.11],[-.043,.127,.138],[-.133,.12,.121],[-.326,.085,.085],[-.37,.094,.1],[-.394,0,0]]);
surface('brim',42,6,(u,v)=>{
 let a=u*2*pi,b=Math.pow((1-cos(3*a))*.5,.68),r=.22+v*(.254-.186*b);
 return [r*sin(a),1.054+.225*b*v*v-.04*v,r*cos(a)]
});
surface('rim',42,1,(u,v)=>{
 let a=u*2*pi,b=Math.pow((1-cos(3*a))*.5,.68),r=.476-.186*b;
 return [r*sin(a),1.019+.225*b-.022*v,r*cos(a)]
});
surface('frond',24,4,(u,v)=>[u,1.83*u-2.24*u*u-.15*abs(v-.5)*sin(pi*u),(.5-v)*Math.pow(sin(pi*u),.63)*(.9+.09*cos(u*pi*24))]);
profile('cask',[[0,0,0],[0,.364,.364],[.28,.414,.414],[.58,.43,.43],[.87,.416,.416],[1.16,.364,.364],[1.16,0,0]]);
profile('tower',[[0,2.8,2.8],[1,2.72,2.72],[10,1.92,1.92],[11.8,2.28,2.28],[12,0,0]],24);
profile('bell',[[0,0,0],[0,.86,.86],[.12,.9,.9],[.22,.73,.73],[.48,.61,.61],[1.31,.49,.49],[1.46,.35,.35],[1.55,0,0]]);
// Bake the small character parts into one geometry per joint.
const cloth=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:14,specular:0x252121});
function bindParts(g){
 let xyz=[],norm=[],colors=[];
 g.updateWorldMatrix(true,true);
 const inv=g.matrixWorld.clone().invert();
 g.traverse(o=>{
  if(!o.isMesh)return;
  let geo=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld));
  let p=geo.attributes.position,n=geo.attributes.normal,c=o.material.color;
  for(let k=0;k<(geo.index?.count??p.count);k++){
   let i=geo.index?geo.index.getX(k):k;
   xyz.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));
   let shade=.92+.08*sin(12*p.getY(i)+6*p.getX(i));
   colors.push(c.r*shade,c.g*shade,c.b*shade)
  }
 });
 let geo=new T.BufferGeometry();
 for(let [name,data] of [['position',xyz],['normal',norm],['color',colors]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
 g.clear();let model=new T.Mesh(geo,cloth);model.receiveShadow=true;g.add(model)
}
function grain(){
 let data=new Uint8Array(256*256*4),s=83;
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
  let u=i*pi/128,v=j*pi/128;
  s=s*16807%2147483647;
  let a=v*24+sin(u+sin(v*3))*2+.6*sin(u*3-v*6);
  let c=215+14*sin(a)+10*sin(3*a)+11*cos(9*v)+29*(s/2147483647-.5)-(j%32<1?65:0);
  data.set([c,c*.97,c*.91,255],4*(256*j+i))
 }
 let tex=new T.DataTexture(data,256,256);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}
maps.timber=grain();
const fixed=group(),walls=[];
function batch(parent){
 let by={};parent.updateMatrixWorld(true);let inv=parent.matrixWorld.clone().invert();
 parent.traverse(o=>{if(o.isMesh)(by[o.geometry.uuid+(o.userData.finish||"")]??=[]).push(o)});
 parent.clear();
 for(let a of Object.values(by)){let m=new T.InstancedMesh(a[0].geometry,new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:false,map:maps[a[0].userData.finish]||null}),a.length);a.forEach((o,i)=>{m.setMatrixAt(i,inv.clone().multiply(o.matrixWorld));m.setColorAt(i,o.material.color)});if(parent===fixed)cutMaterial(m.material);
 if(a[0].userData.finish==='linen')m.material.onBeforeCompile=shader=>{
 shader.uniforms.clock={get value(){return tide.value}};
 shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 transformed.z+=.085*sin(5.*position.x+clock*3.)*sin(position.y*1.5);`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 diffuseColor.rgb*=.92+.045*cos(vMapUv.x*360.)-.15*smoothstep(.93,1.,cos(vMapUv.x*62.832))+.03*sin(vMapUv.y*530.);`.replaceAll('vMapUv','vUv'))
 },m.material.defines={USE_UV:1};
 parent.add(m)}
}
function shadow(p,x,z,w,d){let m=post(p,0x92684a,x,.013,z,w,.018,d);return m}
const tide={value:0},keel={value:new T.Vector4()};
const water=new T.Mesh(new T.PlaneGeometry(410,410,196,196).rotateX(-pi/2),new T.ShaderMaterial({
 uniforms:{tide,keel},vertexShader:`
 uniform float tide;varying vec3 seaPoint;
 void main(){
 vec3 p=position;
 p.y+=.155*sin(p.x*.47+p.z*.48+tide*1.26)+.084*cos(p.z*.85-tide)+.062*sin(p.x*1.23-tide*.8);
 seaPoint=p;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,fragmentShader:`
 uniform float tide;uniform vec4 keel;varying vec3 seaPoint;
 float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){
 vec2 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),mix(hash(c+vec2(0,1)),hash(c+1.),f.x),f.y);
 }
 void main(){
 vec2 p=seaPoint.xz;
 vec3 eye=cameraPosition-seaPoint+vec3(0.,.73,0.);float d=length(eye); eye/=d;
 float coast=min(max(abs(p.x)-46.,abs(p.y)-40.),max(abs(p.x-65.)-18.,abs(p.y-91.)-17.));
 float curl=noise(p*.47+tide*.19);
 vec2 r=p*vec2(1.53,3.7)+vec2(curl*2.,tide*.79);
 float ripple=noise(r)+.48*noise(r*2.7-tide)+.21*noise(r*5.3+tide);
 float height=seaPoint.y+.057*ripple;
 vec3 pos=vec3(p.x,height,p.y);
 vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
 if(N.y<0.)N=-N;
 vec3 reflected=reflect(-eye,N);
 float fres=.06+.92*pow(1.-max(0.,dot(N,eye)),4.);
 vec3 shine=mix(vec3(1.,.798,.573),vec3(.25,.61,.79),smoothstep(0.,.64,reflected.y));
 float sun=max(dot(reflected,normalize(vec3(-.61,.64,.47))),0.);
 vec3 col=mix(vec3(.014,.164,.231),vec3(.045,.651,.611),clamp(.78-coast*.046+.35*seaPoint.y+.23*curl,0.,1.));
 col=mix(col,shine,fres)+vec3(1.,.83,.57)*(pow(sun,86.)*.92+pow(sun,9.)*.24)+ripple*.054;
 vec2 rel=p-keel.xy;
 float aft=-dot(rel,vec2(sin(keel.z),cos(keel.z))),side=abs(dot(rel,vec2(cos(keel.z),-sin(keel.z))));
 float wake=keel.w*smoothstep(-4.,.1,aft)*(1.-smoothstep(1.,18.,aft))*(1.-smoothstep(.1,1.4,abs(side-1.75-aft*.224+curl*.57)));
 col*=.68+.32*smoothstep(.64,1.35,length(vec2(aft*.22,side*.48)));
 float foam=max(wake,1.-smoothstep(-.15,1.72,coast-curl*1.53));
 col=mix(col,vec3(.88,.985,.946),foam*smoothstep(.28,1.13,ripple));
 gl_FragColor=vec4(mix(col,vec3(1.,.84,.7),smoothstep(30.,166.,d)),1.);
 }`
}));water.position.y=-.73;scene.add(water);
function waves(t){tide.value=t;keel.value.set(ship.x,ship.z,boat.rotation.y,sea?speed/14:0)}
for(let i=0;i<56;i++){let a=i*.63,r=136+rnd()*46;mesh(fixed,'rock',0x40564b,r*cos(a),-6,r*sin(a),25+rnd()*27,14+rnd()*48,33).userData.finish="plaster"}
function ground(x,z,w,d){box(fixed,0x957052,x,-1.04,z,w,2,d);box(fixed,0xe6b976,x,-.11,z,w,.22,d);
 for(let i=0;i<d;i+=2)for(let s of [-1,1])box(fixed,0xc39970,x+s*(w/2-.2),-.36,z-d/2+i+1,.6,.8,1.94);
 for(let i=0;i<w;i+=2)for(let s of [-1,1])box(fixed,0xc39970,x-w/2+i+1,-.36,z+s*(d/2-.2),1.94,.8,.6)}
ground(0,0,92,80);ground(65,91,36,34);
paving(0,0,92,80);paving(65,91,36,34);
for(let i=0;i<480*4;i++)rnd();
function pier(x,z,len){
 for(let i=0;i<len;i++)box(fixed,i%2?0x995935:0xad7044,x,-.12,z+i,5,.24,.97).userData.finish="timber";
 for(let s of [-1,1])for(let i=0;i<len;i+=4){
 post(fixed,wood,x+s*2.35,-.3,z+i,.35,2);
 for(let j=0;j<4;j++)post(fixed,0xca9b62,x+s*2.35,.41+j*.048,z+i,.398,.041);
 if(i+4<len)for(let k=0;k<8;k++)beam(fixed,0xb78e5c,[x+s*2.35,.49-.32*sin(k*pi/8),z+i+k/2],[x+s*2.35,.49-.32*sin((k+1)*pi/8),z+i+(k+1)/2],.058)
 }
}
pier(0,40,9);pier(65,66,9);
function palm(x,z,h){
 let g=group(fixed,x,0,z);shadow(g,0,0,2,1.7);
 beam(g,oak,[0,0,0],[.65,h,0],.37);
 for(let j=0;j<10;j++){let a=group(g,.65,h,0);a.rotation.y=j*2.4;let l=2+rnd()*1.3;
 mesh(a,'frond',[0x284627,0x456b30,0x728033,0x366238][j%4],0,0,0,l,l*.61,.81).rotation.z=(j%4)*.164}
 for(let k=0;k<14;k++)post(g,0x755342,.65*k/14,h*k/14,0,.415,.074);
 for(let j=0;j<3;j++)oval(g,wood,.65+sin(j*2)*.23,h-.19,cos(j*2)*.22,.43,.49,.4)
}
function barrel(p,x,z){
 mesh(p,"cask",oak,x,0,z,1,1,1).userData.finish="timber";
 for(let y of [.13,.84,1.11])post(p,black,x,y,z,y>.8&&y<1?.858:.795,.067)
}
function house(x,z,w,d,h,col){
 let g=group(fixed,x,0,z);walls.push({x,z,w:w/2+.42,d:d/2+.42,h:h+2});
 box(g,col,0,h/2,0,w,h,d).userData.finish="plaster";box(g,0xaf8359,0,.025,0,w+1,.045,d+1);
 box(g,wood,0,h,0,w+.6,.32,d+.6);
 let roof=mesh(g,'peak',rnd()>.4?0xffe9d6:0xca999b,0,h+1.28,0,w+1,2.45,d+1);roof.geometry=roofGeo;roof.userData.finish="tile";
 box(g,cream,2,h+.94,1,1,2.3,1);
 for(let side of [-1,1]){
  for(let dir of [0,1]){
   let a=group(g,dir?side*w/2:0,0,dir?0:side*d/2);a.rotation.y=dir?side*pi/2:side<0?pi:0;
   let span=dir?d:w;
   box(a,0x654834,0,h-.19,.131,span,.143,.254);
   for(let k=-5;k<=5;k++)box(a,wood,k*span/12,h-.265,.167,.156,.165,.656);
   for(let k=0;k<h-.45;k+=.47)for(let i of [-1,1])box(a,0xc19c70,i*(span/2-.179),.235+k,.099,k%.94<.4?.51:.38,.45,.172);
   for(let k=0;k<13;k++){
    let t=(k-6)*pi/14;
    box(a,k%2?0xdabb8f:0xc6a578,1.036*sin(t),2.606+.814*cos(t),.239,.221,.241,.19).rotation.z=-t
   }
   box(a,oak,0,.24,.09,span,.34,.22);

   for(let k of [-1,1]){
    let u=k*1.22;
    box(a,wood,u,1.61,.15,.19,3.2,.24);
    box(a,black,u,2.63,.38,.32,.57,.32);
    box(a,0xffad35,u,2.62,.395,.335,.39,.34);
    mesh(a,'peak',black,u,3,.38,.61,.26,.61).rotation.y=.78
   }
   for(let q=-2;q<=2;q++)box(a,q%2?wood:0x753923,q*.292,1.35,.255,.276,2.65,.08).userData.finish="timber";
   for(let v of [.36,2.27])box(a,black,0,v,.3,1.48,.112,.044);

   for(let i of [-1,1])box(a,cream,i*(span/2-.14),h/2,.04,.34,h,.18);
   box(a,wood,0,1.52,.06,1.92,3.05,.2);box(a,black,0,1.4,.18,1.52,2.8,.1);box(a,brass,.53,1.23,.28,.14,.14,.14);
   for(let j=0;j<Math.floor(h/3.4);j++){
    for(let i of [-1,1]){
     let u=i*span*.29,v=1.94+3.4*j;
     box(a,black,u,v,.07,1.6,1.85,.14);
     box(a,0x316577,u,v,.17,1.3,1.55,.05);
     box(a,0x192d35,u,v-.38,.201,1.29,.732,.035);
     box(a,cream,u,v,.22,.085,1.55,.09);box(a,cream,u,v,.22,1.4,.08,.1);
     for(let b of [-1,1]){
      box(a,teal,u+b*1.03,v,.15,.5,1.85,.16);
      for(let k=-2;k<=2;k++)box(a,0x368076,u+b*1.03,v+k*.32,.255,.48,.07,.07)
     }
     box(a,cream,u,v-.97,.23,1.86,.13,.54);
     if((x+z+i+j)%3===0){
      box(a,oak,u,v-.98,.46,1.48,.27,.49);
      for(let k=-3;k<=3;k++){
       mesh(a,'rock',k%2?0x377646:0x629539,u+k*.21,v-.73,.48,.39,.36,.42);
       if(k%2)mesh(a,'rock',k>0?0xff5972:0xffc238,u+k*.21,v-.58,.54,.195,.2,.21)
      }
     }
    }
   }
   if(h>6){box(a,wood,0,3.62,.33,span+.2,.29,1);box(a,wood,0,4.5,.78,span,.12,.12);for(let u=-span/2;u<=span/2;u+=.8)box(a,wood,u,4,.78,.1,.9,.1)}
   else for(let j=-3;j<=3;j++)box(a,j%2?cream:red,j*.7,3.19,.83,.7,.16,1.7).rotation.x=.23
  }
 }
 barrel(g,w*.39,d*.5+.75)
}
for(let x of [-31,-10,10,31])for(let z of [-29,-10,10,29]){
 if((x===10&&z===10)||(x===-31&&z===-10)||(x===31&&z===29))continue;
 house(x,z,10+rnd()*2,10+rnd()*1.5,rnd()>.49?7.3:4.4,[0xe79252,0x66b9bb,0xf8d58e,0xde6c50,0xffe6bc][Math.floor(rnd()*5)])
}
for(let x of [-42,-20,20,42])for(let z of [-36,-18,2,20,36])palm(x+rnd()*2,z,5+rnd()*3);
for(let j of [-1,1]){palm(j*5,36,6);palm(65+j*12,82,7);house(65+j*10,96,8,9,5,0xe5c29a)}
for(let [x,z] of [[10,10],[-31,-10],[31,29]]){
 for(let k=-2;k<=2;k++){box(fixed,k%2?cream:teal,x+k,3,z,1, .26,3.6).rotation.x=.14;barrel(fixed,x+k,z)}
 for(let i of [-2,2])post(fixed,wood,x+i,1.5,z,.16,3);
 walls.push({x,z,w:2.8,d:1,h:3.5})
}
for(let z of [-20,1,20,35]){
 beam(fixed,wood,[-6,6,z],[6,6,z],.045);
 for(let i=-5;i<=5;i++)mesh(fixed,'peak',[red,teal,brass][(i+6)%3],i,5.56,z,.9,.97,.14).rotation.x=pi
}
for(let [x,z] of [[-40,-35],[39,-36],[65,102]]){
 mesh(fixed,'tower',0xe3c497,x,0,z,1,1,1).userData.finish='plaster';
 for(let a=0;a<24;a++){
  let rail=group(fixed,x,12,z);rail.rotation.y=a*pi/12;
  post(rail,black,0,.81,2.74,.07,1.23);
  box(rail,black,0,1.36,2.74,.77,.08,.08);
  if(a%3===0){post(rail,black,0,1,1.53,.16,2.41);box(rail,black,0,-6,2.33,.42,1.1,.39)}
 }
 post(fixed,red,x,7,z,4.54,1.21);post(fixed,wood,x,12,z,6,.7);post(fixed,brass,x,13,z,3,2);mesh(fixed,'peak',red,x,15,z,6,2,6);walls.push({x,z,w:2.9,d:2.9,h:16})
}
for(let j=0;j<60;j++){
 let t=j*2.41,x=43*cos(t),z=38*sin(t);
 if(abs(x)<8||abs(z)<5)continue;
 for(let k=0;k<6;k++){
  let plant=mesh(fixed,'frond',k%2?0x667b36:0x476039,x,.028,z,1.13,.8,.42);
  plant.rotation.order='YXZ';plant.rotation.y=k*2.4;plant.rotation.z=.6+.4*sin(k+j)
 }
}
batch(fixed);
const castModels=new Map();
function person(kind){
 if(castModels.has(kind)){
  const g=castModels.get(kind).clone(),body=g.getObjectByName('body'),shade=g.getObjectByName('shadow');
  const pair=key=>[0,1].map(i=>g.getObjectByName(key+i));
  scene.add(g);
  return {g,body,shade,arms:pair('arm'),legs:pair('leg'),knees:pair('knee')}
 }
 const g=group(),body=group(g,0,.948,0),legs=[],knees=[],arms=[],hero=kind===0,guard=kind===1;
 const coat=hero?0x871a22:guard?0x203752:[0x36655d,0xcead78,0x794238][kind%3],skin=kind===3?0x82442e:0xbd7950;
 let chest=group(body);
 mesh(chest,'jacket',coat,0,0,0,1,1,1);
 post(chest,skin,0,.716,0,.202,.195);
 mesh(chest,'face',skin,0,0,0,1,1,1);
 oval(chest,hair,0,.971,-.077,.428,.398,.389);
 oval(chest,skin,0,.862,.206,.066,.114,.074);
 oval(chest,0x66392c,0,.778,.2,.119,.019,.018);
 post(chest,hero?0x52141c:cream,0,.66,0,.35,.085,.339);
 post(chest,0x36231c,0,.095,0,.592,.112,.407);
 box(chest,brass,0,.095,.212,.133,.084,.021);
 box(chest,wood,0,.095,.228,.092,.052,.012);
 for(let i of [-1,1]){
  oval(chest,skin,i*.186,.87,0,.065,.109,.058);
  oval(chest,0xe3c7ab,i*.078,.912,.19,.073,.026,.023);
  oval(chest,black,i*.078,.913,.201,.028,.029,.011);
  oval(chest,hair,i*.082,.946,.182,.118,.025,.029).rotation.z=.16*i;
  let leg=group(g,i*.142,.94,0);legs.push(leg);
  mesh(leg,'thigh',guard?0xbca788:0x34282a,0,0,0,1,1,1);
  bindParts(leg);
  let knee=group(leg,0,-.433,0);knees.push(knee);
  mesh(knee,'boot',0x37211b,0,0,0,1,1,1);
  post(knee,0x583528,0,-.07,0,.269,.071);
  oval(knee,0x39231e,0,-.412,.065,.211,.175,.367);
  oval(knee,black,0,-.481,.068,.217,.062,.382);
  bindParts(knee);
  let arm=group(body,i*.341,.585,0);arms.push(arm);arm.rotation.z=i*.11;
  mesh(arm,'sleeve',coat,0,0,0,1,1,1);
  post(arm,hero?0x54161b:cream,0,-.54,.062,.197,.129);
  for(let y of [-.59,-.5])post(arm,brass,0,y,.061,.204,.017);
  oval(arm,skin,0,-.687,.088,.139,.195,.158);
  oval(arm,skin,-i*.057,-.655,.126,.063,.098,.064);
  if(hero||guard){
   oval(chest,brass,i*.325,.641,0,.219,.058,.275);
   for(let j=-2;j<=2;j++)post(chest,0xba8535,i*.416,.591,j*.041,.019,.094);
   beam(chest,hero?brass:cream,[i*.073,.16,.194],[i*.185,.625,.163],.029);
   for(let j=0;j<4;j++)oval(chest,brass,i*(.109+.024*j),.237+j*.103,.195,.041,.043,.027);
   box(chest,coat,i*.151,-.154,-.14,.31,.601,.142).rotation.z=i*.088;
   beam(chest,brass,[i*.31,-.448,-.216],[i*.269,.018,-.215],.019)
  }
 }
 if(hero||guard){
  post(chest,hero?red:black,0,1.055,0,.458,.128,.452);
  oval(chest,black,0,1.121,0,.49,.34,.46);
  for(let part of ['brim','rim'])mesh(chest,part,part==='rim'?brass:black,0,0,0,1,1,1).rotation.y=pi/3;
  for(let i of [-1,1])oval(chest,hair,.073*i,.808,.212,.184,.054,.047).rotation.z=-i*.25;
  let a=arms[0];post(a,brass,0,-.707,.182,.26,.052).rotation.x=pi/2;
  beam(a,0xc4c9cb,[0,-.71,.182],[0,-.657,1.065],.052);
  beam(a,0xe4eced,[0,-.657,1.065],[0,-.563,1.28],.037)
 }else{
  post(chest,kind===4?0x843024:0x54331f,0,1.01,0,.436,.087);
  box(chest,cream,0,.396,.205,.132,.48,.035);
  if(kind===3){post(chest,oak,0,1.056,0,.735,.036);post(chest,oak,0,1.129,0,.445,.155)}
 }
 if(hero){
  for(let i=-4;i<=4;i++)for(let j=0;j<5;j++){
   let t=i*.342;
   oval(chest,(i+j)%3?hair:0x704130,.205*sin(t)+.012*sin(j*4+i),.982-j*.084+.028*sin(i),-.229*cos(t)-.046,.105,.155,.098);
   if(j<3)oval(chest,(i+j)%4?0x49291e:0x79503b,.174*sin(t),.757-j*.072+.076*abs(t),.183*cos(t)+.043,.098,.166,.095)
  }
  box(chest,wood,0,.37,-.21,.121,.737,.049).rotation.z=.81;
  box(chest,brass,0,.36,-.241,.158,.121,.023).rotation.z=.81;
  for(let i of [-1,1])oval(chest,i<0?cream:red,.348,1.348+i*.033,0,.088,.442,.058).rotation.z=-.62-i*.21;
  for(let j=0;j<2;j++)box(chest,red,.246,.75,-.249,.067,.55,.042).rotation.z=.32+j*.23
 }
 bindParts(chest);for(let arm of arms)bindParts(arm);
 let shade=post(g,0x624031,0,.05,0,.78,.011,.496);
 body.name='body';shade.name='shadow';
 for(let i=0;i<2;i++){legs[i].name='leg'+i;arms[i].name='arm'+i;knees[i].name='knee'+i}
 castModels.set(kind,g.clone());
 return {g,arms,legs,knees,body,shade}
}
function breadth(v){return 1.78*Math.pow(Math.max(.0001,1-Math.pow(abs(v*2-1),2.45)),.56)*(.99-.23*(v-.5))+.045}
function sheer(v){return .36*Math.pow((v-.51)*2,4)}
surface('hull',48,16,(v,t)=>{
 let a=t*pi;
 return [breadth(v)*-cos(a)*(1+.11*sin(a*2)),1.42-2.11*sin(a)+sheer(v),v*9-4.5]
});
surface('deck',48,1,(v,t)=>[(2*t-1)*breadth(v),1.42+sheer(v),v*9-4.5]);
surface('canvas',28,18,(u,v)=>[(u-.5)*(4.96-.8*v),8.1-3.98*v+.3*v*sin(pi*u),1.2+.8*sin(pi*v)+.24*sin(pi*u)+.022*cos(u*58)]);
surface('jib',14,14,(u,v)=>[.33*sin(u*pi)*sin(pi*v),7.65-5.64*v,1.54+v*u*4]);
function shipModel(enemy){
 let g=group(),fabric=enemy?0x493f3a:0xe7cca0;
 for(let i of [-1,1])beam(g,wood,[0,-.32,i*4.5],[0,1.92,i*4.5],.172);
 mesh(g,'hull',0x633421,0,0,0,1,1,1).userData.finish='timber';
 mesh(g,'deck',0xbc8753,0,0,0,1,1,1).userData.finish='timber';
 for(let side of [-1,1]){
  function edge(v,y){return [side*breadth(v),y+sheer(v),v*9-4.5]}
  for(let j=0;j<24;j++){
   let u=j/24,v=(j+1)/24;
   for(let [height,c,r] of [[1.44,wood,.142],[1.78,oak,.077],[1.04,brass,.084],[.58,black,.153]])beam(g,c,edge(u,height),edge(v,height),r);
   beam(g,wood,edge(u,1.42),edge(u,1.79),.062)
  }
  for(let j=-2;j<=2;j++){
   let x=side*breadth((j*1.22+4.5)/9);
   box(g,0x211916,x,1.2,j*1.22,.093,.285,.403);
   post(g,black,x,1.22,j*1.22,.185,.692).rotation.z=pi/2;
   post(g,0x594738,x+side*.318,1.22,j*1.22,.214,.05).rotation.z=pi/2
  }
  for(let z of [-.7,.03,.76,1.49,2.22])beam(g,black,[0,8.16,1.2],[side*1.48,1.48,z],.029);
  for(let j=1;j<16;j++){
   let v=j/19;
   beam(g,wood,[side*1.48*(1-v),1.48+v*6.68,-.7+1.9*v],[side*1.48*(1-v),1.48+v*6.68,2.22-1.02*v],.024)
  }
  beam(g,black,[side*2.56,8.1,1.2],[side*1.28,1.64,-3.2],.031);
  beam(g,black,[0,9.3,1.2],[side*1.08,1.6,-3.56],.028);
  post(g,wood,side*.76,1.993,-3.48,.091,.98);
  post(g,black,side*.76,2.39,-3.48,.287,.45);
  post(g,0xffb457,side*.76,2.39,-3.48,.298,.298)
 }
 post(g,wood,0,5.42,1.2,.216,8.1);
 for(let y of [3.1,4,7.1,8.25,8.74])post(g,black,0,y,1.2,.25,.12);
 beam(g,wood,[-2.63,8.12,1.2],[2.63,8.12,1.2],.136);
 beam(g,wood,[0,1.38,3.2],[0,2.27,6.15],.188);
 beam(g,black,[0,8.72,1.2],[0,2.27,6.15],.034);
 mesh(g,'canvas',fabric,0,0,0,1,1,1).userData.finish='linen';
 mesh(g,'jib',fabric,0,0,0,1,1,1).userData.finish='linen';
 for(let j=0;j<12;j++){
  let v=j/12;
  box(g,enemy?red:black,v*1.92+.08,9.08+.09*sin(6*v),1.2+.127*sin(6*v),.17,.71,.045)
 }
 box(g,wood,0,1.73,-3.59,1.46,.483,.57);
 for(let x of [-.48,0,.48])box(g,brass,x,1.746,-3.892,.31,.259,.057);
 batch(g);return g
}
const hero=person(0),boat=shipModel(false),enemy=shipModel(true);
boat.position.set(0,-.65,51);enemy.position.set(31,-.65,86);
const folk=[],watch=[],loot=[];
for(let i=0;i<10;i++){
 const a=person(2+i%3);a.g.position.set((i%5-2)*20+(i<5?2:-2),0,rnd()*70-35);a.speed=.8+rnd()*.8;folk.push(a)
}
for(let i=0;i<6;i++){let a=person(1);a.g.visible=false;watch.push(a)}
for(let [x,z] of [[0,10],[-21,-27],[37,9],[-12,22],[22,33],[-39,19],[0,-32],[65,93],[79,89]]){
 let g=group(scene,x,0,z);box(g,wood,0,.45,0,1.55,.9,.96);post(g,oak,0,.93,0,.95,1.55).rotation.z=pi/2;
 for(let i of [-1,1])box(g,brass,i*.54,.72,0,.13,1.34,1.01);box(g,brass,0,.79,.54,.27,.32,.12);loot.push(g)
}
let bell=group(scene,-20,0,-20);
for(let i of [-1,1])post(bell,wood,i*1.5,2,0,.31,4);
box(bell,wood,0,4,0,3.6,.35,.35);mesh(bell,"bell",0xc59149,0,2.12,0,1,1,1);oval(bell,black,0,1.96,0,.44,.44,.44)
const marker=mesh(scene,'gem',brass,0,3,0,1,1.6,1);marker.material=new T.MeshBasicMaterial({color:0xffcd32});
const hoop=new T.Mesh(new T.TorusGeometry(2,.08,6,32),marker.material);hoop.rotation.x=pi/2;scene.add(hoop);
// Bake a directional shadow pass once for the static waterfront.
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-78,right:78,bottom:-77,top:77,near:.5,far:190});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.07;sun.shadow.bias=-.0006;
for(let o of fixed.children)o.receiveShadow=o.castShadow=true;
hero.shade.material=new T.MeshBasicMaterial({color:0x26101d,transparent:true,opacity:.41,depthWrite:false});
hero.shade.scale.set(1.25,.018,.93);
