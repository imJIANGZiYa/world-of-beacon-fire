// Each rigid wooden piece belongs to a single joint. A prototype shares its
// skeleton; a separate row in the floating-point palette stores each actor's pose.
const actors=[],palette={value:null}
const boneGLSL=`
attribute float joint;
attribute float actor;
uniform highp sampler2D poses;
mat4 boneAt(int id){
  ivec2 index=ivec2(id*4,int(actor));
  return mat4(texelFetch(poses,index,0),texelFetch(poses,index+ivec2(1,0),0),
              texelFetch(poses,index+ivec2(2,0),0),texelFetch(poses,index+ivec2(3,0),0));
} 
mat4 jointFrame(){
  mat4 frame=boneAt(int(joint));
  if(joint==0. && position.z>-.04){
    // Front lames pivot from the belt. Feather the centre overlap and side seams.
    float right=smoothstep(-.065,.065,position.x);
    float weight=smoothstep(-.04,.086,position.z);
    mat4 apron=boneAt(15)*(1.-right)+boneAt(16)*right;
    frame=frame*(1.-weight)+apron*weight;
  }
  return frame;
}`
const boneCount=17
const clips={wait:6.4,turn:4.8,step:4.4,flinch:3.6}
function jointAt(batch,id,parent,x,y,z){
  batch.joints[id]={parent,pivot:V(x,y,z).applyMatrix4(batch.m)}
  batch.starts.push([batch.w.length,id])
}
function bindFigure(batch,object){
  for(const s of [-1,1])batch.joints.push({parent:0,pivot:V(s*.094,.927,.111)})
  const nodes=batch.joints.map(({pivot},i)=>{
    const b=new T.Bone();b.position.copy(pivot)
    b.name=['骨盆','躯干','头','左肩','左肘','左腕','右肩','右肘','右腕','左髋','左膝','左踝','右髋','右膝','右踝','左裙甲','右裙甲'][i]
    return b
  })
  batch.joints.forEach(({parent},i)=>{
    if(parent<0)return
    nodes[i].position.sub(batch.joints[parent].pivot)
    nodes[parent].add(nodes[i])
  })
  nodes[0].updateMatrixWorld(true)
  const skeleton=new T.Skeleton(nodes)
  const ids=new Float32Array(batch.w.length)
  batch.starts.forEach(([start,id],i)=>ids.fill(id,start,batch.starts[i+1]?.[0]??ids.length))
  const copies=object.isInstancedMesh?object.count:1,rows=new Float32Array(copies)
  for(let i=0;i<copies;i++){
    const id=actors.length
    rows[i]=id
    // Deterministic timing independent of the scene's random stream.
    const hash=k=>T.MathUtils.euclideanModulo(Math.sin((id+2)*k)*438.39,1)
    actors.push({nodes,skeleton,id,group:object,index:i,legs:[{},{}],contact:[0,0],rest:batch.joints,look:batch.look,step:batch.step,
      offset:hash(12.13),rate:.78+.43*hash(31.32),phase:hash(4.13)*tau,
      sign:hash(19.16)>.5?1:-1})
  }
  const geom=object.geometry
  if(batch.watcher){
    const {mount,inlay}=batch.watcher
    const coords=new Float32Array(batch.w.length*2)
    for(const [i,x,y] of inlay){coords[2*i]=x;coords[2*i+1]=y}
    geom.setAttribute('uv',new T.BufferAttribute(coords,2))
    const inverse=new T.Quaternion().setFromRotationMatrix(mount).invert()
    const offset=V(0,.02,.128).applyMatrix4(mount).sub(batch.joints[2].pivot).applyQuaternion(inverse)
    const pupils=new T.InstancedBufferAttribute(new Float32Array(copies*2),2)
    geom.setAttribute('pupil',pupils)
    for(const id of rows)actors[id].watcher={
      inverse,mount,offset,pupils,eye:V(),target:V(),axis:V(),neck:V(),
      parent:new T.Matrix4(),undo:new T.Quaternion()
    }
  }
  geom.setAttribute('joint',new T.BufferAttribute(ids,1))
  geom.setAttribute('actor',object.isInstancedMesh?new T.InstancedBufferAttribute(rows,1):new T.BufferAttribute(new Float32Array(ids.length).fill(rows[0]),1))
  geom.computeBoundingSphere();geom.boundingSphere.radius+=.42
}

// Solve an articulated leg towards a fixed ankle. The knee pole points along +Z.
// Quaternion corrections keep the unlifted boot flat as the body shifts.
const limb={hip:new THREE.Vector3(),target:new THREE.Vector3(),dir:new THREE.Vector3(),pole:new THREE.Vector3(),knee:new THREE.Vector3(),a:new THREE.Vector3(),b:new THREE.Vector3(),q:new THREE.Quaternion()}
function plant(person,i,rootShift,dz,lift,toe){
  const {nodes:b,rest}=person
  const {hip,target,dir,pole,knee,a,b:lower,q}=limb
  hip.copy(rest[i].pivot).add(rootShift)
  target.copy(rest[i+2].pivot);target.y+=lift;target.z+=dz;target.x+=toe.x||0
  const upperLength=b[i+1].position.length(),lowerLength=b[i+2].position.length()
  dir.subVectors(target,hip)
  const length=Math.min(dir.length(),upperLength+lowerLength-.00001)
  dir.normalize()
  const along=(upperLength**2-lowerLength**2+length**2)/(2*length)
  const bend=Math.sqrt(Math.max(0,upperLength**2-along**2))
  pole.set(0,0,1).addScaledVector(dir,-dir.z).normalize()
  knee.copy(hip).addScaledVector(dir,along).addScaledVector(pole,bend)
  const flex=Math.atan2(knee.z-hip.z,hip.y-knee.y)
  b[i===9?15:16].rotation.x=-Math.max(0,flex-.065)*.98
  b[i].quaternion.setFromUnitVectors(a.copy(b[i+1].position).normalize(),lower.subVectors(knee,hip).normalize())
  q.setFromUnitVectors(a.copy(b[i+2].position).normalize(),lower.subVectors(target,knee).normalize())
  b[i+1].quaternion.copy(b[i].quaternion).invert().multiply(q)
  b[i+2].quaternion.copy(q).invert().multiply(q.setFromAxisAngle(rightAxis,toe))
}
const rightAxis=new THREE.Vector3(1,0,0),shift=new THREE.Vector3()
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const pulse=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d))
function pose(person,seconds,clip){
  const {nodes:b,id,offset,rate,sign,phase,rest}=person
  const t=seconds,action=clip
  let glance=0,advance=0,up=0,recoil=0,settle=0,weight=0
  const side=person.step>=0?-1:1
  const turnSide=person.look<-.65?1:person.look>.65?-1:sign
  const breath=Math.sin(t*tau/clips[clip]),sway=breath
  if(action==='turn'){
    glance=pulse(t,.32,1.57,2.67,4.28)
    weight=.38*pulse(t,.68,1.99,2.94,4.48)*turnSide
  }
  if(action==='step'){
    advance=pulse(t,.54,1.28,2.7,3.56)
    up=pulse(t,.5,.89,.92,1.32)+pulse(t,2.63,3.03,3.06,3.64)
    weight=side*(.65*pulse(t,1.13,1.75,2.19,2.99)-.82*up)
  }
  if(action==='flinch'){
    recoil=pulse(t,.53,.79,.91,1.66)
    settle=pulse(t,.8,1.26,1.62,3.15)
    weight=sign*(.83*recoil-.38*settle)
  }
  const stride=Math.min(.36,Math.abs(person.step)*1.9+.176)
  const along=stride*advance,lean=pulse(t,1.01,1.83,2.28,3.19)*(action==='step'?1:0)
  shift.set(.042*weight+.006*sway,-.008-.004*breath-.024*up-.057*recoil-.069*settle,
    along*.46+.009*sway-.087*recoil)
  // Lower the hip just enough to keep both feet within reach, even for wide stances.
  for(const s of [-1,1]){
    const i=s<0?9:12,ankle=rest[i+2].pivot,hip=rest[i].pivot
    const length=b[i+1].position.length()+b[i+2].position.length()
    const dx=hip.x+shift.x-ankle.x,dz=hip.z+shift.z-ankle.z-(s===side?along:0)
    shift.y=Math.min(shift.y,ankle.y-hip.y+Math.sqrt(Math.max(0,length*length-dx*dx-dz*dz))-.002)
  }
  b[0].position.copy(rest[0].pivot).add(shift)
  b[1].rotation.set(.014*breath+.09*lean-.22*recoil+.27*settle,.17*turnSide*glance-side*.117*advance+.034*sway,-.057*weight,'YXZ')
  const turn=turnSide*glance*1.04
  b[2].rotation.set(.033*breath-.084*glance-.28*recoil+.16*settle,turn+.036*sway+.13*sign*recoil,-.044*glance*turnSide+.085*recoil*sign,'YXZ')
  for(let s of [-1,1]){
    const i=s<0?3:6,leading=s===side
    b[i].rotation.set(.023*breath*s+(leading?.38:-.4)*advance-.37*recoil+.19*settle-.1*turnSide*s*glance,0,s*(.014*sway+.16*recoil+.073*settle+.044*up))
    b[i+1].rotation.x=-.043*(1+sway)-.19*up-.67*recoil-.18*settle-.15*glance*(s===turnSide?1:0)
    b[i+2].rotation.set(.08*breath-.17*recoil+.16*settle,0,s*.058*sway)
    plant(person,s<0?9:12,shift,leading?along:0,leading?.117*up:0,leading?-.18*up:0)
  }
  // Keep enough overlap over the lifted thigh when the other leg is straight.
  const peak=Math.min(b[15].rotation.x,b[16].rotation.x)
  for(const i of [15,16])b[i].rotation.x=Math.min(b[i].rotation.x,peak*.49)
  b[0].updateMatrixWorld(true)
  person.skeleton.update()
  palette.value.image.data.set(person.skeleton.boneMatrices,id*boneCount*16)
}
function moveFigures(time,clip){
  if(!palette.value){
    palette.value=new T.DataTexture(new Float32Array(boneCount*16*actors.length),boneCount*4,actors.length,T.RGBAFormat,T.FloatType)
    palette.value.needsUpdate=true
  }
  if(clip)for(const person of actors)pose(person,time,clip)
  else for(const person of actors)march(person,time)
  palette.value.needsUpdate=true
}
