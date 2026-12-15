// Cinematic flashes, boiling smoke and paper-cut embers, authored on the chapter timeline.
const crescendos=[
  [11.93,0],[12.75,1],[16.52,1],[17.12,2],[22.87,0],[23.54,3],[27.18,2],
  [27.74,1],[32.88,0],[33.62,4],[37.56,1],[38.33,3],[42.72,2],[43.28,0]
]
function flarePoint(index){
  const [x,z,r]=carts[index]
  return V(x+Math.sin(r)*1.43,ground(x,z)+1.37,z+Math.cos(r)*1.43)
}
function cinders(){
  const events=crescendos.map(([at,i],j)=>{
    const target=rampart.filter(s=>s.point.x>-6&&s.point.x<38)
    return [{at,p:flarePoint(i),size:1.1},{at:at+.69,p:target[(j*7+5)%target.length].point.clone().add(V(0,-1.5,1.5)),size:2.15}]
  }).flat()
  const geo=new T.PlaneGeometry(1,1)
  const mat=material(`
    attribute vec2 note;
    uniform float time;
    varying vec2 coord;
    varying vec3 pos;
    varying float age;
    void main(){
      age=time-note.x;coord=uv;
      vec3 anchor=instanceMatrix[3].xyz;
      if(age<0.||age>5.8){gl_Position=vec4(4.,4.,4.,1.);return;}
      float size=note.y*(.53+3.4*(1.-exp(-age*2.8))+1.57*age);
      anchor+=vec3(-.51*age,.65*age+.53*(1.-exp(-age*2.)),.16*age);
      vec3 side=normalize(cross(vec3(0.,1.,0.),cameraPosition-anchor));
      pos=anchor+size*(side*position.x+vec3(0.,position.y,0.));
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,`
    varying vec2 coord;
    varying float age;
    void main(){
      vec2 p=coord-.5;
      vec3 a=texture2D(ink,coord*.82+vec2(.14,-.059)*age).rgb;
      vec3 b=texture2D(ink,coord*2.3+.16*a.rg).rgb;
      float dist=length(p)+.22*(a.r-.48)+.097*(b.g-.5);
      float core=exp(-age*4.3)*(1.-smoothstep(-.06,.51,dist));
      vec3 shade=mix(vec3(.133,.12,.117),vec3(.677,.62,.535),smoothstep(.22,.81,a.g*.68+b.g*.32));
      shade+=vec3(1.,.42,.06)*core*1.85;
      shade=mix(shade,vec3(1.,.918,.618),smoothstep(.3,.72,core));
      float cover=(1.-smoothstep(.13,.46,dist))*(1.-smoothstep(.69,5.8,age))*(1.-smoothstep(.43,.5,length(p)));
      gl_FragColor=vec4(finish(shade),cover*(.76+.22*exp(-age*4.)));
    }`,{transparent:true,depthWrite:false})
  const puffs=new T.InstancedMesh(geo,mat,events.length),notes=[]
  events.forEach(({at,p,size},i)=>{puffs.setMatrixAt(i,new T.Matrix4().setPosition(p));notes.push(at,size)})
  geo.setAttribute('note',new T.InstancedBufferAttribute(new Float32Array(notes),2))
  puffs.frustumCulled=false;puffs.name='滚烟';world.add(puffs)
  const centers=[],motion=[],cues=[]
  for(const {at,p,size} of events)for(let i=0;i<(lowCost?17:45);i++){
    centers.push(...p.toArray());motion.push(rand(-2.8,2.8)*size,rand(1,5.6)*size,rand(-1.4,1.8));cues.push(at+rand(0,.17),rand(.32,1.63))
  }
  const g=new T.BufferGeometry()
  for(const [k,data,n] of [['position',centers,3],['drift',motion,3],['note',cues,2]])g.setAttribute(k,new T.Float32BufferAttribute(data,n))
  const sparks=new T.Points(g,material(`
    attribute vec3 drift;
    attribute vec2 note;
    uniform float time;
    varying vec3 pos;
    varying float fade;
    void main(){
      float a=clamp(time-note.x,0.,note.y);
      fade=smoothstep(0.,.023,a)*(1.-smoothstep(.25,1.,a/note.y));
      pos=position+drift*a+vec3(-.46,-3.5,.1)*a*a;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      gl_PointSize=clamp((36.+18.*sin(note.x*276.))/max(gl_Position.w,1.),1.6,7.);
    }`,`
    varying float fade;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float r=length(vec2(q.x+q.y*.42,q.y*.62));
      gl_FragColor=vec4(1.,.42,.096,fade*(1.-smoothstep(.05,.35,r)));
    }
  `,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  sparks.frustumCulled=false;sparks.name='星火';world.add(sparks)
  return t=>{
    let max=0
    puffs.visible=sparks.visible=t>11.9&&t<50
    for(const {at,p,size} of events){
      const pulse=t<at?0:Math.exp(-5.7*(t-at))
      if(pulse>max){max=pulse;illumination.flare.value.set(p.x,p.y,p.z,size*pulse)}
    }
    if(max<.001)illumination.flare.value.w=0
  }
}
