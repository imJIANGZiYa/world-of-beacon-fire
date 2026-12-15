const headset=/PICO|Quest|Oculus|Vive Focus|Wolvic/i.test(navigator.userAgent)
const handheld=!headset&&(/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&(matchMedia('(pointer:coarse)').matches||navigator.platform==='MacIntel')))
const qualityChoice=new URLSearchParams(location.search).get('quality')
const safeQuality=qualityChoice==='safe'
const lowCost=safeQuality||qualityChoice==='lite'||(qualityChoice!=='full'&&(headset||handheld||
  navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4))
// Static geometry, moving light in the air. Both eyes share the same light-space data.
const illumination={
  flare:{value:new THREE.Vector4(0,0,0,0)},story:{value:new THREE.Vector4(1,1,0,0)},lit:{value:1},sunDir:{value:new THREE.Vector3(.58,.513,-1).normalize()},
  nearSun:{value:null},farSun:{value:null},nearVP:{value:new THREE.Matrix4()},farVP:{value:new THREE.Matrix4()},
  airVisibility:{value:null},groundContact:{value:null},studioLight:{value:0}
}

// Bake visibility on the jointed figure prototypes once. Orthographic rasterization
// from a Fibonacci sphere measures how much of each vertex's hemisphere is open.
function bakeFigureAO(geometry){
  const xyz=geometry.attributes.position.array,n=geometry.attributes.normal.array
  const N=160,scale=N/2.18, count=xyz.length/3
  const u=new Float32Array(count),v=new Float32Array(count),z=new Float32Array(count)
  const depth=new Float32Array(N*N),weights=new Float32Array(count),occluded=new Float32Array(count)
  const samples=16
  for(let s=0;s<samples;s++){
    const y=1-(s+.5)*2/samples,r=Math.sqrt(1-y*y),a=s*2.399963
    const axis=V(Math.cos(a)*r,y,Math.sin(a)*r)
    const right=V(axis.z,0,-axis.x).normalize(),up=V().crossVectors(axis,right)
    depth.fill(-2)
    for(let k=0,i=0;k<count;k++,i+=3){
      const x=xyz[i],yy=xyz[i+1]-.925,w=xyz[i+2]
      u[k]=N*.5+scale*(right.x*x+right.z*w)
      v[k]=N*.5+scale*(up.x*x+up.y*yy+up.z*w)
      z[k]=axis.x*x+axis.y*yy+axis.z*w
    }
    for(let k=0;k<count;k+=3){
      const ax=u[k],ay=v[k],bx=u[k+1],by=v[k+1],cx=u[k+2],cy=v[k+2]
      const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
      if(Math.abs(area)<.001)continue
      const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.max(ax,bx,cx)
      const y0=Math.ceil(Math.min(ay,by,cy)),y1=Math.max(ay,by,cy)
      for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
        const j=((col-ax)*(cy-ay)-(row-ay)*(cx-ax))/area
        const l=((row-ay)*(bx-ax)-(col-ax)*(by-ay))/area
        if(j<0||l<0||j+l>1)continue
        const p=row*N+col
        depth[p]=Math.max(depth[p],z[k]+j*(z[k+1]-z[k])+l*(z[k+2]-z[k]))
      }
    }
    for(let k=0,i=0;k<count;k++,i+=3){
      const w=axis.x*n[i]+axis.y*n[i+1]+axis.z*n[i+2]
      if(w<=0)continue
      const delta=depth[Math.round(v[k])*N+Math.round(u[k])]-z[k]
      weights[k]+=w
      if(delta>.011)occluded[k]+=w*Math.min(1,.19/delta)
    }
  }
  for(let i=0;i<count;i++)occluded[i]=Math.min(.92,occluded[i]/Math.max(weights[i],.01))
  geometry.setAttribute('cavity',new T.BufferAttribute(occluded,1))
}

// Cache broad, filtered shadow visibility in four slices along the light axis.
// Only airborne particles use these slices. The more detailed surface shadows stay intact.
function fogSlices(renderer,depth,target){
  const size=safeQuality?192:lowCost?256:512
  if(!target)target=new T.WebGLRenderTarget(size,size,{
    depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const mat=new T.ShaderMaterial({
    uniforms:{sourceDepth:{value:depth}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform highp sampler2DShadow sourceDepth;
      varying vec2 coord;
      void main(){
        vec4 layers=vec4(0.);
        for(int j=0;j<4;j++){
          float z=.5-(float(j)*16.-4.)/179.9;
          for(int k=0;k<4;k++){
            vec2 off=(vec2(float(k%2),float(k/2))-.5)/${size}.;
            layers[j]+=.25*texture(sourceDepth,vec3(coord+off,z));
          }
        }
        gl_FragColor=layers;
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  renderer.setRenderTarget(target)
  renderer.render(quad,new T.OrthographicCamera(-1,1,1,-1,0,1))
  renderer.setRenderTarget(null)
  quad.geometry.dispose();mat.dispose()
  return target
}

function bakeLight(renderer,studio=false){
  const L=illumination
  L.studioLight.value=+studio
  if(studio)L.sunDir.value.set(.85,.66,.42).normalize()
  const casters=new T.Scene()
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  const movingDepth=new T.ShaderMaterial({
    side:T.DoubleSide,colorWrite:false,uniforms:{poses:palette},
    vertexShader:`${boneGLSL}
    void main(){
      vec4 p=jointFrame()*vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
  })
  const cameras=[]
  const geometries=new Set()
  for(const obj of world.children){
    if(!obj.isMesh)continue
    if(obj.material===carved&&!geometries.has(obj.geometry)){
      bakeFigureAO(obj.geometry);geometries.add(obj.geometry)
    }
    // Animated leaves and cloth receive light, but their moving silhouettes aren't frozen into the map.
    if(obj.material!==carved&&obj.material!==masonry&&!obj.userData.prop&&obj.name!=='枯木')continue
    const proxy=obj.clone()
    if(obj.isInstancedMesh)proxy.instanceMatrix=obj.instanceMatrix
    proxy.material=obj.material===carved?movingDepth:depth;casters.add(proxy)
  }
  function bake(size,span,center,key,transform){
    const target=new T.WebGLRenderTarget(size,size,{depthBuffer:true,stencilBuffer:false})
    const map=new T.DepthTexture(size,size,T.UnsignedIntType)
    map.minFilter=map.magFilter=T.LinearFilter;map.compareFunction=T.LessEqualCompare
    target.depthTexture=map
    const sun=new T.OrthographicCamera(-span,span,span,-span,.1,180)
    sun.position.copy(center).addScaledVector(L.sunDir.value,90)
    sun.lookAt(center);sun.updateMatrixWorld()
    L[transform].value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
    cameras.push({sun,target,last:0})
    renderer.setRenderTarget(target);renderer.clear();renderer.render(casters,sun)
    renderer.setRenderTarget(null)
    L[key].value=map
    return target
  }
  const fine=bake(studio?1024:safeQuality?512:lowCost?768:1536,studio?1.15:6,V(0,1,0),'nearSun','nearVP')
  const wide=studio?fine:bake(safeQuality?640:lowCost?1024:2048,51,V(4,4,-8),'farSun','farVP')
  if(studio){L.farSun.value=L.nearSun.value;L.farVP.value.copy(L.nearVP.value)}

  const volume=studio?null:fogSlices(renderer,wide.depthTexture)
  L.airVisibility.value=volume?.texture??null
  // The haze uses a low-frequency visibility field. Refresh only the two surface maps.
  function update(t,force=false){
    if(!L.lit.value&&!force)return
    const xr=renderer.xr.enabled,previous=renderer.getRenderTarget()
    renderer.xr.enabled=false
    for(const [i,pass] of cameras.entries()){
      if(!force&&Math.abs(t-pass.last)+1e-6<(i===0?(lowCost?1/15:1/30):(lowCost?1/6:1/12)))continue
      pass.last=t
      renderer.setRenderTarget(pass.target)
      renderer.render(casters,pass.sun)
    }
    renderer.setRenderTarget(previous)
    renderer.xr.enabled=xr
  }
  function restore(t){
    update(t,true)
    if(volume)fogSlices(renderer,wide.depthTexture,volume)
  }
  return {fine,wide,volume,update,restore}
}
const lightingGLSL=`
uniform float lit,studioLight;
uniform vec4 story,flare;
uniform vec3 sunDir;
uniform highp sampler2DShadow nearSun,farSun;
uniform mat4 nearVP,farVP;
uniform sampler2D groundContact,airVisibility;

float shadowFilter(highp sampler2DShadow map,vec3 uv,float r){
  vec2 d=vec2(r,0.);
  vec2 t=r*vec2(.48,.84);
  return (texture(map,uv)*2.+texture(map,uv+d.xyy)+texture(map,uv-d.xyy)
    +texture(map,uv+vec3(t,0.))+texture(map,uv-vec3(t,0.))
    +texture(map,uv+vec3(-t.x,t.y,0.))+texture(map,uv+vec3(t.x,-t.y,0.)))*.125;
}
float sunlight(vec3 p,vec3 n,float softness){
  vec3 offset=n*sign(dot(n,sunDir));
  vec3 local=(nearVP*vec4(p+offset*mix(.008,.0018,studioLight),1.)).xyz*.5+.5;
  float edge=max(abs(local.x-.5),abs(local.y-.5));
  if(edge<.497){
    local.z-=mix(.000064,.000018,studioLight);
    float shade=shadowFilter(nearSun,local,mix(.00095,.00125,studioLight)*softness);
    if(edge<.46||studioLight>.5)return shade;
    vec3 coarse=(farVP*vec4(p+offset*.042,1.)).xyz*.5+.5;
    coarse.z-=.00046;
    return mix(shade,shadowFilter(farSun,coarse,.00068*softness),smoothstep(.46,.497,edge));
  }
  vec3 uv=(farVP*vec4(p+offset*.042,1.)).xyz*.5+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return 1.;
  uv.z-=.00046;
  return shadowFilter(farSun,uv,.00068*softness);
}
float blaze(vec3 p,vec3 source,float phase){
  vec3 d=(p-source)*vec3(.212,.24,.175);
  float pulse=.88+.115*sin(time*4.8+phase)+.075*sin(time*8.71-phase)+.058*sin(time*14.1+phase);
  return (.035+.79*story.y+.61*story.w)*pulse/(1.+dot(d,d));
}
float fires(vec3 p){
  vec3 delta=p-flare.xyz;
  float glow=flare.w/(.57+.179*dot(delta,delta));
  return glow+blaze(p,vec3(1.,11.,-48.),.7)+blaze(p,vec3(28.,12.,-44.),3.1)
    +blaze(p,vec3(35.,11.,-43.),2.)+blaze(p,vec3(-13.,12.,-52.),5.2)
    +blaze(p,vec3(8.,4.,39.),1.)+blaze(p,vec3(-37.,4.,11.),4.3);
}
// Single scattering with smooth extinction and a broad forward scattering lobe.
// Integrate only to the first visible surface, with the densest mist below the ramparts.
vec3 sunMist(vec3 color,vec3 ray,float distanceToSurface){
  if(distanceToSurface<1.1||studioLight>.5)return color;
  float reach=min(distanceToSurface,64.);
  float toward=max(0.,dot(ray,sunDir));
  float spread=pow(toward,4.);
  float halo=exp(-11.*(1.-toward));
  float core=exp(-51.*(1.-toward));
  float thickness=0.,lightSum=0.;
  vec3 start=(farVP*vec4(cameraPosition,1.)).xyz*.5+.5;
  vec3 delta=(farVP*vec4(ray,0.)).xyz*.5;
  const int steps=${lowCost?4:8};
  for(int i=0;i<steps;i++){
    float t=(float(i)+.5)*reach/float(steps);
    vec3 p=cameraPosition+t*ray;
    vec3 uv=start+t*delta;
    vec4 layers=textureLod(airVisibility,uv.xy,3.28);
    float depth=clamp((.5-uv.z)*179.9/16.+.25,0.,3.);
    float sun=layers.r+dot(layers.gba-layers.rgb,clamp(depth-vec3(0.,1.,2.),0.,1.));
    vec2 drift=p.xz*.016+vec2(.0027,-.001)*time+p.y*vec2(.007,-.009);
    vec2 veil=textureLod(ink,drift,3.1).rg;
    float low=1.-smoothstep(1.,9.,p.y+3.5*(veil.g-.5));
    float density=(.48+.76*low)*(.72+.62*veil.r)*smoothstep(1.,8.,t);
    thickness+=density;
    lightSum+=density*sun;
  }
  float visibility=lightSum/max(.001,thickness);
  float tau=thickness/float(steps)*reach*(.0056+.0031*spread+.0015*halo+.009*story.z);
  float fog=1.-exp(-tau);
  vec3 diffuse=mix(vec3(.511,.493,.478),vec3(.748,.686,.616),spread);
  vec3 scattered=vec3(.79,.739,.687)*(.055*spread+.106*halo+.038*core)*(.27+.73*visibility);
  vec3 attenuated=mix(color,diffuse+scattered,fog);
  return attenuated+vec3(.83,.763,.691)*(halo*.064+core*.028)*(1.-exp(-reach*.051))*(.27+.73*visibility);
}
`
function bindLighting(button,refresh=()=>{}){
  button.onclick=()=>{
    const state=illumination.lit
    state.value=1-state.value
    button.textContent=state.value?'增强光照':'原始光照'
    button.setAttribute('aria-pressed',String(!!state.value))
    button.blur();refresh()
  }
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyL'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)button.click()
  })
}
