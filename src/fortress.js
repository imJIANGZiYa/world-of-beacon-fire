// The gate is the fixed datum. Each curtain follows a separate profile away from it.
function fortress(){
  const b=new Batch(),stone=0x675648,roof=0x241f1b
  const old=seed;seed=3173
  b.at(18,0,-45,0,-.29,0,()=>{
    // The rising foreground already conceals the foot of the gate.
    b.m.scale(V(1.14,1.105,1))
    function coping(x){
      const t=Math.max(0,Math.abs(x)-5.4)
      const breakAt=(a,r)=>Math.max(0,1-Math.abs(x-a)/r)
      return 10+.58*Math.sin(.33*t)+.02*t-.79*breakAt(-9,2.9)-1.17*breakAt(13,2.1)
        -2.5*breakAt(-25,6)+1.35*breakAt(28,8)+.13*Math.sin(t*2.34)
    }
    function face(x,y){
      let z=2+Math.max(0,10-y)*.1
      if(Math.abs(x)>5.4)z+=.83*Math.sin((Math.abs(x)-5.4)*.21)+.027*(Math.abs(x)-5.4)
      return [x,y,z]
    }
    for(let side of [-1,1]){
      let x=2.5
      while(x<67){
        let a=side*x,l=rand(1.25,1.87),d=side*(x+l),u=coping(a),v=coping(d)
        let left=face(a,u),right=face(d,v)
        const stoneTint=tint(stone,rand(.85,1.08)),toeA=face(a,0),toeD=face(d,0)
        const panel=(p,q,r,s,c)=>side>0?b.quad(p,q,r,s,c):b.quad(q,p,s,r,c)
        panel(toeA,toeD,right,left,stoneTint)
        const at=(t,k,z=.06)=>{
          const mix=(p,q)=>V(...p).lerp(V(...q),t)
          const p=mix(toeA,toeD).lerp(mix(left,right),k);p.z+=z;return p.toArray()
        }
        panel(at(0,.952),at(1,.952),at(1,.98),at(0,.98),0x382c24)
        panel(at(0,.98,.13),at(1,.98,.13),at(1,1,.13),at(0,1,.13),0x907256)
        // Isolated courses of exposed stone, with varied joints and chipped shoulders.
        for(let k=4;k<18;k++){
          if(rand()<.36+.17*Math.sin(x*.7+k*.51))continue
          let start=rand(.01,.37),end=rand(.65,.998),h=k*.052
          panel(at(start,h),at(end,h+.003),at(end-.018,h+.048),at(start+.04,h+.045),tint(stone,rand(.57,1.34)))
          if(rand()<.49)panel(at(start,h+.042,.085),at(end,h+.043,.085),at(end,h+.05,.085),at(start,h+.048,.085),0x977a5b)
        }
        let broken=Math.abs(a+9)<1.25||Math.abs(a-13)<1.26||Math.abs(a+25)<3
        if(rand()>(broken ? .22 : .012)){
          let width=l*rand(.52,.76),h=broken?rand(.13,.65):rand(.86,1.26)
          let mid=at(.48,1,-.25)
          b.at(...mid,0,-Math.atan((right[2]-left[2])/(d-a)),Math.atan((v-u)/(d-a))*.66,()=>{
            b.box(stoneTint,0,h*.45,0,width,h*1.1,.72)
            if(!broken)b.box(0x392f28,0,h,0,width+.13,.104,.82)
            else b.tri([-width*.5,h,.37],[width*.45,h,.37],[width*.13,h+.26,.35],stoneTint)
          })
        }
        if(x>5.9&&x<54&&![17,20,35,39].some(it=>Math.abs(x-it)<2.45)){
          const point=V(...at(.966,1,-.8)).applyMatrix4(b.m)
          point.y-=.14
          rampart.push({point,yaw:-.29-a*.007,size:.612+.035*Math.sin(a*3)})
        }
        x+=l
      }
    }
    // Recessed arch with wedge-shaped voussoirs, intrados and dark timber leaves.
    const arch=(t,r,z)=>[r*Math.cos(t),6.02+r*Math.sin(t),z]

    for(let j=0;j<23;j++){
      let a=pi*j/23,d=pi*(j+1)/23,z=rand(3.57,3.68)
      let out=t=>arch(t,2.87,3.49)
      b.quad(out(d),out(a),[out(a)[0],10.77,3.49],[out(d)[0],10.77,3.49],stone)
      b.quad(arch(a,2.07,z),arch(d,2.07,z),arch(d,2.89,z),arch(a,2.89,z),tint(0x594637,rand(.67,1.28)))
      b.quad(arch(a,2.07,z),arch(d,2.07,z),arch(d,2.07,1),arch(a,2.07,1),0x281e18)
      b.tri([0,6.02,1],arch(a,2.07,1),arch(d,2.07,1),0x271b15)
    }
    for(let s of [-1,1]){
      b.box(0x221917,s*1.04,3,1,2.08,6.08,.14)
      b.box(0x372b22,s*2.465,3,2.4,.81,6.04,2.42)
      b.box(stone,s*4.16,5.33,2.28,2.6,10.7,2.45)
      b.box(0x44362b,s*4.18,10.49,2.4,2.71,.37,2.63)
      for(let k=0;k<12;k++)b.box(tint(stone,rand(.66,1.14)),s*2.47,k*.501+.24,3.64,.79,.48,.12)
      for(let j=0;j<5;j++)b.box(0x483222,s*1.018,2.4+j*.76,1.1,2.01,.11,.11)
    }
    // Worn buttresses interrupt the long facade. A shadow line runs under the eaves.
    for(let x of [-30,-20,-12.4,-6.2,6.4,16.4,24,39]){
      let top=coping(x)-.21,z=face(x,top)[2]
      b.box(0x483d34,x,top*.5,z+.21,1.27,top,.91)
      b.box(0x92755b,x,top-.08,z+.29,1.48,.16,1.08)
      for(let i=0;i<7;i++){
        b.box(tint(stone,rand(.59,.96)),x,top-i*.99-.68,z+.74+i*.064,1.23+i*.088,.97,.46+i*.09)
      }
    }
    for(let i=0;i<125;i++){
      let x=rand(-5.38,5.38),y=rand(3,20)*.5
      if(Math.hypot(x,Math.max(0,y-6))<3.57)continue
      b.box(tint(stone,rand(.53,1.06)),x,y,3.516,rand(.35,1.04),.46,.035)
    }
    for(let s of [-1,1]){
      b.box(0x35291f,s*4.24,10.25,3.64,2.61,.28,.22)
      for(let i=0;i<4;i++)b.box(0x231d1a,s*(3.25+i*.59),8.86,3.62,.19,.5,.11)
    }
    b.box(0x30231c,0,9.71,3.59,2.21,.68,.16)
    b.box(roof,0,10.79,1.15,11.46,.31,5.52)
    function tower(x,y,s,levels,front){
      b.at(x,y,front,0,rand(-.038,.038),0,()=>{
        for(let level=0;level<levels;level++){
          let yy=level*2.98*s,w=(5.04-level*.83)*s
          b.box(0x462c21,0,yy+1.35*s,0,w*1.53,2.7*s,3.67*s)
          b.box(0x1f1815,0,yy+1.51*s,1.841*s,w*1.44,1.36*s,.035)
          for(let j=-3;j<=3;j++){
            b.box(0x6b3723,w*j*.237,yy+1.36*s,1.92*s,.192*s,2.72*s,.23*s)
            if(j<3){
              let lit=pick([0x583529,0xa2582b,0x39231d,0xea913c])
              for(let k=-1;k<2;k++)b.box(lit,w*(j+.5)*.237+k*.187*s,yy+1.53*s,1.881*s,.144*s,.77*s,.05)
            }
            b.box(roof,w*j*.237,yy+2.41*s,2.22*s,.46*s,.26*s,.67*s)
          }
          b.box(0x382520,0,yy+.36*s,2.15*s,w*1.79,.38*s,.68*s)
          for(let side of [-1,1]){
            const p=(t,u)=>[t*(w-u*.9*s),yy+s*(2.66+1.36*u+1.05*t**6*(1-u)-.85*u*(1-u)),side*3.07*s*(1-u)]
            for(let j=-12;j<12;j++){
              let a=j/12,d=(j+1)/12
              b.quad(p(a,0),p(d,0),p(d,.5),p(a,.5),tint(roof,rand(.8,1.5)))
              b.quad(p(a,.5),p(d,.5),p(d,1),p(a,1),roof)
              b.rod(0x392d23,p(a,0),p(d,0),.132*s)
            }
            b.rod(roof,p(side,0),[side*(w+.31*s),yy+4.17*s,side*3.22*s],.16*s,.045*s)
          }
          b.box(roof,0,yy+4*s,0,2*w-1.35*s,.31*s,.28*s)
        }
      })
    }
    // Wind-torn pennants attached to the raised parapets.
    for(let [x,y,h] of [[-17.87,10.65,4.2],[-5.09,10.91,3.55],[4.94,10.91,4.25],[15.11,10.42,3.07],[23.05,11,4.11]]){
      let z=face(x,y)[2]+.34
      b.rod(0x2b2019,[x,y-.8,z],[x+.18,y+h,z],.062,.039)
      for(let i=0;i<8;i++){
        let length=rand(1.44,2.44)
        const p=(t,k)=>[x+.15-t*length,y+h-.31-k*.13-.52*t+.19*Math.sin(t*5+k*.14),z+.32*Math.sin(t*6)]
        for(let j=0;j<5;j++){
          let u=j/5,v=u+.2
          b.quad(p(u,i),p(v,i),p(v,i+1),p(u,i+1),i===1?0xb07440:0x812d1b,[u,v,v,u])
        }
      }
    }
    tower(0,10.91,1,2,.79)
    for(let [x,s] of [[-39,.61],[-17,.69],[20,.57],[35,.75]]){
      let y=coping(x),z=face(x,y)[2]
      b.box(stone,x,y*.5,z-1.06,6*s,y+1.22,3.82)
      b.box(roof,x,y+.56,z-1,6.32*s,.31,4.03)
      tower(x,y+.65,s,1,z-1.06)
    }
  })
  b.build('关城',null,masonry)
  seed=old
}
