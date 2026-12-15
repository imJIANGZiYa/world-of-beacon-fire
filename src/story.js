// A score in scene seconds. Seek, replay and pause use the same clock as the wind.
function installScore(){
  const saved=seed;seed=691
  const centers=[],streaks=skyMarks(),fires=cinders()
  for(const [time,x,z] of [[12.95,9,-19],[17.35,-6,-9],[24,12,-12],[27.9,-2,-5],[33.6,3,-10],[38.5,6,-5],[43.27,-6,-14]]){
    const dust=material(`
      varying vec3 pos;
      varying vec2 q;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;q=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,`
      varying vec2 q;
      uniform float dustAlpha;
      void main(){
        vec3 drift=texture2D(ink,q*.66+vec2(.009,-.065)*time).rgb;
        float cover=1.-smoothstep(.13,.49,length((q-.5)+.13*(drift.rg-.5)));
        gl_FragColor=vec4(mix(vec3(.27,.246,.226),vec3(.618,.55,.492),drift.r),dustAlpha*cover*(.33+.47*drift.b));
      }`,{transparent:true,depthWrite:false})
    dust.uniforms.dustAlpha={value:0}
    const puff=new T.Mesh(new T.PlaneGeometry(),dust)
    puff.rotation.y=Math.atan2(-x,-z);puff.name='浮尘';world.add(puff)
    centers.push({time,x,z,puff})
  }
  seed=saved
  return t=>{
    fires(t)
    streaks.visible=t>10.9&&t<46
    for(const {time,x,z,puff} of centers){
      const a=t-time
      puff.visible=a>0&&a<6
      if(puff.visible){
        const spread=1-Math.exp(-a*1.4)
        puff.position.set(x-.52*a,ground(x,z)+.58*a,z)
        puff.scale.set(spread*(6+2.1*a),spread*(4+a*1.02),1)
        puff.material.uniforms.dustAlpha.value=1-ease(a,1.2,6)
      }
    }
  }
}

// Keep the stereo music centred. Only diegetic sounds follow the viewer's head.
function soundscape(){
  let ctx,master,wind,noise,enabled=false,previous=-1
  const active=new Set(),direction=V()
  const score=$('score')
  // Some mobile media implementations leave volume under system control.
  try{score.volume=.56}catch{}
  let pending=false,attempt=0
  // A missing output device is not a bad file. Trying another codec in that
  // case leaves Firefox waiting indefinitely on the final <source>.
  const outputFailed=()=>/MediaSinkAudioError/i.test(score.error?.message||'')
  const useBackup=()=>score.src.endsWith('.mp3')&&score.error&&!outputFailed()
  async function playMusic(){
    const ticket=++attempt
    pending=true
    let timer
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Playback timeout')),12000)})
    try{
      try{await Promise.race([score.play(),timeout])}
      catch(error){
        if(ticket!==attempt||!useBackup())throw error
        score.src='wanggui.wav'
        score.currentTime=clock.value
        await Promise.race([score.play(),timeout])
      }
    }finally{
      clearTimeout(timer)
      if(ticket===attempt)pending=false
    }
  }
  function init(){
    ctx=new AudioContext()
    master=ctx.createGain();master.gain.value=.42;master.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    src.buffer=noise;src.loop=true;wind=ctx.createGain();wind.gain.value=0
    filter.type='lowpass';filter.frequency.value=245
    src.connect(filter).connect(wind).connect(master);src.start()
  }
  function accent(seconds,hz,volume,x,z){
    const src=ctx.createBufferSource(),band=ctx.createBiquadFilter(),env=ctx.createGain(),pan=ctx.createPanner()
    src.buffer=noise;band.type='lowpass';band.frequency.value=hz;band.Q.value=2
    pan.positionX.value=x;pan.positionZ.value=z;pan.refDistance=8;pan.rolloffFactor=.42
    const t=ctx.currentTime
    env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(volume,t+.032)
    env.gain.exponentialRampToValueAtTime(.0001,t+seconds)
    src.connect(band).connect(env).connect(pan).connect(master)
    active.add(src);src.onended=()=>active.delete(src)
    src.start(t,0,seconds)
  }
  function clear(){
    if(!wind)return
    for(let src of active)src.stop()
    active.clear();previous=-1
    wind.gain.setTargetAtTime(0,ctx.currentTime,.025)
  }
  function label(){
    $('sound').textContent=enabled?'关闭声音':'开启声音'
    $('sound').setAttribute('aria-pressed',String(enabled));$('sound').blur()
  }
  function mute(){
    ++attempt;pending=false;enabled=false;score.pause();clear();label()
    if(ctx)ctx.suspend().catch(()=>{})
  }
  async function enable(start){
    if(useBackup())score.src='wanggui.wav'
    else if(score.error||score.networkState===3)score.load()
    if(!start||score.currentTime!==0)score.currentTime=clock.value
    // Start both in the click. Firefox may never settle resume() when there
    // is no default audio endpoint. Only the soundtrack drives the timeline.
    const playing=playMusic()
    const ticket=attempt
    try{
      if(!ctx)init()
      ctx.resume().catch(()=>{})
    }catch{ctx=null}
    await playing
    if(ticket!==attempt)return
    if(score.error)throw score.error
    if(!start&&paused)score.pause()
    enabled=true;label()
  }
  function problem(){
    return outputFailed()?'无可用音频输出，连接耳机或扬声器后点「开启声音」':'配乐未能播放，点「开启声音」重试'
  }
  function lost(error){
    if(error?.name==='AbortError'||!enabled)return
    mute();notifyScene(problem())
  }
  score.addEventListener('error',lost)
  score.addEventListener('waiting',()=>{
    if(enabled&&!paused)notifyScene('正在缓冲配乐…')
  })
  $('sound').onclick=()=>{
    if(enabled)mute()
    else if(!pending)enable(false).catch(()=>{mute();notifyScene(problem())})
  }
  function listen(t,stop,view){
    if(!enabled)return
    if(stop&&!score.paused)score.pause()
    if(!stop&&score.paused&&!pending&&!score.ended)playMusic().catch(lost)
    if(!ctx||ctx.state!=='running')return
    if(stop||previous>t||t-previous>.36){if(previous!==-1)clear();if(stop)return}
    view.getWorldDirection(direction)
    if(ctx.listener.forwardX){
      ctx.listener.forwardX.value=direction.x;ctx.listener.forwardY.value=direction.y;ctx.listener.forwardZ.value=direction.z
    }
    const swell=pulse(t,9,13,17,20)+pulse(t,23,27,43,47)
    wind.gain.setTargetAtTime(.041+.014*Math.sin(t*.57)+.087*swell,ctx.currentTime,.24)
    if(previous>=0){
      for(const [cue,cart] of crescendos){
        const [x,z]=carts[cart]
        if(previous<cue&&t>=cue){accent(2.3,81,1.19,x,z);accent(.51,460,.48,x,z)}
        if(previous<cue+.69&&t>=cue+.69)accent(1.3,237,.52,18+x,-40)
      }
      for(const cue of waves){
        if(previous<cue&&t>=cue){
          accent(1.14,2100,.072,Math.sin(cue)*6,-3)
        }
      }
      if(t<52&&Math.floor(previous/.61)!==Math.floor(t/.61)){
        const weight=(.084+.12*swell)*(.88+.12*Math.sin(t*5))
        accent(.32,155,weight,Math.sin(t*2.3)*4,-3)
      }
    }
    previous=t
  }
  // The media clock owns playback. Only explicit timeline operations seek the file.
  listen.time=()=>!enabled?null:score.ended?film.duration:score.currentTime
  listen.seek=t=>{if(enabled){clear();score.currentTime=t}}
  listen.enable=()=>enable(true)
  listen.outputFailed=outputFailed
  listen.mute=mute
  return listen
}
