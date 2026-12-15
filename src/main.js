const settings={seed:673,crowd:lowCost?98:170,grass:lowCost?3000:6300,eye:1.04,pitch:.218,fov:56}
const $=id=>document.getElementById(id),nav=document.querySelector('nav')
if(sceneBoot.failed)throw Error('Scene dependencies unavailable')
const canvas=document.createElement('canvas')
function createRenderer(){
  // Use the actual drawing canvas, never a second context just to probe support.
  const options={antialias:!lowCost,alpha:false,depth:true,stencil:false}
  let context=canvas.getContext('webgl2',options)
  if(!context)context=canvas.getContext('webgl2',{antialias:false})
  if(!context){
    sceneBoot.fail('暂时无法启动 WebGL 2，请关闭其他图形页面后重试',true)
    throw Error('WebGL 2 context unavailable')
  }
  return new T.WebGLRenderer({canvas,context,...options})
}
const renderer=createRenderer()
document.body.appendChild(canvas)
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
let pitch,yaw,zoom,point,paused=true,timer,frozenView,started=false
function resize(){
  if(renderer.xr.isPresenting)return
  frozenView=null
  camera.aspect=innerWidth/innerHeight
  camera.fov=Math.min(87,settings.fov+Math.max(0,1.5-camera.aspect)*31)+zoom
  camera.updateProjectionMatrix()
  const ratio=Math.min(devicePixelRatio,safeQuality?.8:lowCost?1:1.5,(safeQuality?900:lowCost?1280:1800)/Math.max(innerWidth,innerHeight))
  renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio)
  canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'
}
function home(){
  motion.reset()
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
  listen.seek(clock.value)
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
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&started&&!paused&&!renderer.xr.isPresenting){
    pause();listen(clock.value,true,camera)
  }
})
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
  if(!started)return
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
const motion=installCover()
home();wake()
let last=0,firstFrame=true,interrupted=false,recoveryTimer
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  interrupted=true
  if(started){
    if(!paused)pause()
    listen(clock.value,true,camera)
    notifyScene('画面暂时中断，正在恢复…')
  }else{
    $('enter').disabled=true
    $('enter').textContent='正在恢复画面…'
  }
  scheduleRecovery()
})
function scheduleRecovery(){
  clearTimeout(recoveryTimer)
  if(interrupted&&!document.hidden){
    recoveryTimer=setTimeout(()=>sceneBoot.fail('图形资源暂时不可用，请重试',true),6000)
  }
}
document.addEventListener('visibilitychange',scheduleRecovery)
canvas.addEventListener('webglcontextrestored',()=>{
  if(sceneBoot.failed)return
  // Three rebuilds the GL state. Refill the targets that were baked only once.
  try{
    resize()
    lightMaps.restore(clock.value)
    last=0;lastPose=-1;interrupted=false
    clearTimeout(recoveryTimer)
    if(started){wake();notifyScene('画面已恢复，点「继续」播放')}
    else firstFrame=true
  }catch(error){
    console.warn(error)
    sceneBoot.fail('画面恢复失败，请重试',true)
  }
})
renderer.setAnimationLoop((now,xrFrame)=>{
  if(sceneBoot.failed||interrupted||(!started&&!firstFrame))return
  if(!renderer.xr.isPresenting)camera.rotation.set(pitch,yaw,0,'YXZ')
  const changed=sampleViewer(xrFrame)
  if(!paused){
    const music=listen.time()
    clock.value=Math.min(film.duration,music??(clock.value+(last?Math.max(0,Math.min(.25,(now-last)/1000)):0)))
  }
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
  if(started)listen(t,paused,renderer.xr.isPresenting?renderer.xr.getCamera():camera)
  if(firstFrame&&!renderer.getContext().isContextLost()){
    firstFrame=false
    sceneBoot.ready()
    $('status').hidden=true
    $('enter').disabled=false;$('enter').textContent='进入体验'
  }
})

