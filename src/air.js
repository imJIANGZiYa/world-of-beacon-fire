function sky(){
  const mat=material(`
  varying vec3 pos;
  void main(){
    pos=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
  }`,`
  void main(){
    vec3 d=normalize(pos);
    vec2 p=d.xz/(max(0.,d.y)+.31);
    p=p*vec2(.31,.43)+vec2(.21,.036)+time*.00085;
    vec3 swirl=texture2D(ink,p*.38).rgb;
    p+=.12*swirl.rg;
    vec3 f=texture2D(ink,p).rgb;
    float scratch=texture2D(ink,(p+.05*f.rg)*vec2(2.,6.)).b;
    float v=.48*f.g+.26*swirl.r+.21*f.b+.05*scratch+.19*d.y-.07-.097*exp(-8.*length(d.xy-vec2(.36,.32)));
    vec3 col=mix(vec3(.93,.792,.635),vec3(.585,.505,.438),smoothstep(.35,.56,v));
    col=mix(col,vec3(.284,.269,.271),smoothstep(.557,.578,v));
    col=mix(col,vec3(.183,.18,.204),smoothstep(.72,.79,v));
    col+=.105*(scratch-.5)+.14*(f.r-.5);
    float sun=distance(d,normalize(vec3(.72,.54,-1.)));
    col=mix(col,vec3(.836,.349,.18)+.12*(scratch-.5),.86*(1.-smoothstep(.085,.087,sun))*(1.-smoothstep(.63,.76,v)));
    col=mix(vec3(.856,.718,.565),col,smoothstep(-.12,.31,d.y));
    if(lit>.5){
      float sep=length(d-sunDir);
      // Broken cloud cover: a broad light patch, no exposed solar disc.
      vec3 sky=mix(vec3(.798,.723,.645),vec3(.406,.393,.388),smoothstep(.31,.55,v));
      sky=mix(sky,vec3(.226,.224,.237),smoothstep(.53,.575,v));
      sky=mix(sky,vec3(.143,.145,.169),smoothstep(.68,.82,v));
      sky+=.12*(scratch-.5)+.154*(f.r-.5);
      sky=mix(vec3(.716,.647,.581),sky,smoothstep(-.08,.34,d.y));
      float hole=1.-smoothstep(.41,.73,v);
      sky+=vec3(.081,.066,.044)*exp(-sep*sep*4.)*hole;
      sky*=1.-.115*story.z;
      col=sunMist(sky,d,64.);
    }
    gl_FragColor=vec4(finish(col),1.);
  }`,{depthWrite:false})
  const obj=new T.Mesh(new T.SphereGeometry(170,48,32),mat)
  obj.renderOrder=-10;obj.name='云天';world.add(obj)
}
function smoke(){
  const mat=material(`
  varying vec3 pos;
  varying vec2 coords;
  void main(){
    coords=uv;pos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`,`
  varying vec2 coords;
  void main(){
    vec2 p=coords;
    float h=p.y;
    float curl=.035*sin(time*.53+pos.z+5.*h)+.022*sin(13.*h-time*.82);
    vec2 uv=vec2(p.x+pos.z*.14+curl,p.y-time*.037);
    vec3 a=texture2D(ink,uv*1.35).rgb;
    vec3 b=texture2D(ink,uv*3.4+a.rg*.36).rgb;
    float x=abs(p.x-.22-.35*h-.27*(a.g-.5)+curl);
    float density=.062+.33*h-x+.19*(b.g-.5)+.21*(a.r-.5);
    float alpha=smoothstep(-.058,.02,density)*(1.-smoothstep(.54,.98,h))*smoothstep(0.,.065,h);
    vec3 c=mix(vec3(.246,.203,.177),vec3(.412,.361,.324),step(.53,a.r*.58+b.g*.42));
    float f=texture2D(ink,vec2(uv.x*5.,h*2.-time*.34)).r;
    float tongue=texture2D(ink,vec2(uv.x*11.,h*1.4-time*.21)).g;
    float fire=.206+.126*(f-.5)+.116*(tongue-.5)+.091*(b.r-.5)-h-x*.97;
    c=mix(c,vec3(.988,.458,.125),smoothstep(-.022,.013,fire));
    c=mix(c,vec3(1.,.826,.413),smoothstep(.026,.058,fire));
    if(lit>.5){
      vec3 ray=normalize(pos-cameraPosition);
      float forward=pow(max(0.,dot(sunDir,ray)),8.);
      float glow=fires(pos);
      float fringe=1.-smoothstep(-.022,.21,density);
      float falloff=1.-smoothstep(.4,.99,h);
      alpha=smoothstep(-.104,.066,density)*falloff*smoothstep(0.,.072,h);
      alpha*=1.-.23*forward*smoothstep(.08,.5,h);
      float inkBand=.51*a.r+.32*b.g+.17*b.b;
      float cloudTone=.6*smoothstep(.28,.77,inkBand)+.4*smoothstep(.48,.54,inkBand);
      vec3 cloud=mix(vec3(.176,.171,.18),vec3(.468,.427,.388),cloudTone);
      c=mix(c,cloud,.86*smoothstep(-.03,.052,-fire));
      c*=vec3(.719,.70,.73);
      c+=vec3(1.,.39,.086)*glow*(.374+.51*f)*exp(-2.8*h);
      c+=vec3(.85,.796,.69)*forward*(.033+.115*fringe);
      c=mix(c,sunMist(c,ray,length(pos-cameraPosition)),.45);
      c-=max(c-.845,0.)*.63;
    }
    // A broken dry edge at the leading side and a diluted wash downwind.
    float edge=smoothstep(-.05,.026,density+.082*(b.b-.5));
    c+=vec3(.077,.062,.044)*edge*(1.-smoothstep(.009,.084,density))*story.x;
    float extent=mix(.32,1.,story.x);
    alpha*=smoothstep(.0,.095,p.x)*(1.-smoothstep(.84,1.,p.x));
    alpha*=(.13+.87*story.x)*(1.-smoothstep(extent*.6,extent,h));
    float atBase=1.-smoothstep(.015,.18,h);
    c=mix(c,vec3(.28,.262,.252),atBase*(1.-story.y));
    float flame=story.y*smoothstep(-.046,.025,fire)*smoothstep(.018,.083,h);
    c=mix(c,vec3(1.,.35+.34*f,.107),flame*.87);
    c+=vec3(.45,.185,.059)*story.w*atBase;
    alpha=max(alpha,flame*.94);
    gl_FragColor=vec4(finish(c),alpha*(.97-.315*h));
  }`,{transparent:true,depthWrite:false})
  for(let [x,z,h] of [[-13,-52,26],[1,-48,19],[27,-44,27],[35,-43,19],[8,39,26],[-37,11,33]]){
    const obj=new T.Mesh(new T.PlaneGeometry(h*.84,h),mat)
    const foot=z<-20?(x<0?8.18:10.18):1
    obj.position.set(x+Math.sign(-z)*h*.205,foot+h*.5,z)
    obj.rotation.y=Math.atan2(-x,-z);obj.name='烽烟';world.add(obj)
  }
}
function motes(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:960},()=>rand(-1,1)),3))
  const mat=material(`
    uniform float time;
    varying vec3 pos;
    void main(){
      pos=mod(position*19.+vec3(time*.86,time*.49,.0),vec3(36.,12.,36.))-vec3(18.,1.,18.);
      pos.y+=.21*sin(pos.x*1.5+pos.z);
      vec4 p=viewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(21./-p.z,1.,5.);
    }`,`
    void main(){
      if(length(gl_PointCoord-.5)>.46)discard;
      gl_FragColor=vec4(mix(vec3(.39,.35,.32),vec3(1.,.62,.28),story.y),.26+.43*story.x);
    }`,{transparent:true,depthWrite:false})
  let a=new T.Points(g,mat);a.frustumCulled=false;a.name='飞灰';world.add(a)
}


