// The ink and the grains share the same release time at every point of a stroke.
// All motion comes from film time, including when the viewer scrubs backwards.
const lastVerse=['逝者如斯，江山几度易主，','你我皆是风中沙，去留不由身。']
const erosionGLSL=`
  float releaseAt(vec2 q){
    float swirl=sin(q.x*31.+q.y*4.)*.087+sin(q.y*43.-q.x*15.)*.048;
    float edge=texture2D(ink,q*vec2(4.6,1.3)).r-.5;
    float row=1.-smoothstep(.46,.54,q.y);
    return 54.02+2.48*q.x+1.33*row+.22*(1.-q.y)+swirl+.58*edge;
  }
`

function installEpilogue(){
  // A constrained 2D canvas must not prevent the 3D scene from starting.
  try{return buildEpilogue()}catch(error){
    console.warn('Using text for the closing verse',error)
    const verse=document.createElement('div')
    verse.textContent=lastVerse.join('\n')
    verse.style.cssText='position:fixed;top:15%;left:0;width:100%;white-space:pre;text-align:center;color:#f2d7a5;text-shadow:0 1px 5px #24140a;font:clamp(15px,4.6vw,42px)/1.6 KaiTi,serif;pointer-events:none'
    document.body.appendChild(verse)
    return t=>{
      verse.hidden=t<47||t>58
      if(!verse.hidden)verse.style.opacity=Math.min(1,(t-47)/2,(58-t)/4)
    }
  }
}
function buildEpilogue(){
  const scale=lowCost?.5:1,w=2048*scale,h=496*scale,ratio=h/w
  const sheet=document.createElement('canvas')
  sheet.width=w;sheet.height=h
  const pen=sheet.getContext('2d',{willReadFrequently:true})
  pen.scale(scale,scale)
  pen.font='126px STXingkai,"华文行楷",KaiTi,STKaiti,"Kaiti SC","Noto Serif CJK SC",serif'
  pen.textAlign='center';pen.textBaseline='middle'
  pen.fillStyle='#fff'
  const advance=c=>'，。'.includes(c)?71:137
  lastVerse.forEach((row,j)=>{
    const width=Array.from(row).reduce((sum,c)=>sum+advance(c),0)
    let x=(w/scale-width)/2+12
    for(const c of row){
      const step=advance(c)
      pen.fillText(c,x+step/2,h/scale*.5+(j-.5)*175)
      x+=step
    }
  })
  pen.setTransform(1,0,0,1,0,0)
  const pixels=pen.getImageData(0,0,w,h).data
  // Red carries the sharp silhouette, green a soft contact shadow.
  const blur=document.createElement('canvas')
  blur.width=w;blur.height=h
  const mask=blur.getContext('2d')
  mask.drawImage(sheet,0,0)
  mask.globalCompositeOperation='source-in'
  mask.fillStyle='#0f0';mask.fillRect(0,0,w,h)
  pen.globalCompositeOperation='source-in'
  pen.fillStyle='red';pen.fillRect(0,0,w,h)
  // Opaque backing keeps the browser from unpremultiplying the soft mask.
  pen.globalCompositeOperation='destination-over'
  pen.fillStyle='#000';pen.fillRect(0,0,w,h)
  pen.globalCompositeOperation='lighter'
  pen.filter='blur('+10*scale+'px)'
  pen.drawImage(blur,0,5*scale)
  blur.width=blur.height=0
  pen.filter='none'
  const texture=new T.CanvasTexture(sheet)
  const uniforms={ink,time:clock,lettering:{value:texture},pixelScale:{value:1}}
  const air=new T.Group()
  air.name='尾声 · 风中沙'
  air.visible=false
  world.add(air)
  const wash=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 q;
      void main(){
        q=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform sampler2D ink,lettering;
      uniform float time;
      ${erosionGLSL}
      void main(){
        vec4 mark=texture2D(lettering,q);
        float strokes=mark.r;
        float shade=mark.g;
        float grain=texture2D(ink,q*vec2(7.,1.8)).a;
        float a=time-releaseAt(q);
        float fade=1.-smoothstep(-.16,.13,a+.16*(grain-.5));
        float show=smoothstep(47.05,48.56,time-.52*q.x-.82*(1.-q.y));
        float softness=16.*q.x*q.y*(1.-q.x)*(1.-q.y);
        float shadow=clamp(shade*.98+softness*.29,0.,.67);
        vec3 sand=mix(vec3(.92,.748,.509),vec3(1.,.948,.811),grain);
        sand+=.08*smoothstep(-.32,0.,a);
        float alpha=strokes+(1.-strokes)*shadow;
        vec3 col=mix(vec3(.105,.077,.061),sand,strokes/max(.001,alpha));
        gl_FragColor=vec4(col,alpha*show*fade);
      }`
  })
  const poem=new T.Mesh(new T.PlaneGeometry(1,ratio),wash)
  poem.name=lastVerse.join('')
  poem.renderOrder=8;air.add(poem)

  const points=[],variation=[]
  let s=721
  const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
  const stride=2
  for(let y=0;y<h;y+=stride)for(let x=0;x<w;x+=stride){
    const i=4*(y*w+x)
    if(pixels[i+3]<65)continue
    const u=(x+random()*stride)/w,v=1-(y+random()*stride)/h
    points.push(u-.5,(v-.5)*ratio,.0003)
    variation.push(random(),random(),random())
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('salt',new T.Float32BufferAttribute(variation,3))
  const dust=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform sampler2D ink;
      uniform float time,pixelScale;
      attribute vec3 salt;
      varying vec4 tint;
      ${erosionGLSL}
      void main(){
        vec2 q=vec2(position.x,position.y/${ratio})+.5;
        float a=time-releaseAt(q)+.19*(salt.x-.5);
        float life=.86+1.26*salt.y;
        if(a<-.15||a>life){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        float t=max(0.,a);
        vec3 p=position;
        float gust=sin(q.x*15.+t*4.+q.y*7.);
        p.x-=t*(.035+.135*salt.x+.078*t)+.014*t*gust;
        p.y+=t*(.125*(salt.y-.35)+.028*gust-.036*t)+.008*t*sin(15.*t+salt.z*18.);
        p.z+=t*(salt.z-.5)*.27;
        float opacity=smoothstep(-.15,.035,a)*(1.-smoothstep(.23,1.,t/life));
        tint=vec4(mix(vec3(.57,.344,.127),vec3(1.,.88,.594),salt.z),opacity*.91);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp((1.15+2.2*salt.z*salt.z)*pixelScale,1.,6.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.14,.5,d)));
      }`
  })
  const sand=new T.Points(g,dust)
  sand.frustumCulled=false;sand.name='字迹散沙';sand.renderOrder=9;air.add(sand)

  // Place the verse in the direction being watched when the chapter reaches it.
  // Anchor it in world space so turning or leaning never drags it along.
  const anchor=new T.Quaternion()
  return t=>{
    if(t<47||t>=59.98){air.visible=false;return}
    const xr=renderer.xr.isPresenting
    if(!air.visible){
      anchor.setFromRotationMatrix(viewMatrix)
      air.quaternion.copy(anchor)
      air.position.copy(viewer).addScaledVector(viewRay,3.26)
      air.visible=true
    }
    const height=xr?3.9:2*3.26*Math.tan(camera.fov*pi/360)
    const width=height*(xr?1.07:Math.min(1.06,.99*camera.aspect))
    air.scale.setScalar(width)
    const lift=(height/width)*(xr?.105:.318)+.003*Math.sin((t-47)*.94)
    poem.position.y=sand.position.y=lift
    uniforms.pixelScale.value=(xr?1.32:Math.min(1.6,renderer.domElement.height/720))*(lowCost?1.43:1)
    poem.visible=t<58.38;sand.visible=t>53.64
  }
}
