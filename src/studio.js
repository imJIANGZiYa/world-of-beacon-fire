const canvas=document.querySelector('canvas'),$=id=>document.getElementById(id)
const renderer=new T.WebGLRenderer({canvas,antialias:true})
const camera=new T.PerspectiveCamera(31,1,.015,28)
const model=puppet({...hero,look:-.12,tilt:.022,step:.088}).build('木偶兵')
const backdrop=material(`
varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}`,`
varying vec2 uv0;
void main(){
 vec2 p=uv0-.5;
 float paper=texture2D(ink,uv0*.72).r-.5;
 float fibre=texture2D(ink,uv0*vec2(1.4,4.)).b-.5;
 vec3 c=mix(vec3(.923,.835,.686),vec3(.726,.576,.411),.14+1.42*dot(p,p));
 gl_FragColor=vec4(c+paper*.052+fibre*.03+grain()*.57,1.);
}`,{depthWrite:false})
let bg=new T.Mesh(new T.PlaneGeometry(2,2),backdrop)
bg.frustumCulled=false;bg.renderOrder=-1;world.add(bg)
let shade=new T.Mesh(new T.PlaneGeometry(1.7,1.12),material(`
varying vec2 coord;
void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
uniform vec4 soles;
varying vec2 coord;
void main(){
 vec2 p=coord*vec2(1.7,1.12);
 float blur=exp(-12.*dot(p,p));
 vec2 left=p-vec2(-.103,-soles.x),right=p-vec2(.103,-soles.z);
 float contact=exp(-145.*dot(left,left)-14.*soles.y)+exp(-145.*dot(right,right)-14.*soles.w);
 gl_FragColor=vec4(.15,.09,.055,.32*blur+.52*contact);
}`,{transparent:true,depthWrite:false,side:T.FrontSide}))
shade.position.y=.012;shade.rotation.x=-pi/2;world.add(shade)
const soles=new T.Vector4()
shade.material.uniforms.soles={value:soles}
let playing=true,elapsed=0,action='turn',lastSample=-1
function togglePlay(on){
  playing=on;$('play').textContent=playing?'暂停':'播放'
}
$('play').onclick=()=>{togglePlay(!playing);$('play').blur()}
$('clip').onchange=()=>{
  action=$('clip').value;elapsed=0;lastSample=-1
  $('cursor').max=clips[action];togglePlay(true);$('clip').blur()
}
$('cursor').oninput=()=>{
  togglePlay(false);elapsed=Number($('cursor').value)
}
function sampleAction(){
  moveFigures(elapsed,action)
  const legs=actors[0].nodes
  const l=legs[11].matrixWorld.elements,r=legs[14].matrixWorld.elements
  soles.set(l[14],l[13]-.115,r[14],r[13]-.115)
  $('cursor').value=elapsed
  $('time').textContent=elapsed.toFixed(1)+' / '+clips[action].toFixed(1)+' s'
  lastSample=elapsed;dirty=true
}
let yaw,pitch,radius,focus,spin=false,last=0,dirty=true
const views={home:[-.48,.148,3.84,.92],front:[0,.035,3.84,.92],side:[-pi/2,.04,3.84,.92],back:[pi,.05,3.84,.92],face:[-.41,.03,.85,1.626],arm:[1.04,.15,1.27,1.174,.17]}
const presets=[...document.querySelectorAll('[data-view]')]
function setSpin(on){spin=on;$('spin').textContent=spin?'停止旋转':'自动旋转'}
function select(name){
  const [y,p,r,h,x=0]=views[name]
  yaw=y;pitch=p;radius=r;focus=V(x,h,0);dirty=true;setSpin(false)
  for(let b of presets)b.setAttribute('aria-pressed',b.dataset.view===name)
}
function draw(t){
  if(spin){yaw+=Math.min(50,t-last)*.00039;dirty=true}
  if(playing)elapsed=(elapsed+Math.min(80,t-last)*.001)%clips[action]
  if(elapsed!==lastSample){
    sampleAction()
    lightMaps.update(elapsed,!playing)
  }
  last=t
  if(!dirty)return
  const d=radius*(innerWidth<730?Math.max(1.46,.70/camera.aspect):1)
  camera.position.copy(focus).addScaledVector(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),d)
  camera.lookAt(focus);renderer.render(world,camera);dirty=false
}
function zoom(factor){
  radius=T.MathUtils.clamp(radius*factor,.54,6.1);dirty=true
}
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);dirty=true
}
const pointers=new Map()
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);setSpin(false)
}
canvas.onpointermove=e=>{
  const point=pointers.get(e.pointerId)
  if(!point)return
  const [x,y]=point,dx=e.clientX-x,dy=e.clientY-y
  if(pointers.size===2){
    const [u,v]=[...pointers.values()].find(a=>a!==point)
    zoom(Math.hypot(x-u,y-v)/Math.max(1,Math.hypot(e.clientX-u,e.clientY-v)))
  }
  if(e.buttons===2||e.shiftKey||pointers.size>1){
    let k=camera.position.distanceTo(focus)*.555/innerHeight/pointers.size
    focus.addScaledVector(V(1,0,0).applyQuaternion(camera.quaternion),-dx*k)
    focus.addScaledVector(V(0,1,0).applyQuaternion(camera.quaternion),dy*k)
  }else{
    yaw-=dx*.009;pitch=T.MathUtils.clamp(pitch+dy*.007,-1.25,1.25)
    presets.forEach(b=>b.setAttribute('aria-pressed','false'))
  }
  pointers.set(e.pointerId,[e.clientX,e.clientY]);dirty=true
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.onwheel=e=>zoom(Math.exp(e.deltaY*.0013))
for(let b of presets)b.onclick=()=>select(b.dataset.view)
$('reset').onclick=canvas.ondblclick=()=>select('home')
$('spin').onclick=()=>setSpin(!spin)
$('plus').onclick=()=>zoom(.8);$('minus').onclick=()=>zoom(1.25)
window.onkeydown=e=>{
  if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='SELECT'){
    e.preventDefault();togglePlay(!playing)
  }
  if(e.code==='KeyB'&&!e.repeat){
    expressive.value=1-expressive.value;dirty=true
    document.querySelector('small').textContent=expressive.value?'壹 · 朱漆步卒':'壹 · 基础着色'
  }
}
window.onresize=resize
sampleAction()
const lightMaps=bakeLight(renderer,true)
bindLighting($('light'),()=>{dirty=true;lightMaps.update(elapsed,true)})
resize();select('home');renderer.setAnimationLoop(draw)
