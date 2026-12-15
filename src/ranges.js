// Concentric terrain strips. Ridge height and fold direction are periodic across the seam.
function ranges(){
  const oldSeed=seed
  seed=1701
  const mat=material(`
    varying vec3 pos,slant;
    varying vec2 relief;
    attribute vec2 ridge;
    void main(){
      pos=position;slant=normal;relief=ridge;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,`
    varying vec3 slant;
    varying vec2 relief;
    void main(){
      vec3 n=normalize(slant);
      float row=relief.x;
      float h=relief.y;
      vec2 p=vec2(dot(pos.xz,vec2(.081,.047)),dot(pos.xz,vec2(.033,-.05))+pos.y*.037);
      vec3 gouache=texture2D(ink,p*.55).rgb;
      vec2 rockUV=vec2((pos.x+pos.z)*.112+pos.y*.038,pos.y*.034);
      vec3 drag=texture2D(ink,rockUV+gouache.rb*.096).rgb;
      float f=drag.r;
      vec3 across=normalize(vec3(pos.z,0.,-pos.x));
      float rake=dot(n,across)*.94+n.y*.24;
      float tone=.26*rake+.19*gouache.g+.33*f+.16*drag.b;
      float rock=.13*smoothstep(.09,.147,tone)+.19*smoothstep(.38,.42,tone)+.21*smoothstep(.52,.54,tone)+.15*f;
      vec3 c=mix(vec3(.167,.154,.149),vec3(.71,.606,.495),rock);
      float dry=smoothstep(.59,.68,gouache.r*.41+f*.59);
      c+=vec3(.19,.147,.103)*dry;
      c-=.095*smoothstep(.59,.72,f)*smoothstep(.15,.48,1.-tone);
      float belt=texture2D(ink,vec2(p.x*.23+p.y*.2,pos.y*.071)).b;
      float veil=1.-smoothstep(.12,.74,h+.18*(belt-.5));
      float mist=.09+.149*row+veil*(.59-.086*row);
      c=mix(c,vec3(.845,.734,.614),mist);
      if(expressive>0.){
        // Project along arc length so that distant slopes keep legible, raking strokes.
        float theta=atan(pos.x,pos.z);
        float scale=1.+row*.61;
        vec2 q=vec2(theta*9.5492966,pos.y/(9.*scale));
        vec3 mass=texture2D(ink,vec2(q.x*.25,q.y*.47)).rgb;
        float tilt=.44*sin(theta*7.+row)+.23*sin(theta*17.);
        vec2 uv=vec2(q.y,q.x*.5+q.y*tilt);
        vec3 cuts=texture2D(brush,uv+.12*mass.rg).rgb;
        vec3 scuff=texture2D(brush,q*vec2(.85,1.72)+.11*mass.gb).rgb;
        float value=.39*mass.g+.27*cuts.r+.16*cuts.g+.18*scuff.r;
        float lit=value+.135*rake;
        float shadow=smoothstep(.32,.4,lit);
        float pale=smoothstep(.55,.6,lit);
        vec3 stone=mix(vec3(.176,.151,.136),vec3(.344,.304,.268),shadow);
        stone+=.13*pale+.16*(cuts.r-.45)+.094*(scuff.g-.47);
        stone+=vec3(.162,.123,.09)*smoothstep(.59,.76,cuts.b+.36*value);
        float fogBand=texture2D(ink,vec2(q.x*.10,q.y*.65)).r;
        float vapor=1.-smoothstep(.03,.65,h+.21*(fogBand-.46)+.11*(scuff.r-.47));
        float air=.066+.193*row+(.65-.133*row)*vapor;
        c=mix(stone,vec3(.86,.749,.617),air);
      }
      if(lit>.5){
        vec3 ray=normalize(pos-cameraPosition);
        float toward=pow(max(0.,dot(sunDir,ray)),5.);
        float grazing=smoothstep(-.08,.49,dot(n,sunDir));
        c*=vec3(.757,.778,.844)+vec3(.27,.16,.056)*grazing;
        c+=vec3(.085,.074,.067)*toward;
        c=sunMist(c,ray,length(pos-cameraPosition));
      }
      gl_FragColor=vec4(finish(c),1.);
    }`)
  const pines=new Batch()
  const N=640,steps=14
  for(let layer=0;layer<3;layer++){
    const waves=[5,11,23,47,97,223].map(k=>Array.from({length:k},()=>rand(-1,1)))
    function noise(u,i){
      let v=(u+2)*waves[i].length,k=Math.floor(v),t=v-k
      const samples=waves[i]
      return T.MathUtils.lerp(samples[k%samples.length],samples[(k+1)%samples.length],t)
    }
    const coords=[],ridge=[],faces=[]
    const base=[43,66,103][layer],width=[20,31,43][layer]
    for(let j=0;j<=steps;j++){
      let t=j/steps
      for(let i=0;i<N;i++){
        let u=i/N,a=u*tau
        let bend=u+(1-t)*(.021*noise(u,1)+.011*Math.sin(7*a+layer))
        let crest=.88+.31*noise(bend,0)+.29*noise(bend,1)+.18*noise(bend,2)+.109*noise(bend,3)+.043*noise(bend,4)+.021*noise(bend,5)
        // Break each horizon with asymmetrical summits and lower saddles.
        const peak=(angle,spread)=>{
          const off=a-angle+.018*noise(bend+.1,3)+.009*noise(bend,2)
          const delta=Math.atan2(Math.sin(off),Math.cos(off))
          return Math.pow(Math.max(0,1-Math.abs(delta)/(delta<0?spread:spread*.63)),1.5)
        }
        crest=crest*.72+[
          .36*peak(-1.71,.32)+.48*peak(.73,.45),
          .47*peak(-1.33,.31)+.87*peak(.06,.29)+.71*peak(1.7,.37)+.59*peak(-2.21,.27),
          1.105*peak(-1.52,.36)+.33*peak(-1.84,.24)+.71*peak(-.11,.24)+.41*peak(.97,.24)+1.03*peak(1.49,.35)+.63*peak(2.21,.36)
        ][layer]+.081*noise(bend,5)+.064*noise(bend+.12,4)
        let radius=base+width*(.33+.67*t)+4.8*noise(u,0)+t*4.4*noise(bend,2)
        let lift=[9,21,38][layer]*(1-.46*Math.exp(-7*(1+Math.cos(a+.33))))
        let h=1.7+lift*crest*Math.pow(t,1.08)+Math.sin(t*pi)*(.3+noise(u+t*.009,4))*lift*.043
        coords.push(radius*Math.sin(a),h,radius*Math.cos(a))
        ridge.push(layer,(h-1.7)/lift)
        if(j<steps){
          let l=j*N+i,r=j*N+(i+1)%N
          faces.push(l,l+N,r,r,l+N,r+N)
        }
      }
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    g.setAttribute('ridge',new T.Float32BufferAttribute(ridge,2))
    // Place broken stands along the contours of the near ridge.
    if(layer===0){
      let saved=seed
      for(let k=0;k<105;k++){
        const center=rand(0,N),depth=rand(.52,1)
        if(Math.cos(center*tau/N)<-.64)continue
        for(let j=0;j<17;j++){
          const f=(center+rand(-7,7)+N)%N,i=Math.floor(f)
          const t=T.MathUtils.clamp(depth+rand(-.11,.11),.41,.999)*steps,l=Math.floor(t)
          function contour(m){
            let v=i+N*m,w=(i+1)%N+N*m
            return V().fromArray(coords,v*3).lerp(V().fromArray(coords,w*3),f-i)
          }
          const foot=contour(l).lerp(contour(l+1),t-l)
          let h=rand(.39,1.6),w=h*rand(.1,.21),lean=rand(-.11,.1)
          const tree=(x,y)=>[foot.x+(x+lean*y)*Math.cos(f*tau/N),foot.y+y,foot.z-(x+lean*y)*Math.sin(f*tau/N)]
          const c=tint(0x372b23,rand(.7,1.2))
          for(let z=0;z<3;z++){
            let r=w*(1-.22*z),y=h*(.23*z-.09)
            pines.tri(tree(-r,y),tree(r,y),tree(0,y+h*.61),c,[0,0,0],[0,1,0])
          }
        }
      }
      seed=saved
    }
    g.setIndex(faces);g.computeVertexNormals()
    const obj=new T.Mesh(g,mat)
    obj.name=['近岭','中山','远岫'][layer];world.add(obj)
  }
  pines.build("岭上疏林")
  seed=oldSeed
}
