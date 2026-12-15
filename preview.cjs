// Local regression capture in a disposable headless browser profile.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'puppet-view-'))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--mute-audio','--no-first-run','--disable-background-networking','--disable-extensions','--remote-debugging-pipe','--user-data-dir='+profile,'--enable-unsafe-swiftshader','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true})
let errors=0,wait={},id=0,buf='',sid
chrome.stderr.on('data',x=>{if(/ERROR|FATAL|GL_INVALID/.test(String(x)))console.log(String(x).slice(-600))})
chrome.stdio[4].on('data',chunk=>{
  buf+=chunk.toString();let parts=buf.split('\0');buf=parts.pop()
  for(const line of parts){
    const m=JSON.parse(line)
    if(m.id)wait[m.id](m.result??m.error)
    if(m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'))errors++
    if(m.method==='Runtime.exceptionThrown')console.log(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text)
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.log(String(m.params.args[0].value).slice(-950))
  }
})
function send(method,params={}){return new Promise(res=>{
  wait[++id]=res;chrome.stdio[3].write(JSON.stringify({method,params,id,sessionId:sid})+'\0')
})}
const sleep=ms=>new Promise(res=>setTimeout(res,ms))
const timer=setTimeout(()=>{chrome.kill();process.exit(1)},95000)
;(async()=>{
 let {targetId}=await send('Target.createTarget',{url:'about:blank'})
 sid=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
 await send('Runtime.enable');await send('Page.enable')
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:620,deviceScaleFactor:1,mobile:false})
 const page=process.argv.slice(2).find(arg=>arg&&!arg.startsWith('--'))||require('node:url').pathToFileURL(path.resolve('index.html')).href
 await send('Page.navigate',{url:page})
 await sleep(2300)
 const run=async expression=>{
   let r=await send('Runtime.evaluate',{expression,returnByValue:true,userGesture:true})
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text)
   return r.result?.value
 }
 async function enter(){
   for(let n=0;n<60&&!(await run('typeof started==="boolean" && !$("enter").disabled'));n++)await sleep(400)
   console.log(await run('if(clock.value!==0||started||!$("score").paused)throw Error("cover");[lowCost,$("experience").value]'))
   const {x,y}=await run('(()=>{const r=$("enter").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
   for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
   for(let n=0;n<50&&!(await run('started'));n++)await sleep(300)
   await sleep(710)
   console.log(await run(`(()=>{
     const m=$('score')
     if(!started||m.paused||m.currentTime<.05||Math.abs(m.currentTime-clock.value)>.35)throw Error('entry '+[$('hint').textContent,clock.value,m.currentTime,m.currentSrc])
     return [clock.value,m.currentTime,m.duration,m.currentSrc]
   })()`))
   await run('$("sound").click()')
 }
 async function capture(file){
  await sleep(450)
  let {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:92})
  fs.writeFileSync(file,Buffer.from(data,'base64'))
 }
 if(process.argv.includes('--recovery')){
   const assert=require('node:assert/strict')
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true})
   await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
   async function until(expr){
     for(let i=0;i<80;i++){if(await run(expr))return;await sleep(150)}
     throw Error(expr+' '+await run("document.getElementById('hint')?.textContent"))
   }
   async function load(source,mode='lite'){
     const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source})
     const url=new URL(page)
     url.searchParams.set('quality',mode)
     await send('Page.navigate',{url:url.href})
     await until("!!document.getElementById('enter')&&!document.getElementById('enter').disabled")
     await send('Page.removeScriptToEvaluateOnNewDocument',{identifier})
   }
   await load(`
     Object.defineProperty(HTMLMediaElement.prototype,'volume',{set(){throw Error('volume locked')}})
     Object.defineProperty(navigator,'xr',{value:{}})
   `)
   await enter()
   assert.ok(await run("world.getObjectByName('字迹散沙').geometry.attributes.position.count>1000"))
   await run("window.loss=renderer.getContext().getExtension('WEBGL_lose_context');loss.loseContext()")
   await until('interrupted&&paused')
   await sleep(350)
   await run('loss.restoreContext()')
   await until('!interrupted&&last>0&&!sceneBoot.failed')
   const saved=await run("clock.value")
   await run("$('freeze').click()")
   await until('clock.value>'+saved)
   assert.equal(await run('renderer.getContext().getError()'),0)
   console.log('Restored context and continued at',saved)
   await load(`
     const get=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='2d'?null:get.call(this,type,...args)}
   `,'safe')
   await enter()
   assert.ok(await run("safeQuality&&canvas.width<=313&&renderer.info.render.triangles>0"))
   assert.equal(errors,0)
   await load("HTMLCanvasElement.prototype.getContext=()=>null")
   assert.ok(await run("sceneBoot.failed&&$('hint').textContent.includes('WebGL 2')"))
   await run("$('enter').click()")
   await until("location.search.includes('quality=safe')&&document.getElementById('enter')?.textContent==='进入体验'")
   await send('Network.enable')
   await send('Network.setBlockedURLs',{urls:['*experience.js*']})
   await load('')
   assert.ok(await run("sceneBoot.failed&&$('hint').textContent.includes('experience.js')&&!$('hint').textContent.includes('WebGL')"))
   await send('Network.setBlockedURLs',{urls:[]})
   await run("$('enter').click()")
   await until("document.getElementById('enter')?.textContent==='进入体验'")
   console.log('Compatibility mode, blocked canvas, missing script and both retries passed')
   return
 }
 await capture('cover.jpg')
 await enter()
 console.log(await run('nav.style.display="none";$("film").style.display="none";paused=true;clock.value=1.25;[actors.length,palette.value.image.data.every(Number.isFinite),renderer.info.render]'))
 await capture('preview.jpg')
 await run('yaw=.58;pitch=.42;zoom=-31;resize()')
 await capture('gaze.jpg')
 await run('home()')
 console.log(await run(`(()=>{
   const p=actors[0],origin=viewer.clone(),ray=viewRay.clone()
   const guards=world.getObjectByName('城头面具')
   const body=new T.Matrix4(),face=new T.Matrix4(),toEye=V(),facing=V()
   let minMiss=180,maxTurn=0,minSpacing=Infinity,checked=0,maxOffset=0,closest=0,prevZ=Infinity
   for(let i=0;i<=120;i++){
     moveFigures(i*.5)
     if(i>1&&i<100&&p.contact[1]>=prevZ)throw Error('lead stopped at '+i*.5)
     prevZ=p.contact[1]
     for(const other of actors.slice(1)){
       const d=Math.hypot(other.contact[0]-p.contact[0],other.contact[1]-p.contact[1])
       if(d<minSpacing){minSpacing=d;closest=other.id}
     }
     for(const a of [-.73,0,.58,1.36,3.14]){
       viewRay.set(-Math.sin(a),.215,-Math.cos(a)).normalize()
       turnHeads();sentries(i*.5)
       for(const actor of actors){
         const w=actor.watcher
         actor.group.getMatrixAt(actor.index,body)
         face.fromArray(palette.value.image.data,(actor.id*boneCount+2)*16).premultiply(body).multiply(w.mount)
         facing.set(0,0,1).transformDirection(face)
         toEye.subVectors(viewer,w.eye).normalize()
         maxTurn=Math.max(maxTurn,T.MathUtils.radToDeg(facing.angleTo(toEye)))
         if(actor===p&&i<9)minMiss=Math.min(minMiss,T.MathUtils.radToDeg(w.axis.angleTo(toEye)))
         maxOffset=Math.max(maxOffset,V(0,.02,.128).applyMatrix4(face).distanceTo(w.eye))
         if(w.target.clone().sub(viewer).dot(viewRay)<.2)throw Error('target behind viewer')
         checked++
       }
       for(let j=0;j<guards.count;j++){
         guards.getMatrixAt(j,face)
         facing.set(0,0,1).transformDirection(face)
         const hinge=V().setFromMatrixPosition(face)
         if(facing.dot(gazeTarget(hinge,toEye).sub(hinge).normalize())<.999)throw Error('rampart pose')
         checked++
       }
     }
   }
   viewer.copy(origin);viewRay.copy(ray);lastPose=-1
   if(!(prevZ< -12&&minMiss>2&&maxTurn<75&&maxOffset<.0001))throw Error('tracking '+[minMiss,maxTurn,maxOffset,prevZ])
   return {checked,minMiss,maxTurn,minSpacing,closest,maxOffset,prevZ}
 })()`))
 for(const [file,side] of [['grip',1],['grip-front',-1]]){
   await run(`(()=>{
     const m=new T.Matrix4()
     equipment[0].getMatrixAt(0,m)
     const focus=V().setFromMatrixPosition(m).sub(rig.position)
     const view=V(.52,.095,.19*${side}).normalize().multiplyScalar(.57)
     if(${side}<0)view.set(.23,.09,-.48)
     camera.position.copy(focus).add(view)
     yaw=Math.atan2(view.x,view.z);pitch=-Math.asin(view.y/view.length())
     camera.fov=22;camera.updateProjectionMatrix()
   })()`)
   await capture(file+'.jpg')
 }
 await run('home()')
 console.log(await run('[rampart.length,equipment.map(o=>o.count),lowCost,renderer.info.render]'))
 await run('$("gate").click();seek(12.82)')
 await capture('garrison.jpg')
 await run('$("gate").click();seek(12.29)')
 await capture('watch.jpg')
 await run('home();seek(12.86)')
 await capture('siege.jpg')
 for(let [t,file] of [[17.21,'act2'],[34.7,'act3'],[51,'verse'],[55,'act4'],[56.55,'sand'],[60,'after']]){
   console.log(await run(`seek(${t});[actors.length,beat(1.01),beat(1.04)]`))
   await capture(file+'.jpg')
   if(t===17.21)console.log(await run('renderer.info.render'))
   console.log(await run('[lastPose,actors[0].contact,actors.filter(a=>a.fall<clock.value).length,palette.value.image.data.every(Number.isFinite)]'))
 }
 console.log(await run(`(()=>{
   const air=world.getObjectByName('尾声 · 风中沙')
   if(air.visible)throw Error('epilogue remains after 60s')
   const grains=air.children[1].geometry.attributes.position.count
   if(grains<1000)throw Error('empty glyphs')
   epilogue(55)
   air.updateMatrixWorld()
   const base=air.matrixWorld.clone()
   camera.rotation.y+=.25;sampleViewer();epilogue(55);air.updateMatrixWorld()
   if(!base.equals(air.matrixWorld))throw Error('verse follows camera')
   home();epilogue(0)
   if(air.visible)throw Error('verse rewind')
   return {grains}
 })()`))
 console.log(await run(`(()=>{
   let ticks=new Set()
   for(let k=0;k<60;k++)ticks.add(beat(k/60))
   if(ticks.size!==30)throw Error('cadence')
   for(const rate of [15,24,60,30]){
     $('rate').value=rate;$('rate').onchange()
     if(new Set(Array.from({length:60},(_,k)=>beat(k/60))).size!==rate)throw Error('rate')
   }
   $('chapter').selectedIndex=1;$('chapter').onchange()
   $('seek').value=11.99;$('seek').oninput()
   return [ticks.size,clock.value,paused,film.fps]
 })()`))
 await run("$('sound').click();$('freeze').click()")
 await sleep(810)
 console.log(await run(`(()=>{
   const music=$('score')
   if(music.paused||music.error||Math.abs(music.duration-60)>.2||Math.abs(music.currentTime-clock.value)>.25)throw Error('music start '+music.currentTime)
   pause()
   return [music.duration,music.currentTime,clock.value]
 })()`))
 await sleep(250)
 await run("if(!$('score').paused)throw Error('music pause');seek(34.1);pause()")
 await sleep(450)
 console.log(await run("if($('score').paused||Math.abs($('score').currentTime-clock.value)>.25)throw Error('music seek');[$('score').currentTime,clock.value]"))
 await run("$('again').click()")
 await sleep(330)
 await run("if($('score').paused||$('score').currentTime>1)throw Error('music replay')")
 await run("$('sound').click();$('again').click();pause();seek(1.25)")
 await run("if(!$('score').paused)throw Error('music mute')")
 console.log(await run('window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyL"}));[illumination.lit.value,expressive.value,paused]'))
 await capture('original-light.jpg')
 console.log(await run('$("light").click();[illumination.lit.value,expressive.value,paused]'))
 await run("yaw=-.41;pitch=-.32;camera.fov=57;camera.updateProjectionMatrix()")
 await capture("shadows.jpg")
 await run('$("gate").click()')
 await capture('gate.jpg')
 await run('nav.style.display="";$("film").style.display="";wake()')
 await capture('controls.jpg')
 await run('nav.style.display="none";$("film").style.display="none"')
 console.log(await run('window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyB"}));$("mode").hidden=true;expressive.value'))
 await capture('base.jpg')
 await run('window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyB"}));$("mode").hidden=true;home()')
 console.log(await run('canvas.dispatchEvent(new PointerEvent("pointermove")); yaw=Math.PI; pitch=.05; renderer.info.render'))
 await capture('reverse.jpg')
 await run('$("ridge").click()')
 await capture('ridge.jpg')
 console.log(await run('$("home").click();$("freeze").click();[yaw,paused,camera.fov]'))
 console.log(await run(`(()=>{
   if(!rampart.length||equipment[0].count+equipment[3].count!==actors.length)throw Error('missing cast')
   let maxError=0,tests=0
   const base=new T.Matrix4(),joint=new T.Matrix4(),held=new T.Matrix4()
   const sample=t=>{
     moveFigures(t);sentries(t);effects(t)
     for(const p of actors){
       if(t>p.fall)continue
       const {obj,i}=p.gear.find(g=>g.k===p.carries)
       obj.getMatrixAt(i,held)
       p.group.getMatrixAt(p.index,base)
       joint.fromArray(palette.value.image.data,(p.id*boneCount+5)*16)
       base.multiply(joint).multiply(new T.Matrix4().setPosition(p.rest[5].pivot)).multiply(inPalm)
       for(let j=0;j<16;j++)maxError=Math.max(maxError,Math.abs(held.elements[j]-base.elements[j]))
       tests++
     }
     return equipment.flatMap(obj=>Array.from(obj.instanceMatrix.array))
   }
   const first=sample(12.6)
   for(let t=0;t<=60;t+=.25){
     if(!sample(t).every(Number.isFinite))throw Error('invalid prop at '+t)
   }
   if(!sample(12.6).every((v,i)=>v===first[i]))throw Error('prop rewind')
   if(!(maxError<.00001))throw Error('palm drift '+maxError)
   return {tests,maxError}
 })()`))
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 await send('Page.navigate',{url:new URL('index.html?check=phone',page).href})
 await sleep(2200)
 await capture('cover-phone.jpg')
 await enter()
 console.log(await run(`(()=>{
   if(!lowCost||$('experience').value!=='motion')throw Error('mobile mode')
   for(const alpha of [0,40])window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha,beta:90,gamma:0}))
   if(Math.abs(yaw)<.4)throw Error('sensor yaw '+yaw)
   $('motion').click();home()
   return ['motion ok',$('motion').textContent]
 })()`))
 await send('Emulation.setTouchEmulationEnabled',{enabled:false})
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:620,deviceScaleFactor:1,mobile:false})
 console.log(await run('nav.style.display="none";$("film").style.display="none";paused=true;seek(17.21);[lowCost,actors.length,rampart.length]'))
 await capture('lite.jpg')
 console.log(await run('renderer.info.render'))
 await run('seek(55.63)')
 await capture('lite-sand.jpg')
 console.log(await run('world.getObjectByName("字迹散沙").geometry.attributes.position.count'))
 await run("Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=>'denied',configurable:true});$('motion').click()")
 await sleep(150)
 console.log(await run("if($('motion').getAttribute('aria-pressed')!=='false'||$('notice').hidden)throw Error('permission fallback');$('notice').textContent"))
 await send('Page.navigate',{url:new URL('puppet.html',page).href})
 await sleep(1650)
 console.log(await run('togglePlay(false);elapsed=0;[actors.length,actors[0].nodes.length,renderer.info.render]'))
 await capture('puppet.jpg')
 for(const [clip,at] of [['turn',2],['step',.92],['flinch',1.27]]){
   await run(`$('clip').value='${clip}';$('clip').onchange();$('cursor').value=${at};$('cursor').oninput()`)
   await capture(clip+'.jpg')
   console.log(await run('[action,elapsed,playing,soles.toArray(),palette.value.image.data.every(Number.isFinite)]'))
 }
 await run("select('side');$('clip').value='step';$('clip').onchange();$('cursor').value=.92;$('cursor').oninput()")
 await capture("side-step.jpg")
 console.log(await run(`(()=>{
   let maxDrift=0,maxLoop=0,person=actors[0]
   for(const [clip,duration] of Object.entries(clips)){
     pose(person,0,clip)
     const start=person.skeleton.boneMatrices.slice()
     for(let k=0;k<=100;k++){
       pose(person,k*duration/100,clip)
       if(!person.skeleton.boneMatrices.every(Number.isFinite))throw Error(clip)
       for(let i of clip==='step'?[14]:[11,14]){
         let ankle=person.nodes[i].matrixWorld.elements
         maxDrift=Math.max(maxDrift,person.rest[i].pivot.distanceTo(V(...ankle.slice(12,15))))
       }
     }
     start.forEach((v,i)=>{maxLoop=Math.max(maxLoop,Math.abs(v-person.skeleton.boneMatrices[i]))})
   }
   if(maxLoop>.0001||maxDrift>.0001)throw Error('unstable joint')
   return {maxDrift,maxLoop}
 })()`))
 await run("action='wait';elapsed=0;lastSample=-1;$('clip').value='wait';$('cursor').max=clips.wait")
 await run("document.querySelector('[data-view=face]').click()")
 await capture('mask.jpg')
 console.log(await run('$("light").click();let off=illumination.lit.value;$("light").click();[off,illumination.lit.value]'))
 if(errors>0)throw Error('Rendering errors: '+errors)
 console.log(await run("select('back');$('plus').click();$('spin').click();[radius,spin,yaw]"))
})().finally(async()=>{await send('Browser.close');clearTimeout(timer)})
chrome.on('exit',code=>{console.log('exit',code);clearTimeout(timer);if(path.dirname(profile)===os.tmpdir()&&path.basename(profile).startsWith('puppet-view-'))fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})})

