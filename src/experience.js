let noticeTimer
function notifyScene(message){
  const box=$('notice')
  box.textContent=message;box.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>box.hidden=true,3800)
}

// Use the device's forward vector, excluding roll, so the horizon stays level.
function installMotion(){
  let supported=false
  try{supported=handheld&&window.isSecureContext&&!!window.DeviceOrientationEvent}catch{}
  const button=document.createElement('button')
  button.id='motion';button.hidden=!supported
  nav.insertBefore(button,$('home'))
  let on=false,reference=null,timeout,serial=0
  const q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),v=V()
  const adjust=new T.Quaternion().setFromAxisAngle(V(1,0,0),-pi/2)
  const rad=T.MathUtils.degToRad
  function label(){
    button.textContent=on?'关闭体感':'开启体感'
    button.setAttribute('aria-pressed',String(on))
  }
  function reset(){reference=null}
  function read(event){
    const {alpha,beta,gamma}=event
    if(!on||![alpha,beta,gamma].every(Number.isFinite))return
    clearTimeout(timeout)
    const angle=screen.orientation?.angle??window.orientation??0
    q.setFromEuler(e.set(rad(beta),rad(alpha),-rad(gamma),'YXZ')).multiply(adjust)
    v.set(0,0,-1).applyQuaternion(q)
    const y=Math.atan2(-v.x,-v.z),x=Math.asin(T.MathUtils.clamp(v.y,-1,1))
    if(reference&&reference.angle===angle&&!renderer.xr.isPresenting){
      const d=y-reference.y
      if(Math.abs(v.y)<.998)yaw+=Math.atan2(Math.sin(d),Math.cos(d))
      pitch=T.MathUtils.clamp(pitch+x-reference.x,-1.52,1.52)
    }
    reference={x,y,angle}
  }
  function stop(reason){
    serial++;on=false;reset();clearTimeout(timeout)
    window.removeEventListener('deviceorientation',read)
    label()
    if(reason)notifyScene(reason)
  }
  async function start(){
    if(!supported)return
    const id=++serial
    try{
      if(typeof DeviceOrientationEvent.requestPermission==='function'){
        const result=await DeviceOrientationEvent.requestPermission()
        if(result!=='granted')throw Error('permission')
      }
      if(id!==serial)return
      on=true;reset();label()
      window.addEventListener('deviceorientation',read)
      timeout=setTimeout(()=>stop('没有收到体感数据，已切换到拖动环视'),3000)
    }catch{
      if(id===serial)stop('未获得体感权限，已切换到拖动环视')
    }
  }
  button.onclick=()=>on?stop():start()
  window.addEventListener('orientationchange',reset)
  document.addEventListener('visibilitychange',reset)
  label()
  return {supported,start,stop,reset}
}

function installCover(){
  const choices=$('experience'),enter=$('enter'),hint=$('hint'),silent=$('silent')
  const motion=installMotion()
  $('quality').textContent=safeQuality?'兼容画质':lowCost?'轻量画质':'标准画质'
  if(motion.supported)choices.add(new Option('体感环视','motion',true,true))
  function explain(){
    hint.textContent=choices.value==='motion'?'允许动作访问后，转动手机环视 · 建议佩戴耳机':
      choices.value==='vr'?'戴好头显，进入后转头环视':'建议佩戴耳机'
  }
  choices.onchange=explain;explain()
  Promise.resolve().then(()=>navigator.xr?.isSessionSupported?.('immersive-vr')).then(ok=>{
    if(!ok||sceneBoot.failed)return
    $('vr').hidden=false
    choices.add(new Option('沉浸 VR','vr',false,headset))
    if(!enter.disabled)explain()
  }).catch(()=>{})
  let enteringVR=false
  async function beginVR(){
    if(enteringVR||renderer.xr.isPresenting)return
    enteringVR=true
    let session
    try{
      session=await navigator.xr.requestSession('immersive-vr')
      await renderer.xr.setSession(session)
      renderer.xr.setFoveation(lowCost?.62:.35)
      motion.stop()
      camera.rotation.set(0,0,0)
      if(started)$('again').click()
      session.addEventListener('select',()=>{if(started)pause()})
      session.addEventListener('end',()=>{last=0;home();wake()})
    }catch{
      if(session)await session.end().catch(()=>{})
      notifyScene('VR 暂不可用，已切换到拖动环视')
    }finally{enteringVR=false}
  }
  $('vr').onclick=beginVR
  let generation=0
  // Losing the context during the permission sheet must cancel the old click.
  canvas.addEventListener('webglcontextlost',()=>{
    if(started||sceneBoot.failed)return
    generation++
    motion.stop();listen.mute()
    choices.disabled=false;silent.hidden=true;explain()
  })
  async function start(withSound){
    const id=++generation
    enter.disabled=choices.disabled=true
    enter.textContent='正在入场…'
    silent.hidden=true
    const wait=setTimeout(()=>{
      if(id===generation&&!sceneBoot.failed){hint.textContent='配乐仍在加载，可继续等待或静音进入';silent.hidden=false}
    },5500)
    try{
      const sound=withSound?listen.enable():Promise.resolve(listen.mute())
      const mode=choices.value==='vr'?beginVR():choices.value==='motion'?motion.start():Promise.resolve()
      await Promise.all([sound,mode])
      if(id!==generation||sceneBoot.failed)return
      // Only rewind if a permission dialog delayed the start.
      if(listen.time()>.15)listen.seek(0)
      started=true
      $('cover').hidden=true;document.body.classList.remove('opening')
      paused=false;last=0;lastPose=-1
      $('freeze').textContent='暂停';wake()
      if(!withSound)notifyScene('已静音，可随时开启声音')
    }catch{
      if(id!==generation||sceneBoot.failed)return
      motion.stop();listen.mute()
      if(renderer.xr.isPresenting)renderer.xr.getSession().end().catch(()=>{})
      enter.disabled=choices.disabled=false
      enter.textContent='重新进入'
      hint.textContent=listen.outputFailed()?'无可用音频输出，连接耳机或扬声器后重试，或静音进入':'配乐加载失败，请重试或静音进入'
      silent.hidden=false
    }finally{clearTimeout(wait)}
  }
  enter.onclick=()=>start(true);silent.onclick=()=>start(false)
  return motion
}
