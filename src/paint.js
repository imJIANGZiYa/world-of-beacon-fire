// All palette values and shader output are in display sRGB.
const T=THREE, V=(...p)=>new T.Vector3(...p), pi=Math.PI, tau=2*pi
let seed=812
function rand(a=0,b=1){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return a+(b-a)*seed/4294967296
}
const pick=a=>a[Math.floor(rand(0,a.length))]
const rgb=c=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255]
const tint=(c,f)=>rgb(c).map(x=>x*f)
const world=new T.Scene(), clock={value:0}
function paper(){
  // A tile of coarse pigment, streaks and fine paper fibres.
  const n=512, data=new Uint8Array(n*n*4)
  for(let c=0;c<3;c++){
    let sum=new Float32Array(n*n)
    for(let size=4;size<=n;size*=2){
      let values=Float32Array.from({length:size*size},()=>rand(-1,1))
      let sample=(i,j)=>values[(i%size)+(j%size)*size]
      for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
        let u=i*size/n,v=j*size/n,x=u|0,y=v|0
        u-=x;v-=y
        sum[k]+=((1-v)*((1-u)*sample(x,y)+u*sample(x+1,y))+v*((1-u)*sample(x,y+1)+u*sample(x+1,y+1)))*Math.pow(4/size,.38)
      }
    }
    for(let k=0;k<n*n;k++)data[k*4+c]=T.MathUtils.clamp(128+sum[k]*66,0,255)
  }
  for(let i=3;i<data.length;i+=4)data[i]=rand(0,256)
  let t=new T.DataTexture(data,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}
const ink={value:paper()}
// A tile of hand-shaped dry strokes. R = broad wash, G = dragged bristles, B = chips.
function dryBrush(){
  const saved=seed,n=512,data=new Uint8Array(n*n*4)
  seed=3463
  for(let i=0;i<data.length;i+=4){data[i]=123;data[i+1]=115;data[i+3]=255}
  for(let band=0;band<3;band++){
    for(let i=0;i<[530,1580,2400][band];i++){
      let x=rand(0,n),y=rand(0,n),len=rand(.4,1.6)*[79,51,14][band]
      let wide=rand(.4,1.7)*[21,5,4][band],slope=rand(-.3,.32),curl=rand(-.25,.25)
      const value=band===2?rand(110,255):rand(3,249)
      for(let j=0;j<wide;j++){
        let u=j/wide-.5,opacity=rand(.4,.97)
        if(rand()<.13)continue
        const end=rand(.69,1.06)-u*u*.55
        for(let k=Math.floor(len*rand(0,.26));k<len*end;k++){
          let t=k/len
          const yy=y+j+slope*k+curl*k*(1-t)+Math.sin(t*6)*wide*.08
          const index=(((Math.floor(yy)&511)*n+((Math.floor(x)+k)&511))*4)+band
          let f=opacity*Math.min(1,(end-t)*6)
          if((k*23+j*13+i*31)%17<2)f*=.26
          data[index]+=f*(value-data[index])
        }
      }
    }
  }
  seed=saved
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  return map
}
const brush={value:dryBrush()},expressive={value:1}
const common=`
uniform sampler2D ink,brush;
uniform float expressive;
uniform float time;
varying vec3 pos;
${lightingGLSL}
float grain(){
  vec2 p=gl_FragCoord.xy;
  return (texture2D(ink,p/512.).a-.5)*.081+(texture2D(ink,p/87.).g-.5)*.075;
}
vec3 finish(vec3 col){
  return col+grain()*(.48+col)*mix(1.,.68,expressive);
}
`
function material(vertexShader,fragmentShader,opts={}){
  return new T.ShaderMaterial({uniforms:{...illumination,ink,brush,expressive,time:clock},vertexShader,fragmentShader:common+fragmentShader,side:T.DoubleSide,...opts})
}
const paint=material(`
attribute vec3 pigment;
attribute float wind;
#ifdef CARVED
${boneGLSL}
attribute float wear,cavity;
attribute vec2 pupil;
varying vec2 glance;
varying float occluded;
varying float bevel;
varying vec2 aperture;
#endif
varying vec3 pos, base, norm, local, objectNormal;
uniform float time;
void main(){
 mat4 frame=modelMatrix;
 #ifdef USE_INSTANCING
 frame=frame*instanceMatrix;
 #endif
 #ifdef CARVED
 frame=frame*jointFrame();
 aperture=uv;
 glance=pupil;
 #endif
 vec4 p=frame*vec4(position,1.);
 vec3 n=mat3(frame)*normal;
 if(wind>0.){
   float w=sin(p.x*2.5+p.z*.85-time*2.8)+.42*sin(p.z*4.+p.x*5.-time*4.1);
   p.x+=w*wind*.066;
   p.z+=w*wind*.11;
 }
 objectNormal=normal;local=position;pos=p.xyz;norm=n;base=pigment;
 gl_Position=projectionMatrix*viewMatrix*p;
}`,`
varying vec3 base,norm,local,objectNormal;
#ifdef CARVED
varying float occluded;
varying float bevel;
varying vec2 aperture;
varying vec2 glance;
#endif
vec3 reliefPaint(vec3 p,vec3 axis){
  vec3 w=pow(abs(normalize(axis)),vec3(5.));
  w/=max(dot(w,vec3(1.)),.001);
  return texture2D(brush,p.yz).rgb*w.x+texture2D(brush,p.xz).rgb*w.y+texture2D(brush,p.yx).rgb*w.z;
}
void main(){
 vec3 n=normalize(norm);
 vec2 uv=vec2(pos.x*.87+pos.z*.53,pos.y*1.35+pos.z*.37-pos.x*.16);
 #ifdef CARVED
 uv=vec2(local.x*.94+local.z*.71,local.y+.17*local.z);
 #endif
 vec3 pat=texture2D(ink,uv*.68).rgb;
 float fibre=texture2D(ink,uv*vec2(3.5,.84)+.05*pat.rg).g-.5;
 float light=dot(n,vec3(.79,.52,-.32));
 float d=length(pos-cameraPosition);
 float wash=pat.g*.42+pat.r*.58-.5;
 float chalk=smoothstep(.68,.77,pat.b+fibre*.31);
 float l=.69+.16*smoothstep(-.29,-.24,light+wash)+.22*smoothstep(.39,.42,light+wash)+.09*light;
 float rim=pow(1.-abs(dot(n,normalize(cameraPosition-pos))),4.);
 vec3 c=base*(l+wash*.69+fibre*.46)+chalk*vec3(.20,.174,.136)*(.23+base);
 #ifdef CARVED
 vec3 streaks=texture2D(ink,uv*vec2(11.,1.7)+pat.xy*.072).rgb;
 float streak=streaks.g;
 float lacquer=smoothstep(.105,.19,base.r-base.g)*(1.-smoothstep(.27,.42,base.g));
 float flake=smoothstep(.61,.69,.47*pat.b+.34*streak+.19*(.5+fibre));
 float cut=smoothstep(.646,.73,.44*streaks.b+.27*streaks.r+.29*pat.r);
 float wood=smoothstep(.12,.42,base.g);
 float streakLight=.95+.16*streak+.11*sin(uv.x*540.+streak*13.)*smoothstep(0.,.6,wood)*.25;
 c=base*(.78+.14*smoothstep(-.26,-.13,light+wash*.62)+.16*smoothstep(.27,.39,light+wash*.54)+wash*.34+fibre*.24);
 c*=streakLight-.32*lacquer*smoothstep(.55,.79,pat.g);
 c=mix(c,vec3(.685,.514,.317)*l,flake*lacquer*.8);
 c=mix(c,vec3(.206,.135,.086),cut*lacquer*.53);
 c+=chalk*.046*wood+.067*(streak-.5);
 c*=1.-.46*smoothstep(.67,.995,rim+fibre*.34);
 c+=wood*vec3(.042,.031,.02);
 if(expressive>.0){
   vec3 paperPaint=reliefPaint(local*vec3(2.1,1.4,2.1)+.049*pat,objectNormal);
   float edge=smoothstep(.68,.99,bevel+paperPaint.g*.12);
   float age=clamp(.62*lacquer+.17*wood+.12,0.,1.);
   float scratch=paperPaint.b+.33*(paperPaint.r-.48)+.33*cut+edge*.35;
   float chip=smoothstep(.37,.57,scratch);
   float rub=smoothstep(.43,.52,paperPaint.r*.73+pat.g*.27);
   float tone=dot(n,vec3(.76,.56,-.34))+.41*(paperPaint.r-.48);
   float band=.72+.21*smoothstep(-.17,-.12,tone)+.17*smoothstep(.47,.51,tone);
   vec3 old=c;
   c=mix(c,c*band,age);
   c*=1.+age*(.68*(paperPaint.r-.49)+.43*(paperPaint.g-.46));
   c*=1.-.24*(1.-rub)*lacquer;
   c=mix(c,vec3(.69,.535,.38)*band,chip*(lacquer*.67+.115*wood));
   c+=vec3(.19,.125,.068)*step(.63,paperPaint.g)*age*(.47+rub);
   c*=1.-.19*edge-.23*smoothstep(.53,.87,rim+paperPaint.r*.34);
   c=mix(old,c,expressive);
 }
 #endif
 c*=1.-rim*.34;
 c+=vec3(.2,.132,.066)*rim*max(light,0.);
 float haze=1.-exp(-.0095*max(0.,d-3.));
 vec3 fog=mix(vec3(.84,.71,.575),vec3(.58,.517,.46),smoothstep(0.,15.,pos.y));
 #ifdef SOIL
 if(expressive>.0){
   vec3 soil=texture2D(ink,pos.xz*.047).rgb;
   vec3 earth=texture2D(brush,pos.xz*vec2(.075,.203)+.117*soil.gb).rgb;
   float level=smoothstep(.32,.41,soil.r*.54+earth.r*.46);
   c=vec3(.291,.222,.156)*(.78+soil.g*.32+level*.32+earth.g*.29);
   c+=vec3(.16,.11,.06)*smoothstep(.51,.65,earth.b+soil.b*.43);
   haze+=.08;
 }
 #endif
 #ifdef MASONRY
 if(expressive>.0){
   vec2 wall=vec2(dot(pos.xz,vec2(.958,.286)),pos.y);
   vec3 damp=texture2D(ink,wall*vec2(.041,.021)).rgb;
   vec3 dry=texture2D(brush,wall*vec2(.087,.164)+.076*damp.rg).rgb;
   float runoff=texture2D(brush,wall.yx*vec2(.07,.19)+.021*damp.gb).g;
   float mark=dry.r*.59+dry.g*.24+runoff*.17;
   float mortar=smoothstep(.1,.3,base.g)*(1.-smoothstep(.29,.5,base.g));
   float dirt=smoothstep(.36,.67,damp.g*.7+runoff*.3);
   float blot=smoothstep(.37,.46,mark);
   float exposed=smoothstep(.58,.71,dry.b*.52+dry.r*.48+.18*damp.b);
   c=mix(c,base*(.51+.29*blot+.25*dirt+.32*light+.46*(mark-.43)),.77*mortar);
   c+=vec3(.26,.18,.113)*exposed*mortar;
   c*=1.-.38*smoothstep(.55,.76,damp.r+.2*(runoff-.47))*mortar;
   c+=vec3(.125,.076,.031)*smoothstep(.69,.84,dry.g)*mortar;
   haze*=.75+.25*damp.r;
   haze+=.42*(1.-smoothstep(1.7,8.4,pos.y+2.6*(damp.g-.5)));
 }
 #endif
 if(lit>.5){
   vec3 ray=normalize(pos-cameraPosition);
   float facing=dot(n,sunDir);
   float diffuse=max(0.,facing);
   float glancing=pow(max(0.,1.-abs(dot(n,ray))),2.55);
   float forward=pow(max(0.,dot(ray,sunDir)),6.);
   float direct=sunlight(pos,n,1.);
   float ao=1.;
   float bounce=.06;
   float gloss=.024;
   #ifdef CARVED
     ao=1.-.49*occluded;
     bounce=.103*(1.-smoothstep(1.1,2.25,local.y))+.027;
     gloss=.04+.095*lacquer+.21*smoothstep(.31,.53,base.g)*smoothstep(.13,.2,base.r-base.g);
   #endif
   #ifdef SOIL
     ao=texture2D(groundContact,pos.xz/64.+.5).r;
     bounce=.012;gloss=0.;
   #endif
   #ifdef MASONRY
     ao=.84+.16*smoothstep(.2,.55,base.g+wash*.22);
     bounce=.018;
   #endif
   vec3 ambient=vec3(.635,.662,.746)*(.95+.095*n.y);
   vec3 key=vec3(.66,.478,.237)*direct*(.17+.96*diffuse);
   vec3 indirect=vec3(1.,.572,.228)*bounce*(.34+.85*max(0.,-n.y));
   vec3 halfWay=normalize(sunDir-ray);
   float highlight=pow(max(0.,dot(n,halfWay)),29.)*(.79+.45*fibre);
   float edgeLight=glancing*(.046+diffuse*.32+.14*forward);
   c=c*(ambient*ao+key)+indirect*ao*(.42+base);
   c+=vec3(1.,.679,.314)*direct*(edgeLight+gloss*highlight)*ao;
   #if !defined(CARVED) && !defined(MASONRY) && !defined(SOIL)
     c+=vec3(.235,.088,.019)*forward*direct*max(0.,-facing);
   #endif
   if(studioLight<.5){
     // Overcast sky fill and quiet pewter highlights. Preserve ochre in the ground.
     c=mix(c,base*(ambient*.79+vec3(.25,.242,.242)*direct*(.44+.72*diffuse))*ao,.30);
     c*=vec3(.953,.968,1.04);
     c=mix(c,vec3(dot(c,vec3(.30,.57,.13))),.092);
     #ifdef SILHOUETTE
       haze*=.66;
       c=mix(c,base*.75,.58);
     #endif
     float warm=fires(pos);
     c+=vec3(.647,.243,.047)*warm*(base+.24);
     fog=mix(vec3(.515,.491,.488),vec3(.719,.65,.584),.24+.76*forward);
     fog+=vec3(.175,.058,.012)*warm;
     c=sunMist(mix(c,fog,haze*.83),ray,d);
     #ifdef SILHOUETTE
       c*=.756;
     #endif
   }
 }else c=mix(c,fog,haze);
 #ifdef CARVED
 if(abs(aperture.x)>1.){
   vec2 v=aperture-vec2(sign(aperture.x)*55.,20.)-glance;
   float r=length(v);
   float edge=1.-smoothstep(3.,12.,abs(aperture.y-19.));
   vec3 enamel=vec3(.34,.263,.19)*(.62+.38*edge);
   vec3 iris=mix(vec3(.028,.021,.018),vec3(.129,.079,.052),smoothstep(6.,11.,r));
   c=mix(iris,enamel,smoothstep(12.,13.6,r));
   c+=vec3(.51,.41,.29)*(1.-smoothstep(.65,1.85,length(v-vec2(-3.,3.))));
 }
 #endif
 gl_FragColor=vec4(finish(c),1.);
}`)
const carved=paint.clone()
carved.uniforms={...paint.uniforms,poses:palette}
carved.defaultAttributeValues.pupil=[0,0]
carved.defines={CARVED:1}
const masonry=paint.clone()
masonry.uniforms=paint.uniforms
masonry.defines={MASONRY:1}
const soilPaint=paint.clone()
soilPaint.uniforms=paint.uniforms
soilPaint.defines={SOIL:1}
const cubeGeo=new T.BoxGeometry(),roundGeo=new T.SphereGeometry(1,12,9)
class Batch {
  constructor(){this.p=[];this.n=[];this.c=[];this.w=[];this.wear=[];this.m=new T.Matrix4()}
  at(x,y,z,rx,ry,rz,fn){
    const prev=this.m
    this.m=prev.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z))
    fn();this.m=prev
  }
  shape(g,c,x,y,z,sx=1,sy=1,sz=1,q){
    let m=new T.Matrix4().compose(V(x,y,z),q||new T.Quaternion(),V(sx,sy,sz)).premultiply(this.m)
    const nm=new T.Matrix3().getNormalMatrix(m),v=V(),color=typeof c==='number'?rgb(c):c
    for(let i=0;i<(g.index||g.attributes.position).count;i++){
      const k=g.index?g.index.getX(i):i
      this.p.push(...v.fromBufferAttribute(g.attributes.position,k).applyMatrix4(m).toArray())
      this.n.push(...v.fromBufferAttribute(g.attributes.normal,k).applyNormalMatrix(nm).toArray())
      this.c.push(...color);this.w.push(0)
    }
  }
  box(c,...a){this.shape(cubeGeo,c,...a)}
  oval(c,...a){this.shape(roundGeo,c,...a)}
  rod(c,a,b,r,s=r,k=7){
    const v=V(...b).sub(V(...a)),mid=V(...a).addScaledVector(v,.5)
    const g=new T.CylinderGeometry(s,r,v.length(),k)
    this.shape(g,c,...mid.toArray(),1,1,1,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
  }
  tri(a,b,d,c,w=[0,0,0],normal){
    const n=normal||V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize().transformDirection(this.m).toArray()
    const color=typeof c==='number'?rgb(c):c
    for(const v of [a,b,d]){
      this.p.push(...V(...v).applyMatrix4(this.m).toArray());this.n.push(...n);this.c.push(...color)
    }
    this.w.push(...w)
  }
  quad(a,b,c,d,col,w=[0,0,0,0],n){
    this.tri(a,b,c,col,[w[0],w[1],w[2]],n);this.tri(a,c,d,col,[w[0],w[2],w[3]],n)
  }
  build(name,instances,mat=paint){
    if(name.includes('木偶')||name.includes('军阵'))mat=carved
    if(this.p.some(v=>!Number.isFinite(v)))throw Error(name+" contains invalid vertices")
    const g=new T.BufferGeometry()
    for(const [key,data,stride] of [['position',this.p,3],['normal',this.n,3],['pigment',this.c,3],['wind',this.w,1]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,stride))
    if(mat===carved){
      const weights=new Float32Array(this.w.length)
      for(const [index,weight] of this.wear)weights[index]=weight
      g.setAttribute('wear',new T.Float32BufferAttribute(weights,1))
    }
    let obj=instances?new T.InstancedMesh(g,mat,instances.length):new T.Mesh(g,mat)
    if(instances)instances.forEach((m,i)=>obj.setMatrixAt(i,m))
    if(this.joints)bindFigure(this,obj)
    obj.name=name;world.add(obj);return obj
  }
}


