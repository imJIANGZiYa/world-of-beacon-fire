function ground(x,z){
  const r=Math.hypot(x,z)
  return Math.min(1,r*.13)*(.37*Math.sin(x*.42+z*.214)+.27*Math.sin(z*.58-x*.13))+Math.max(0,r-16)*.109
}
function land(){
  const b=new Batch()
  for(let z=-57;z<57;z++)for(let x=-57;x<57;x++){
    const p=(i,j)=>[i,ground(i,j),j]
    b.quad(p(x,z),p(x,z+1),p(x+1,z+1),p(x+1,z),tint(0x68503b,rand(.83,1.08)))
  }
  b.build('山野',null,soilPaint)
  ranges()
}
// Bake soft contact shadows on the meadow once, in ground coordinates.
function meadow(feet){
  const N=512,data=new Uint8Array(N*N).fill(255)
  function contacts(feet){
  data.fill(255)
  for(const [x,z] of feet){
    const u=(x+32)*8,v=(z+32)*8
    for(let j=Math.max(0,Math.floor(v-5));j<Math.min(N,v+12);j++)
      for(let i=Math.max(0,Math.floor(u-18));i<Math.min(N,u+6);i++){
        const a=i-u,b=j-v,t=Math.max(0,Math.min(1,(-a+.48*b)/12))
        const d=(a+9.6*t)**2+(b-4.65*t)**2
        const shadow=Math.exp(-d/14)*(.57-.41*t)
        data[i+j*N]=Math.min(data[i+j*N],255*(1-shadow))
      }
  }
  }
  contacts(feet)
  let occlusion=new T.DataTexture(data,N,N,T.RedFormat)
  occlusion.minFilter=occlusion.magFilter=T.LinearFilter;occlusion.needsUpdate=true
  illumination.groundContact.value=occlusion
  meadow.update=()=>{contacts(actors.map(person=>person.contact));occlusion.needsUpdate=true}
  const mat=material(`
    attribute vec3 pigment;
    attribute float wind;
    uniform sampler2D ink,occlusion;
    uniform float time;
    varying vec3 pos,straw;
    varying float blade;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      #ifdef USE_INSTANCING
        p=modelMatrix*instanceMatrix*vec4(position,1.);
      #endif
      vec2 field=p.xz*.044;
      float cloud=texture2D(ink,field).g-.5;
      float shade=texture2D(occlusion,p.xz/64.+.5).r;
      float sway=sin(p.x*1.61+p.z*.93-time*1.94)+.32*sin(p.z*3.5+p.x*2.1-time*3.1);
      p.xz+=wind*wind*sway*vec2(.068,.038);
      float sun=.858+.41*cloud+.12*(texture2D(ink,field*4.).r-.5);
      straw=pigment*sun*mix(.37,1.09,smoothstep(-.18,1.28,wind))*mix(shade,1.,wind*.39);
      pos=p.xyz;blade=wind;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,`
    varying vec3 straw;
    varying float blade;
    void main(){
      vec3 col=straw+vec3(.054,.041,.032);
      float d=length(pos-cameraPosition);
      float haze=1.-exp(-.017*max(0.,d-3.));
      if(lit>.5){
        vec3 ray=normalize(pos-cameraPosition);
        float facing=max(0.,dot(ray,sunDir));
        float through=pow(facing,5.);
        float sun=sunlight(pos,vec3(0.,1.,0.),2.3);
        float tip=smoothstep(.05,1.,blade);
        col*=vec3(.56,.59,.69)+sun*vec3(.355,.342,.326)*(.65+.46*tip);
        col+=vec3(.87,.74,.56)*sun*tip*tip*(.025+.066*through);
        col+=vec3(.59,.18,.024)*fires(pos)*(.41+.59*tip);
        col=mix(col,mix(vec3(.603,.512,.446),vec3(.707,.658,.595),through),haze);
        col=mix(col,vec3(dot(col,vec3(.29,.58,.13))),.15);
        if(d>3.)col=sunMist(col,ray,d);
      }else col=mix(col,vec3(.78,.655,.505),haze);
      gl_FragColor=vec4(col+grain()*.66,1.);
    }`)
  mat.uniforms.occlusion={value:occlusion}
  return mat
}
function reeds(count,feet){
  const grass=meadow(feet)
  for(let i=0;i<8;i++){
    let b=new Batch(),matrices=[],color=[0xb28250,0x9c7042,0xc3925c,0x946337][i%4]
    for(let j=0;j<14;j++){
      let x=rand(-.21,.21),z=rand(-.2,.2),h=rand(.34,.84),dx=rand(-.23,.46),dz=rand(-.24,.24),w=rand(.006,.019)
      const col=tint(color,rand(.85,1.12)),n=[0,1,0]
      const p=(u,k=0)=>[x+dx*u**1.7+k*w*(1-.64*u),u*h-.15*u**4,z+dz*u*u]
      if(i%2){
        b.quad(p(0,-1),p(0,1),p(.64,1),p(.64,-1),col,[0,0,.64,.64],n)
        b.tri(p(.64,-1),p(.64,1),p(1),col,[.64,.64,1],n)
      }else{
        b.quad(p(0,-1),p(0,1),p(.44,1),p(.44,-1),col,[0,0,.44,.44],n)
        b.quad(p(.44,-1),p(.44,1),p(.78,1),p(.78,-1),col,[.44,.44,.78,.78],n)
        b.tri(p(.78,-1),p(.78,1),p(1),col,[.78,.78,1],n)
      }
      if(j===0){
        let q=p(1)
        for(let k=0;k<6;k++){
          let f=k/6,xx=q[0]+f*.136,yy=q[1]+f*.105-.049*f*f
          b.tri([xx-.012,yy,q[2]],[xx+.024,yy-.008,q[2]],[xx+.049,yy+.035-.026*f,q[2]],0xc99a64,[1,1,1],n)
        }
      }
    }
    for(let j=i;j<count;j+=8){
      let a=rand(0,tau),r=i%2?7+rand()*19.4:.4+rand()*9.3,x=Math.cos(a)*r,z=Math.sin(a)*r
      let s=rand(.59,1.14)*Math.min(1,r*1.25)
      const lane=(x+.39*z+.46*Math.sin(z*.94))/1.24
      if(z<0)s*=1-.44*Math.exp(-lane*lane)
      matrices.push(new T.Matrix4().makeRotationY(rand(-.91,.91)+.49*Math.sin(x*.76+z*.48)).scale(V(s,s,s)).setPosition(x,ground(x,z)-.041,z))
    }
    b.build('芦苇 '+i,matrices,grass)
  }
}
function trees(){
  const b=new Batch()
  function limb(start,dir,len,r,depth){
    const end=V(...start).addScaledVector(dir,len).toArray()
    b.rod(0x30271f,start,end,r,r*.64,5)
    if(depth===0)return
    for(let sign of [-1,1]){
      let v=dir.clone().add(V(sign*rand(.18,.89),rand(-.44,.38),rand(-.52,.52))).normalize()
      limb(end,v,len*rand(.58,.88),r*.62,depth-1)
    }
  }
  for(const [x,z] of [[-15,-17],[23,-14],[14,18],[-19,7],[-8,25]]){
    limb([x,ground(x,z)-.12,z],V(rand(-.25,.25),1,0),rand(1.62,2.3),.27,5)
  }
  b.build('枯木')
}
function flags(){
  let b=new Batch()
    const sites=[[-.71,-4.36,3.86],[6.92,-7.4,4.87],[-4,.5,3.9],[2.3,5.5,4.2]]
  for(let i=0;i<44;i++){
    let a=rand(0,tau),r=rand(9,37)
    if(Math.abs(a-2.72)<.19)a-=.49
    sites.push([r*Math.sin(a),r*Math.cos(a),rand(3,5)])
  }
  sites.forEach(([x,z,h],i)=>{
    b.at(x,ground(x,z),z,0,rand(-.4,.4),rand(-.125,.09),()=>{
      b.rod(0x33271f,[0,0,0],[0,h+.15,0],.033,.019)
      b.oval(0xaa783c,0,h+.14,0,.049,.072,.049)
        const color=i%5===4?0x53473c:i%3===1?0x873424:0x95341f,l=h*(.465+.061*Math.sin(3.6*i))
        const wave=i*2.41+.22
        function p(u,v){
          const crease=Math.sin(u*7+wave+v*1.57)-Math.sin(wave+v*1.57)
          const tatter=Math.max(0,u-.64)*.084*Math.sin(v*33+wave+u*6)
          return [-l*u,h-.022-v*l*.455-(.155+.102*Math.sin(wave))*u+.088*crease+tatter,
                  .158*Math.sin(u*10-v+wave)*Math.min(1,u*5)+.052*u*Math.sin(u*22+v*3+wave)]
        }
        let previous=.94
      for(let j=0;j<12;j++){
          const end=rand(.72,1.12),split=(i*7+j*3)%11<3
        for(let k=0;k<15;k++){
            const col=tint(k===1||j===1||j===10?0xb18755:color,rand(.77,1.14))
            const length=(n,tip)=>n<10?n*.058:.58+(tip-.58)*(n-10)/5
            const a=length(k,previous),d=length(k+1,previous),q=length(k+1,end),r=length(k,end)
            const v=j/12,w=(j+1)/12,tear=split?Math.max(0,k-8)*.01:0
            if(k>6&&Math.cos(i*49+j*83+k*37)>.984)continue
            b.quad(p(a,v+tear),p(d,v+tear),p(q,w),p(r,w),col,[a,d,q,r])
        }
          previous=end
      }
    })
  })
  b.build('残旗')
}

