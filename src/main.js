const settings={seed:673,crowd:lowCost?98:170,grass:lowCost?3000:6300,eye:1.04,pitch:.218,fov:56}
const $=id=>document.getElementById(id),nav=document.querySelector('nav')
window.addEventListener('error',()=>{$('status').hidden=false;$('status').textContent='未能启动场景，请用支持 WebGL 2 的浏览器打开。'})
const renderer=new T.WebGLRenderer({antialias:!lowCost,alpha:false})
document.body.appendChild(renderer.domElement)
const canvas=renderer.domElement
const camera=new T.PerspectiveCamera(settings.fov,1,.035,220)
camera.rotation.order='YXZ'
renderer.xr.enabled=true
renderer.xr.setFramebufferScaleFactor(lowCost?.78:1)
renderer.xr.setReferenceSpaceType('local')
const rig=new T.Group()
world.add(rig);rig.add(camera);rig.position.y=settings.eye
seed=settings.seed
sky();land();fortress()
// Keep the original formation independent of changes to terrain and wall generation.
seed=(2920119945+settings.seed-673)>>>0
flags()
const feet=ranks(settings.crowd)
reeds(settings.grass,feet);smoke();motes();trees()
props();fieldProps()
const sentries=wallCast()
sentries(0)
const effects=installScore(),listen=soundscape()
const epilogue=installEpilogue()
storyAt(0);effects(0);moveFigures(0);meadow.update()
let lastPose=0
const lightMaps=bakeLight(renderer)
bindLighting($('light'),()=>lightMaps.update(clock.value,true))
let pitch,yaw,zoom,point,paused=false,timer,frozenView
function resize(){
  if(renderer.xr.isPresenting)return
  frozenView=null
  camera.aspect=innerWidth/innerHeight
  camera.fov=Math.min(87,settings.fov+Math.max(0,1.5-camera.aspect)*31)+zoom
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,lowCost?1:1.5,(lowCost?1280:1800)/innerWidth))
  renderer.setSize(innerWidth,innerHeight)
}
function home(){
  pitch=settings.pitch;yaw=zoom=0;camera.position.set(0,0,0);resize()
}
function wake(){
  for(const el of [nav,$('film')])el.classList.remove('idle')
  clearTimeout(timer)
  timer=setTimeout(()=>{if(!paused)for(const el of [nav,$('film')])el.classList.add('idle')},3200)
}
function pause(){
  if(clock.value>=film.duration){seek(0);paused=false}
  else paused=!paused
  $('freeze').textContent=paused?'继续':'暂停';wake()
}
function seek(t){
  clock.value=T.MathUtils.clamp(t,0,film.duration)
  lastPose=-1;last=0;$('freeze').textContent=paused?'继续':'暂停';wake()
}
$('rate').onchange=()=>{film.fps=Number($('rate').value);lastPose=-1;$('rate').blur();wake()}
$('film').onpointermove=wake
$('seek').oninput=()=>{seek(Number($('seek').value));if(!paused&&clock.value<60)pause()}
$('seek').onchange=()=>$('seek').blur()
$('chapter').onchange=()=>{
  seek(film.chapters[$('chapter').selectedIndex]);paused=false;$('freeze').textContent='暂停';$('chapter').blur()
}
$('again').onclick=()=>{seek(0);paused=false;$('freeze').textContent='暂停';$('again').blur()}
window.onresize=resize
canvas.onpointerdown=e=>{
  point=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  wake();if(!point)return
  yaw+=(e.clientX-point[0])*2.3/innerWidth
  pitch=T.MathUtils.clamp(pitch+(e.clientY-point[1])*1.37/innerHeight,-1.52,1.52)
  point=[e.clientX,e.clientY]
}
canvas.onlostpointercapture=()=>point=null
canvas.onwheel=e=>{
  zoom=T.MathUtils.clamp(zoom+e.deltaY*.022,-39,13);resize();wake()
}
$('gate').title='再次点击近看城头守军'
$('gate').onclick=()=>{
  const closer=zoom===-28&&yaw===-.382
  yaw=closer?-.695:-.382;pitch=closer?.226:.18;zoom=closer?-39:-28;resize()
}
$('ridge').onclick=()=>{yaw=1.48;pitch=.198;zoom=-17;resize()}
$('home').onclick=home;$('freeze').onclick=pause
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>{$('full').textContent=document.fullscreenElement?'退出':'全屏'}
nav.onclick=e=>{e.target.blur();wake()}
window.onkeydown=e=>{
  if(e.target.tagName==='BUTTON'||e.target.tagName==='SELECT')return
  if(e.code==='KeyB'&&!e.repeat){
    expressive.value=1-expressive.value
    $('mode').textContent=expressive.value?'干笔着色':'基础着色'
    $('mode').hidden=false
    clearTimeout(window.labelTimer)
    window.labelTimer=setTimeout(()=>$('mode').hidden=true,1500)
  }
  if(e.code==='KeyR')home()
  if(e.code==='Space'){e.preventDefault();pause()}
  wake()
}
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{
  $('vr').hidden=!ok
  $('vr').onclick=async()=>{
    try{
      let session=await navigator.xr.requestSession('immersive-vr')
      await renderer.xr.setSession(session)
      renderer.xr.setFoveation(lowCost?.62:.35)
      camera.rotation.set(0,0,0)
      $('again').click()
      session.addEventListener('select',pause)
      session.addEventListener('end',()=>{last=0;home();wake()})
    }catch{ $('vr').textContent='重试 VR' }
  }
}).catch(()=>{})
home();wake()
let last=0
renderer.setAnimationLoop((now,xrFrame)=>{
  if(!renderer.xr.isPresenting)camera.rotation.set(pitch,yaw,0,'YXZ')
  const changed=sampleViewer(xrFrame)
  if(!paused&&last)clock.value=Math.min(film.duration,clock.value+Math.max(0,Math.min(.25,(now-last)/1000)))
  if(clock.value>=film.duration){if(!paused)wake();paused=true;$('freeze').textContent='重播'}
  const t=clock.value
  // A stationary paused desktop view needs no new GPU work. Keep XR head tracking live.
  if(paused&&!renderer.xr.isPresenting){
    const key=[t,yaw,pitch,camera.fov,expressive.value,illumination.lit.value].join('/')
    if(!changed&&frozenView===key&&lastPose>=0){listen(t,true,camera);last=now;return}
    frozenView=key
  }else frozenView=null
  storyAt(t);effects(t);epilogue(t)
  const frame=beat(t)
  if(frame!==lastPose){
    moveFigures(frame);sentries(frame);meadow.update()
    lightMaps.update(frame,paused||lastPose<0);lastPose=frame
  }else if(changed){
    turnHeads();sentries(frame)
    if(paused&&!renderer.xr.isPresenting)lightMaps.update(frame,true)
  }
  if(document.activeElement!==$('seek'))$('seek').value=t
  if(document.activeElement!==$('chapter'))$('chapter').selectedIndex=film.chapters.filter(a=>a<=t).length-1
  $('stamp').textContent=(t>=60?'1:00':'0:'+String(Math.floor(t)).padStart(2,'0'))+' / 1:00'
  last=now
  renderer.render(world,camera)
  listen(t,paused,renderer.xr.isPresenting?renderer.xr.getCamera():camera)
  $('status').hidden=true
})

