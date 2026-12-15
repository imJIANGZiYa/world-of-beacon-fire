// A planted foot moves backwards relative to the hips at precisely the travel rate.
// The returning foot only clears the grass slightly. Both tracks are on the same clock.
const film={duration:60,fps:30,chapters:[0,12,26,46],names:['静默行军','烟火骤起','相继倒下','硝烟散去']}
const beat=t=>Math.floor(t*film.fps+1e-7)/film.fps
const heading=Math.PI-.304,dx=Math.sin(heading),dz=Math.cos(heading)
const marchMatrix=new THREE.Matrix4(),marchScale=new THREE.Vector3()
function trackActor(person){
  const matrix=new T.Matrix4()
  person.group.getMatrixAt(person.index,matrix)
  const e=matrix.elements
  person.x=e[12];person.z=e[14];person.scale=Math.hypot(e[0],e[2])
  person.detours=detours(person.x,person.z)
  person.cycle=.53+.14*person.rate/1.2+.06*person.offset
  person.lead=person.id===0
  person.delay=person.lead?.42:person.offset*2.35
  const stops=[Infinity,38.4,45,31.1,35.6,27.7,41.3,36.3,29,39,44]
  const wave=(person.id*43%101)/101
  person.fall=stops[person.id]??(wave<.71?26.2+wave*26:Infinity)
  const depth=person.x*dx+person.z*dz
  // Keep the column behind the observer clear of the camera.
  const across=-dz*person.x+dx*person.z
  if(depth<0&&across<-.7&&across> -2.36){
    person.detours.push({a:-depth-.62,b:2.6-depth,offset:-2.36-across})
  }
  person.speed=.274*(person.id===0?1:.89+.19*person.offset)*Math.min(1,Math.max(.23,(39-depth)/14.3))
  // Some figures hesitate in double support. Snap the pause to a planted pose,
  // then integrate the slowdown analytically so that reverse seeks are identical.
  const period=person.cycle*person.scale/person.speed
  const cue=12.6+person.offset*18
  person.halt=person.id%3===1?period*(.5*Math.round(2*(cue/period+person.offset-.05))+.05-person.offset):Infinity
  person.hold=1.34+.91*person.rate
  person.group.frustumCulled=false
}
function travel(t,p){
  // Ease into the procession and gradually come to rest. No wraparound or teleport.
  const u=Math.min(t,p.fall+.22)-p.delay
  const ramp=x=>x<0?0:x<1?x*x*.5:x-.5
  const v=u-p.halt
  return p.speed*(ramp(u)-3*ramp((u-49)/3)-ramp(v)+ramp(v-p.hold))
}
function march(person,t){
  if(person.x===undefined)trackActor(person)
  const {nodes:b,scale,id,offset,phase,rest}=person
  t=Math.min(t,person.fall+1.6)
  const elapsed=t-person.fall
  const buckle=ease(elapsed,0,.58),drop=ease(elapsed,.28,1.29)
  const settled=ease(elapsed,1.05,1.6)
  const distance=travel(t,person)
  let lateral=0
  for(const {a,b,offset} of person.detours){
    const shift=offset*(1-ease(Math.max(a-distance,distance-b),0,3.6))
    lateral+=shift
  }
  // Leave the slowing column a little room when the first two rows converge.
  if(person.lead)lateral=Math.max(lateral,.97*ease(distance,2.4,7.3))
  const facing=person.lead?T.MathUtils.lerp(2.44,heading,ease(distance,0,1.25)):heading
  const x=person.x+dx*distance-dz*lateral,z=person.z+dz*distance+dx*lateral
  const y=ground(x,z)
  const cycle=distance/(scale*person.cycle)+offset
  const sway=Math.sin(tau*(cycle-.05)),stride=Math.cos(tau*(cycle-.05))
  const stop=t-person.delay-person.halt
  const wait=ease(stop,0,1)-ease(stop,person.hold,person.hold+1)
  const active=ease(t,person.delay,person.delay+1)*(1-ease(t,49+person.delay,52+person.delay))*(1-buckle)*(1-wait)
  const breath=Math.sin(t*1.02+phase)*(1-buckle)
  const shin=person.cycle,legs=person.legs
  let low=-.017-.014*(1-Math.cos(tau*cycle*2))*active-.003*breath
  shift.set(.032*sway*active,-.02,.009*active)
  for(let k=0;k<2;k++){
    const i=9+3*k,sole=rest[i+2].pivot,hip=rest[i].pivot
    const f=(cycle+k*.5)%1,swing=ease(f,.605,1)
    const toe=legs[k],height=Math.sin(Math.PI*swing)
    const pos=shin*(.3025-f+swing)
    const sx=sole.x+pos*Math.sin(heading-facing),sz=pos*Math.cos(heading-facing)
    const wx=x+scale*(Math.cos(facing)*sx+Math.sin(facing)*sz),wz=z+scale*(Math.cos(facing)*sz-Math.sin(facing)*sx)
    toe.x=sx-sole.x;toe.z=sz-sole.z
    toe.y=(ground(wx,wz)-y)/scale+.054*height
    toe.rot=.128*height*(1-2*swing)
    const reach=b[i+1].position.length()+b[i+2].position.length()
    const wxLocal=hip.x+shift.x-sx
    low=Math.min(low,sole.y+toe.y-hip.y+Math.sqrt(Math.max(.1,reach*reach-wxLocal**2-(sz-shift.z)**2))-.002)
  }
  shift.y=low
  b[0].position.copy(rest[0].pivot).add(shift)
  b[0].rotation.set(0,0,0)
  const slump=.065+.051*offset+.01*breath+.046*wait
  // The forward gaze returns slowly, with almost no arm drive or head bob.
  b[1].rotation.set(slump+.017*active*stride+.24*buckle-.34*drop,
    -.044*stride*active-.43*person.step,-.043*sway*active+.032*person.sign*buckle,'YXZ')
  if(person.lead)b[1].rotation.y-=.15*(1-ease(distance,0,1.25))
  for(let k=0;k<2;k++){
    const i=3+k*3,s=k*2-1,toe=legs[k]
    b[i].rotation.set(-person.step*s*1.8-s*.169*sway*active+.05*breath-.49*buckle+.73*drop,0,
      s*(-.056+.013*stride*active+.32*buckle+.16*drop))
    b[i+1].rotation.x=.099-s*person.step*.86-.05*stride*active-.59*buckle+.74*drop
    if(k===0||person.guarded){
      b[i].rotation.x-=(k===0?.18+.073*Math.sin(phase)-.107*sway*active:.12)*(1-drop)
      b[i+1].rotation.x-=(k===0?1.24+.122*Math.cos(phase):.48)*(1-drop)
      b[i].rotation.z+=s*.055
    }
    b[i+2].rotation.set(.046*breath+.26*buckle,0,.037*s*stride*active)
    plant(person,9+3*k,shift,toe.z,toe.y,toe.rot)
  }
  if(buckle>0){
    // Fold the knees first. Rotate into the local slope, then leave the figure still.
    const slope=Math.atan((ground(x+dx*.82,z+dz*.82)-ground(x-dx*.82,z-dz*.82))/1.64)
    const roll=person.sign*(.13+.17*offset)
    const angle=(Math.PI*.5-slope+.039)*drop
    b[0].rotation.set(angle,roll*drop,roll*.19*drop,'YXZ')
    b[0].position.y=T.MathUtils.lerp(.91+low,.66,buckle)*(1-drop)+(.176+.032*(1-settled))*drop
    b[0].position.z=.4*drop
    for(let i of [9,12]){
      b[i].rotation.x=T.MathUtils.lerp(b[i].rotation.x,-.79,buckle)*(1-drop)+.077*drop
      b[i+1].rotation.x=T.MathUtils.lerp(b[i+1].rotation.x,1.46,buckle)*(1-drop)+.27*drop
      b[i+2].rotation.x*=1-buckle
    }
    b[15].rotation.x=b[16].rotation.x=-.65*buckle*(1-drop)
  }
  const peak=Math.min(b[15].rotation.x,b[16].rotation.x)
  for(const i of [15,16])b[i].rotation.x=Math.min(b[i].rotation.x,peak*.5)
  poseHand(person,sway,breath,drop)
  marchMatrix.makeRotationY(facing).scale(marchScale.setScalar(scale)).setPosition(x,y,z)
  watchViewer(person,marchMatrix,breath)
  b[0].updateMatrixWorld(true)
  person.skeleton.update()
  palette.value.image.data.set(person.skeleton.boneMatrices,id*boneCount*16)
  dress(person,marchMatrix,drop)
  person.group.setMatrixAt(person.index,marchMatrix)
  if(person.index===person.group.count-1)person.group.instanceMatrix.needsUpdate=true
  person.contact[0]=x;person.contact[1]=z
}
function storyAt(t){
  const smoke=pulse(t,9,21,40,59)
  const flame=pulse(t,11,16,37,51)
  const veil=pulse(t,19,32,44,57)
  const flicker=waves.reduce((acc,cue)=>acc+Math.exp(-Math.pow((t-cue)/.39,2)),0)
  illumination.story.value.set(smoke,flame,veil,flicker)
}
