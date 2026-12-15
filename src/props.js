// Decorative silhouettes for the painted procession. One instanced mesh per costume piece.
const walnut=0x51362a,iron=0x312b29,oxblood=0x8e3221,gilt=0xb38855
const propMatrix=new T.Matrix4(),propPoint=V(),propEuler=new T.Euler(0,0,0,'YXZ')
const wristPose=new T.Quaternion(),settlePose=new T.Quaternion()
const inPalm=new T.Matrix4().setPosition(palmCenter)
function poseHand(p,sway,breath,drop){
  const b=p.nodes,phase=p.phase
  const bend=p.carries===3?.09:.16
  const angle=bend+.14*Math.cos(phase)+.035*sway+.019*breath
  wristPose.setFromEuler(propEuler.set(angle,.18*Math.sin(phase),.16*Math.sin(phase*2)+.021*sway,'YXZ'))
  // Cancel the motion inherited from the elbow without cancelling the body's fall.
  b[5].quaternion.copy(b[1].quaternion).multiply(b[3].quaternion).multiply(b[4].quaternion)
    .invert().multiply(wristPose).slerp(settlePose.identity(),drop)
}
const equipment=[]
function props(){
  const pole=new Batch(),shield=new Batch(),bundle=new Batch(),bow=new Batch()
  pole.rod(walnut,[0,-.8,0],[0,1.37,0],.025,.021)
  pole.rod(iron,[0,1.25,0],[0,1.42,0],.029)
  pole.rod(gilt,[0,1.25,0],[0,1.29,0],.031)
  for(let s of [-1,1]){
    pole.tri([0,1.35,0],[s*.061,1.45,0],[0,1.77,0],s>0?0x857363:0x342e2a)
    pole.tri([0,1.35,0],[0,1.45,s*.042],[0,1.77,0],iron)
    pole.quad([0,1.28,0],[0,1.33,0],[s*.164,1.22,.065],[s*.128,1.185,.04],oxblood)
    pole.tri([s*.164,1.22,.065],[s*.128,1.185,.04],[s*.23,1.071,.147],0x702a1c)
  }
  shield.rod(iron,[0,0,0],[0,0,.071],.349,.365,14)
  for(const y of [-.051,.051]){
    shield.rod(hide,[0,y-.017,-.077],[0,y+.017,-.077],.057,.057,9)
    shield.box(walnut,0,y,-.021,.089,.034,.049)
  }
  shield.rod(oxblood,[0,0,.071],[0,0,.093],.324,.318,14)
  shield.rod(0x5c4431,[0,0,.092],[0,0,.128],.277,.217,14)
  shield.rod(iron,[0,0,.124],[0,0,.18],.118,.065,10)
  for(let i=0;i<10;i++){
    const a=tau*i/10,x=.298*Math.cos(a),y=.298*Math.sin(a)
    shield.rod(gilt,[x,y,.089],[x,y,.104],.016,.011,5)
    shield.tri([x*.65,y*.65,.131],[x*.85,y*.85,.127],[.128*Math.cos(a+.31),.128*Math.sin(a+.31),.13],0xb19466)
  }
  bundle.rod(walnut,[0,-.27,0],[0,.24,0],.068,.098)
  for(const y of [-.21,.17])bundle.rod(0x39231a,[0,y,0],[0,y+.055,0],.103)
  for(let i=-2;i<=2;i++){
    let end=[.06*i,.55+.064*Math.sin(i*4),i%2*.045]
    bundle.rod(0x926b47,[i*.024,.22,0],end,.009)
    bundle.tri(end,[end[0]+.035,end[1]-.096,end[2]],[end[0]-.02,end[1]-.14,end[2]],0x382b21)
  }
  for(const s of [-1,1]){
    line(bow,0x694126,.021,[0,0,0],[0,.28*s,.023],[0,.546*s,-.086],[0,.728*s,-.182],[0,.82*s,-.169])
    bow.rod(0xc1a87d,[0,.806*s,-.173],[0,0,-.198],.003)
    bow.rod(iron,[0,.12*s,0],[0,0,0],.029)
  }
  const types=[pole,shield,bundle,bow],names=['朱缨长兵','漆面圆盾','背囊','木弓']
  const assignments=types.map(()=>[])
  actors.forEach(p=>{
    const kind=p.id%7
    p.carries=kind===2||kind===5?3:0
    p.guarded=kind===0||kind===3||kind===6
    assignments[p.carries].push(p)
    if(p.guarded)assignments[1].push(p)
    if(p.carries===3||kind===1)assignments[2].push(p)
  })
  types.forEach((b,k)=>{
    const obj=b.build(names[k],assignments[k].map(()=>new T.Matrix4()))
    obj.frustumCulled=false;obj.userData.prop=true
    equipment.push(obj)
    assignments[k].forEach((p,i)=>{
      if(!p.gear)p.gear=[]
      p.gear.push({k,obj,i})
      if(k===1){
        const armAxis=p.nodes[8].position.clone()
        p.cuff=new T.Matrix4().makeRotationFromQuaternion(
          new T.Quaternion().setFromUnitVectors(V(0,-1,0),armAxis.clone().normalize())
        ).setPosition(armAxis.multiplyScalar(.64)).multiply(new T.Matrix4().makeRotationY(pi/2))
          .multiply(new T.Matrix4().makeTranslation(0,0,.077))
      }
    })
  })
}
function dress(p,body,fall){
  const {nodes,sign}=p
  for(const {k,obj,i} of p.gear){
    const held=k===0||k===3
    if(held){
      propMatrix.multiplyMatrices(body,nodes[5].matrixWorld).multiply(inPalm)
    }else if(k===1){
      propMatrix.multiplyMatrices(body,nodes[7].matrixWorld).multiply(p.cuff)
    }else{
      propPoint.set(.116,.248,-.227).applyMatrix4(nodes[1].matrixWorld).applyMatrix4(body)
      propEuler.set(-.12,heading,-.38,'YXZ')
      propMatrix.makeRotationFromEuler(propEuler).scale(marchScale).setPosition(propPoint)
    }
    const release=ease(fall,.16,.94)
    if(release>0){
      propMatrix.decompose(propPoint,wristPose,marchScale)
      const {x,z}=propPoint
      settlePose.setFromEuler(propEuler.set(k===1?-pi/2:pi/2,heading+sign*.52+(k===1?1.58:0),0,'YXZ'))
      propPoint.y=T.MathUtils.lerp(propPoint.y,ground(x,z)+(k===2?.38:.12),release)
      propMatrix.compose(propPoint,wristPose.slerp(settlePose,release),marchScale)
    }
    obj.setMatrixAt(i,propMatrix)
    if(i===obj.count-1)obj.instanceMatrix.needsUpdate=true
  }
}

// The carts, broken screens and scattered standards are non-interactive scenery.
const carts=[[-3.96,-6.12,2.25],[5.54,-7.17,3.35],[2.46,-14.3,2.46],[-10,-13,2.36],[12,-17,3.04],[-4.8,4,2.5],[6.4,5.9,3.28]]
const screens=[[-3.42,-2.4,.7],[4.47,-4.63,-.47],[-7,-9,.6],[8.2,-11,-.36],[-8,2,1.9],[5,8,-.61],[-1.6,-18,.5],[14.9,-21,1.3],[-15,-15,.2]]
// Group adjacent obstructions in procession coordinates, so the chosen side stays
// consistent when time is scrubbed backwards or two silhouettes overlap.
function detours(x,z){
  const zones=[]
  for(const [u,v] of [...carts,...screens]){
    const ahead=(u-x)*dx+(v-z)*dz,side=(u-x)*(-dz)+(v-z)*dx
    if(ahead< -5||ahead>20||Math.abs(side)>2.8)continue
    const zone={a:ahead-1.42,b:ahead+1.42,left:side-1.48,right:side+1.48}
    for(let i=zones.length-1;i>=0;i--){
      const q=zones[i]
      if(zone.a>q.b+1||zone.b<q.a-1||zone.left>q.right||zone.right<q.left)continue
      zone.a=Math.min(q.a,zone.a);zone.b=Math.max(q.b,zone.b)
      zone.left=Math.min(q.left,zone.left);zone.right=Math.max(q.right,zone.right)
      zones.splice(i,1)
    }
    zones.push(zone)
  }
  return zones.filter(q=>q.left<0&&q.right>0).map(q=>({
    ...q,offset:Math.abs(q.left)<q.right?q.left:q.right
  }))
}
function fieldProps(){
  const saved=seed;seed=775
  const b=new Batch()
  for(let [x,z,yaw] of carts){
    b.at(x,ground(x,z),z,0,yaw,0,()=>{
      for(let s of [-1,1]){
        b.box(walnut,s*.325,.536,0,.186,.336,1.71)
        b.box(0x755238,s*.325,.745,.28,.19,.23,.863)
        for(let w of [-.56,.47]){
          b.rod(iron,[s*.431,.421,w],[s*.59,.421,w],.43,.428,14)
          b.rod(0x765033,[s*.59,.421,w],[s*.61,.421,w],.37,.361,14)
          for(let j=0;j<4;j++){
            b.at(s*.626,.421,w,j*pi/4,0,0,()=>b.box(0x482d1b,0,0,0,.039,.076,.712))
          }
          b.rod(iron,[s*.606,.421,w],[s*.699,.421,w],.119,.084,8)
        }
      }
      b.at(0,1.027,.18,-.24,0,0,()=>{
        b.rod(0x332f2a,[0,0,-.95],[0,0,1.35],.337,.221,12)
        b.oval(iron,0,0,-.95,.336,.336,.21)
        for(const [z,r] of [[-.85,.36],[-.55,.35],[.39,.302],[1.23,.27]])b.rod(0x57493a,[0,0,z],[0,0,z+.121],r)
        b.rod(0x171517,[0,0,1.35],[0,0,1.36],.176)
      })
      b.box(0x703023,0,.84,-.797,.516,.199,.19)
    })
  }
  for(const [x,z,yaw] of screens){
    b.at(x,ground(x,z)-.08,z,0,yaw,0,()=>{
      for(let i=-2;i<=2;i++){
        const h=rand(1.04,1.57),u=i*.46+rand(-.052,.052)
        for(let s of [-1,1]){
          const worn=rand(0,1)<.2,height=worn?h*.68:h,lean=rand(-.18,.23)
          b.rod(i%2?0x473024:0x62442c,[u,-.12,s*.52],[u+lean,height,-s*.46],.087,.059,6)
          if(!worn)b.rod(0x9b7850,[u+lean,h,-s*.46],[u+lean+.015,h+.186,-s*.58],.059,.003,5)
        }
        b.rod(0x241d19,[u,.615,0],[u,.734,0],.135)
      }
      b.rod(0x37291e,[-1.39,.667,.066],[1.34,.633,.066],.107)
    })
  }
  for(let i=0;i<39;i++){
    let a=rand(-pi,pi),r=rand(2.7,21),x=r*Math.sin(a),z=r*Math.cos(a)
    b.at(x,ground(x,z),z,0,a,rand(-.36,.36),()=>{
      b.box(0x563925,0,.18,0,.58,.42,.51)
      for(let s of [-1,1])b.box(iron,s*.183,.188,0,.046,.439,.522)
      b.rod(walnut,[.22,.12,-.86],[-.29,.63,.57],.043)
    })
  }
  const obj=b.build('废阵与辎重');obj.userData.prop=true
  seed=saved
}
