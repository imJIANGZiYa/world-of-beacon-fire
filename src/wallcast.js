// Stage cues address the same wall silhouettes, airborne ink strokes and sound.
const rampart=[],waves=[12.25,16.9,23.3,27.5,33.2,38,43.1]
function wallCast(){
  const bodies=new Batch(),gesture=new Batch(),heads=new Batch()
  const slate=0x29282b,coat=0x384047
  bodies.rod(slate,[0,.06,0],[0,.77,0],.378,.23)
  bodies.rod(coat,[0,.694,0],[0,1.45,0],.259,.38)
  bodies.rod(0x15161a,[0,.84,0],[0,.998,0],.311)
  bodies.rod(0x925742,[0,.825,0],[0,.88,0],.313)
  bodies.box(0xc39359,0,.939,.308,.134,.128,.027)
  bodies.rod(0x685745,[-.27,1.423,.262],[.14,.964,.28],.041)
  bodies.rod(0x987554,[0,1.43,0],[0,1.69,0],.103)
  heads.rod(0xd0b18a,[0,-.03,0],[0,.324,0],.154,.194,8)
  for(const s of [-1,1])heads.box(0x1c1918,s*.079,.162,.16,.103,.045,.043)
  heads.rod(slate,[0,.234,0],[0,.49,0],.308,.061,9)
  heads.rod(0x685141,[0,.221,0],[0,.284,0],.326,.285,9)
  heads.rod(0x783123,[0,.428,0],[.056,.694,-.077],.061,.023)
  for(let s of [-1,1]){
    bodies.rod(slate,[s*.265,1.43,0],[s*.413,1.18,.062],.187,.139)
    bodies.rod(0x85533e,[s*.38,1.235,.055],[s*.414,1.18,.062],.156,.149)
    bodies.rod(0x483022,[s*.207,1.211,-.22],[s*.364,2.075,-.24],.075,.04)
    gesture.rod(coat,[s*.332,-.056,0],[s*.463,.036,.237],.116,.082)
    gesture.rod(0x977352,[s*.463,.036,.237],[s*.223,.13,.506],.083,.059)
    line(gesture,0x231919,.036,[.226,.126,.5],[.35,.116+s*.47,.53],[.195,.116+s*.855,.417],[.11,.117+s*.98,.408])
    gesture.rod(0x483a30,[.11,.117+s*.98,.408],[-.185,.12,.432],.011)
  }
  const transforms=rampart.map(({point,yaw,size})=>new T.Matrix4().makeRotationY(yaw).scale(V(size,size,size)).setPosition(point))
  const wallShade=paint.clone();wallShade.uniforms=paint.uniforms;wallShade.defines={SILHOUETTE:1}
  const people=bodies.build('城头守军',transforms,wallShade)
  const sleeves=gesture.build('城上剪影',transforms,wallShade)
  const faces=heads.build('城头面具',transforms,wallShade)
  sleeves.frustumCulled=faces.frustumCulled=false
  const hinge=V(),target=V(),head=new T.Matrix4(),up=V(0,1,0)
  const base=new T.Matrix4(),arms=new T.Matrix4()
  return time=>{
    rampart.forEach((person,i)=>{
      const {point,yaw,size}=person
      let raise=0,release=0
      for(let w=0;w<waves.length;w++){
        const a=time-waveAt(w,i)
        raise+=pulse(a,-1.23,-.25,.23,1.22)
        release+=pulse(a,0,.126,.25,.72)
      }
      const dy=size*(.054*Math.sin(.86*time+i*2)-(.24+.18*Math.cos(31*i))*(1-raise))
      base.makeRotationY(yaw+.43*Math.sin(i*7.6)+.16*release).scale(marchScale.set(size*(1+.12*Math.sin(3.7*i)),size,size)).setPosition(point.x,point.y+dy,point.z)
      people.setMatrixAt(i,base)
      hinge.set(0,1.62,0).applyMatrix4(base)
      head.lookAt(gazeTarget(hinge,target),hinge,up).scale(marchScale.setScalar(size)).setPosition(hinge)
      faces.setMatrixAt(i,head)
      arms.makeRotationX(1.14-raise*1.45+release*.53+.16*Math.sin(i)).setPosition(0,1.265,0).premultiply(base)
      sleeves.setMatrixAt(i,arms)
    })
    people.instanceMatrix.needsUpdate=sleeves.instanceMatrix.needsUpdate=faces.instanceMatrix.needsUpdate=true
  }
}
function waveAt(w,i){
  return waves[w]+.46*Math.sin(i*1.22+w*19)+.16*Math.cos(i*1.873)
}
function skyMarks(){
  // Stylized cutouts fan across a painted sky. Event time is absolute for scrubbing.
  const start=[],paths=[],timing=[],coords=[],colors=[]
  const shape=[
    [[0,0],[.205,-.071],[.159,0]],[[0,0],[.159,0],[.205,.071]],
    [[.13,-.018],[1.37,-.018],[.13,.018]],[[1.37,-.018],[1.37,.018],[.13,.018]],
    [[.946,0],[1.18,.064],[1.36,0]],[[.946,0],[1.18,-.064],[1.36,0]],
    [[1.19,0],[1.39,.053],[1.465,0]],[[1.19,0],[1.39,-.053],[1.465,0]]
  ]
  waves.forEach((cue,w)=>rampart.forEach(({point,size},i)=>{
    if(Math.abs(point.x)>39)return
    for(let j=0;j<(lowCost?1:2);j++){
      const time=waveAt(w,i)+j*rand(.18,.48)
      const len=rand(1.48,2.17)
      const p=point.clone().add(V(.02,1.61*size,.66*size))
      const path=[rand(-29,26),rand(.6,7.7),rand(-6,11)]
      const curve=rand(1.3,7.9)
      shape.forEach((tri,k)=>tri.forEach(([a,b])=>{
        start.push(...p.toArray());paths.push(...path);timing.push(time,len,curve)
        coords.push(a,b);colors.push(...rgb(k<2?0x171517:k<4?0x31231d:i%4===0?0x763526:0x3f342a))
      }))
    }
  }))
  const g=new T.BufferGeometry()
  for(const [key,arr,n] of [['position',start,3],['pathEnd',paths,3],['cue',timing,3],['uv',coords,2],['shade',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(arr,n))
  const mat=material(`
    attribute vec3 pathEnd,cue,shade;
    uniform float time;
    varying vec3 pos,color;
    void main(){
      float u=(time-cue.x)/cue.y;
      if(u<0.||u>1.){gl_Position=vec4(3.,3.,3.,1.);return;}
      vec3 arc=vec3(0.,4.*cue.z,0.);
      vec3 c=mix(position,pathEnd,u)+arc*u*(1.-u);
      vec3 axis=normalize(pathEnd-position+arc*(1.-2.*u));
      // Maintain the long, thin brush mark even when the path is nearly end-on.
      vec3 eye=normalize(cameraPosition-c);
      vec3 across=cross(eye,axis);
      float tilt=length(across);
      vec3 width=across/max(.0001,tilt);
      vec3 sweep=cross(width,eye);
      float d=length(cameraPosition-c);
      float scale=smoothstep(0.,.053,u)*(1.-smoothstep(.85,1.,u))*smoothstep(1.6,4.,d)*smoothstep(.02,.13,tilt);
      float stroke=(.72+tilt)*(.94+.18*sin(cue.x*56.));
      pos=c+scale*(-sweep*stroke*uv.x+width*uv.y*clamp(d*.071,.9,2.1));
      color=mix(shade,vec3(.51,.468,.425),smoothstep(5.,60.,d)*.69);
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,`
    varying vec3 color;
    void main(){gl_FragColor=vec4(finish(color),1.);}
  `)
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.name='墨羽';world.add(mesh)
  return mesh
}
