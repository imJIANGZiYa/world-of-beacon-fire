// Body coordinates in metres. Front is +Z. Each cross section is [height, half width, half depth, offset Z].
const soot=0x201b19,hide=0x3e2b20,bronze=0xab7949,oak=0x916748
function section([y,w,d,z=0],a,expand=0){
  return [(w+expand)*Math.sin(a),y,z+(d+expand)*Math.cos(a)]
}
function shell(b,rows,c,N=12){
  for(let j=0;j<N;j++){
    const a=tau*j/N,t=tau*(j+1)/N
    for(let i=1;i<rows.length;i++){
      let u=rows[i-1],v=rows[i]
      b.quad(section(u,a),section(u,t),section(v,t),section(v,a),Array.isArray(c)?c[i-1]:c)
    }
  }
}
function line(b,c,r,...points){
  for(let i=1;i<points.length;i++)b.rod(c,points[i-1],points[i],r,r,5)
}
function mask(b,skin,level){
  if(b.watcher)b.watcher.mount=b.m.clone()
  // Hollow cheeks, projecting chin and brow. The dark skull sits behind a split carved faceplate.
  const full=level===2,N=full?32:level?16:10
  const skull=[[-.128,.015,.028,.03],[-.085,.092,.105,.006],[.005,.123,.132,-.015],[.101,.119,.123,-.016],[.151,.087,.094,-.021],[.174,.042,.053,-.025],[.18,0,0,-.024]]
  shell(b,skull,[hide,0x392a21,0x261f1a,0x30251d,0x211c19,soot],N)
  shell(b,[[.16,.027,.03,-.042],[.19,.024,.028,-.045],[.197,.033,.034,-.05],[.223,.027,.03,-.052],[.23,.004,.006,-.052]],[soot,0x893822,0x392a21,soot],level?9:5)
  const rows=[[-.144,.041,.045,.076],[-.13,.064,.057,.068],[-.093,.088,.087,.043],[-.055,.105,.098,.033],[-.018,.12,.114,.023],[.01,.122,.107,.018],[.033,.121,.108,.018],[.053,.12,.119,.018],[.098,.115,.111,.018],[.127,.097,.089,.022],[.14,.072,.07,.023]]
  function face(i,j){
    let a=j*pi/N, v=section(rows[i],a)
    v[2]+=.007*Math.sin(2*a)**2
    return v
  }
  for(let j=-N/2;j<N/2;j++){
    for(let i=0;i<rows.length-1;i++){
      const edge=Math.abs(j+.5)/(N/2)
      let col=tint(skin,(1-.32*edge**3)*[.75,.91,.97,.91,.99,.94,.97,1,.98,.89][i])
      b.quad(face(i,j),face(i,j+1),face(i+1,j+1),face(i+1,j),col)
    }
    b.tri(face(0,j+1),face(0,j),[0,-.097,-.026],0x664633)
    b.tri(face(10,j),face(10,j+1),[0,.165,-.02],soot)
  }
  for(let s of [-1,1]){
    // Swept temple and ear socket set into the wooden hinge.
    for(let i=0;i<10;i++){
      const a=face(i,s*N/2),d=face(i+1,s*N/2)
      b.quad(a,[a[0]*.88,a[1],-.024],[d[0]*.88,d[1],-.024],d,0x553827)
      if(full)b.rod(hide,a,d,.002)
    }
    if(level){
      b.oval(0x32221c,s*.119,-.01,.006,.016,.046,.024)
      b.oval(0xa87855,s*.125,-.013,.01,.016,.038,.021)
      b.oval(0x573826,s*.137,-.009,.01,.006,.022,.012)
      b.rod(soot,[s*.135,-.012,.011],[s*.145,-.012,.011],.007)
      line(b,soot,.005,[s*.115,.013,.058],[s*.111,.069,.065],[s*.093,.109,.084],[s*.057,.13,.1],[0,.128,.116])
    }
    // Almond eye recess, upper lid, lower bevel and tapered ink brow.
    const p=(x,y,z)=>[s*x,y,z]
    const steps=level?8:3
    for(let i=0;i<steps;i++){
      function eye(j,k){
        const t=j/steps,x=.019+.075*t,f=Math.sin(t*pi)
        return p(x,.017+t*.005+f*[.02,.0125,-.011,-.015][k],.13-.031*t*t+.001*f+[.002,.005,.005,.003][k])
      }
      for(let k=0;k<3;k++){
        const a=eye(i,k),d=eye(i+1,k),e=eye(i+1,k+1),f=eye(i,k+1)
        if(b.watcher&&k===1){
          // Millimetres in the carved aperture. The eyelids clip the pupil.
          const start=b.w.length
          ;[a,d,e,a,e,f].forEach(([x,y],j)=>b.watcher.inlay.push([start+j,1000*x,1000*y]))
        }
        b.quad(a,d,e,f,[0x634734,0x100e0d,0xa57852][k])
      }
    }
    if(level){
      if(!b.watcher){
        b.oval(0x080707,s*.053,.02,.13,.011,.01,.003)
        b.oval(0xbca78b,s*.05,.023,.133,.0011,.0011,.001)
      }
      const brow=[p(.017,.068,.141),p(.036,.074,.137),p(.056,.077,.129),p(.073,.076,.12),p(.1,.064,.093)]
      for(let i=0;i<4;i++){
        const edge=k=>{let q=[...brow[k]];q[1]-=[.004,.005,.005,.003,.0002][k];return q}
        b.quad(brow[i],brow[i+1],edge(i+1),edge(i),soot)
      }
    }
    // One continuous bridge with a carved underside, joined all the way back to the cheek.
    const bridge=[[.063,.138,.006,.138],[.029,.143,.009,.125],[-.018,.156,.012,.134],[-.033,.16,.02,.134],[-.044,.143,.014,.131]]
    for(let i=0;i<4;i++){
      const row=(k,t)=>{let [y,z,w,v]=bridge[k];return p(w*t,y,z+(v-z)*t*t)}
      for(let j=0;j<2;j++){
        const a=j*.5,d=a+.5
        const points=[row(i,a),row(i+1,a),row(i+1,d),row(i,d)]
        if(s<0)points.reverse()
        b.quad(...points,i===3?0x634531:tint(skin,(j?.8:.97)))
      }
    }
    if(level)b.oval(0x3c2719,s*.009,-.038,.149,.0035,.0018,.0018)
    b.quad(p(0,-.076,.134),p(.013,-.074,.134),p(.035,-.082,.129),p(0,-.081,.135),0x4d251a)
    b.tri(p(0,-.081,.135),p(.035,-.082,.129),p(0,-.086,.134),soot)
    if(full){
      b.rod(0x5d402c,p(.139,-.01,.009),p(.146,-.01,.009),.009,.008,10)
      b.rod(bronze,p(.145,-.01,.009),p(.148,-.01,.009),.004,.003,8)
      line(b,0x79533c,.0009,p(.069,.12,.096),p(.076,.086,.111),p(.073,.079,.115),p(.079,.049,.115))
      if(s<0)line(b,0x73533d,.00055,p(.084,-.036,.11),p(.071,-.066,.113),p(.073,-.073,.109),p(.052,-.107,.113))
      for(let j=0;j<8;j++){
        let a=s*(1.17+j*.237)
        line(b,j%3?0x473329:soot,.0017,...[2,3,4,5].map(i=>section(skull[i],a+i*s*.045,.002)))
      }
    }
  }
}

// Cut overlapping curved panels around an elliptical torso or limb.
function plates(b,rows,red,count,level,skirt=false){
  const arc=tau/count
  for(let j=0;j<count;j++){
    const a=j*arc, col=tint(red,.83+.16*Math.sin(j*5.7+1))
    const point=(i,t,e=0)=>{
      let v=section(rows[i],a+t*arc,e+(skirt?.007*Math.cos(j*3.1):0))
      if(i===0)v[1]+=(skirt?.032:.005)*(.6*Math.cos(j*7)+Math.abs(t))
      return v
    }
    let pieces=level===2?3:1
    for(let k=0;k<pieces;k++){
      let l=-.48+.96*k/pieces,r=-.48+.96*(k+1)/pieces
      for(let i=0;i<rows.length-1;i++){
        const start=b.w.length
        b.quad(point(i,l),point(i,r),point(i+1,r),point(i+1,l),col)
        if(level===2){
          const weights=[k===0||i===0,k===pieces-1||i===0,k===pieces-1,k===0||i===0,k===pieces-1,k===0]
          weights.forEach((on,index)=>{if(on)b.wear.push([start+index,1])})
        }
      }
      if(level){
        const edge=t=>{let p=point(0,t,.001);p[1]+=.012;return p}
        b.quad(point(0,l,.001),point(0,r,.001),edge(r),edge(l),hide)
      }
    }
    if(level===2){
      for(let i=1;i<rows.length;i++)b.quad(point(i-1,-.49,.001),point(i-1,-.425,.001),point(i,-.425,.001),point(i,-.49,.001),hide)
      // Edges, tied stave pairs and hammered studs.
      for(let t of [-.3,.3]){
        const onPlate=(i,w,f)=>V(...point(i,w,.004)).lerp(V(...point(i+1,w,.004)),f).toArray()
        if(skirt||count===12){
          const side=Math.sign(t)
          const first=skirt?0:1
          let a=onPlate(first,t,.36),q=onPlate(first,t+side*.155,.43)
          line(b,0xbc8e5d,.0025,a,q)
          const v=V(...a)
          b.rod(soot,a,v.add(V(Math.sin(j*arc)*.002,0,Math.cos(j*arc)*.002)).toArray(),.005,.004,7)
        }
        if(skirt&&t<0){
          line(b,0x976440,.002,onPlate(0,-.46,.15),onPlate(0,0,.15),onPlate(0,.46,.15))
        }
      }
      for(let t of [-.32,.32]){
        let p=point(rows.length-1,t,.002),q=point(rows.length-2,t,.002)
        let pos=V(...p).lerp(V(...q),.32)
        b.rod(bronze,pos.toArray(),pos.add(V(Math.sin(a)*.003,0,Math.cos(a)*.003)).toArray(),.0045,.0045,6)
      }
    }
  }
}
// Wrist-space rest mesh for the procession. The studio retains its open hand.
const palmCenter=V(.009,0,.087)
function closedHand(b,level){
  const frame=b.m,wrist=b.joints[5].pivot
  b.m=new T.Matrix4().setPosition(wrist)
  b.rod(0x755138,[0,0,-.013],[-.006,0,.035],.034,.041,8)
  b.rod(0x996d48,[-.006,0,.026],[-.024,0,.084],.041,.036,8)
  if(!level){
    b.rod(oak,[.005,-.05,.091],[.005,.05,.091],.051,.052,7)
  }else{
    b.oval(0x956845,-.024,0,.067,.026,.054,.044)
    b.rod(hide,[-.037,0,.004],[-.043,0,.004],.016,.015,8)
    b.rod(bronze,[-.043,0,.004],[-.045,0,.004],.008,.008,8)
    for(let i=0;i<4;i++){
      const y=.0375-.025*i,r=.0126-i*.0005
      const a=[-.032,y,.082],d=[-.019,y,.119-i*.001],e=[.015,y,.127-i*.001],f=[.042,y+.002,.104-i*.002]
      b.rod(0x9f7350,a,d,r*1.19,r,7)
      b.rod(0xb7885e,d,e,r,r*.96,7)
      b.rod(0x906142,e,f,r*.96,r*.8,7)
      if(level===2){
        b.rod(hide,d,[d[0]+.003,y,d[2]+.001],r*1.04,r*1.03,7)
        b.rod(0x6b442e,e,[.018,y,e[2]-.002],r*.99,r*.99,7)
      }
    }
    b.rod(0x9a6c49,[.015,.014,.031],[.049,.031,.059],.023,.018,8)
    b.rod(0xb08156,[.049,.031,.059],[.054,.019,.101],.018,.016,8)
    b.rod(0x986743,[.054,.019,.101],[.039,.006,.122],.016,.012,8)
  }
  b.m=frame
}
function arm(b,s,red,step,level,carrying){
  const n=level?10:6
  const shoulder=s<0?3:6
  jointAt(b,shoulder,1,s*.218,.371,-.004)
  b.at(s*.218,.371,-.004,step*s*1.8,-s*.08,s*(.24+s*step*.32),()=>{
    shell(b,[[-.35,.055,.061],[-.26,.074,.076],[-.058,.078,.085],[.008,.05,.058],[.021,.012,.012]],soot,n)
    // A shallow shoulder cap leads into a tapered, split sleeve.
    shell(b,[[-.091,.106,.116],[-.056,.101,.108],[-.008,.084,.087],[.022,.044,.046],[.028,.001,.001]],[hide,red,red,hide],n)
    plates(b,[[-.306,.09,.091],[-.19,.09,.095],[-.072,.103,.108]],red,8,level)
    shell(b,[[-.156,.104,.11],[-.15,.105,.111],[-.114,.109,.115],[-.108,.109,.115]],[hide,0xa88b69,hide],n)
    shell(b,[[-.337,.066,.069],[-.308,.077,.078],[-.293,.076,.082]],hide,n)
    if(level){
      b.oval(0x543826,0,-.357,0,.059,.059,.059)
      b.rod(soot,[s*.048,-.356,0],[s*.064,-.356,0],.031)
      b.rod(bronze,[s*.061,-.356,0],[s*.068,-.356,0],.015)
      line(b,hide,.005,[s*.088,-.29,0],[s*.105,-.145,0],[s*.108,-.061,0],[s*.084,-.006,0])
    }
    jointAt(b,shoulder+1,shoulder,0,-.352,0)
    b.at(0,-.352,0,-.31+s*step*.86,0,-s*.17,()=>{
      shell(b,[[-.293,.035,.038],[-.21,.04,.045],[-.086,.053,.056],[-.027,.047,.05],[0,.037,.038]],oak,n)
      shell(b,[[-.273,.041,.043],[-.263,.044,.047],[-.222,.045,.05],[-.217,.044,.048]],[soot,hide,bronze],n)
      jointAt(b,shoulder+2,shoulder+1,0,-.292,0)
      if(carrying&&s<0){closedHand(b,level);return}
      b.at(0,-.292,0,.12,s*.23,-s*.17,()=>{
        shell(b,[[-.098,.023,.033],[-.079,.032,.046],[-.025,.031,.041],[0,.023,.032]],0x996e4d,n)
        if(level){
          for(let k=0;k<4;k++){
            let z=.03-.02*k,y=-.14+.007*Math.abs(k-1)
            b.rod(oak,[0,-.071,z],[-s*.006,y,z],.011,.009)
            b.rod(0x775034,[-s*.006,y,z],[-s*.028,y-.017,z],.009,.008)
          }
          b.rod(oak,[-s*.019,-.031,.029],[-s*.04,-.086,.035],.015,.011)
        }
      })
    })
  })
}
function puppet({red=0x8f3925,skin=0xc5a27b,look=0,tilt=0,step=.095,level=2,lean=.055,carrying=false}={}){
  let b=new Batch(),n=level?16:8
  if(carrying)b.watcher={inlay:[]}
  b.joints=[];b.starts=[];b.look=look;b.step=step
  for(let s of [-1,1]){
    let x=s*.103,z=step*s
    const hip=s<0?9:12
    jointAt(b,hip,0,s*.074,.89,0)
    b.rod(0x49382d,[s*.074,.89,0],[x,.46,z*.58],.089,.062)
    jointAt(b,hip+1,hip,x,.443,z*.58)
    if(level){
      b.oval(hide,x,.441,z*.58,.064,.066,.068)
      b.rod(soot,[x,.443,z*.58],[x+s*.07,.443,z*.58],.026)
      b.rod(bronze,[x+s*.065,.443,z*.58],[x+s*.074,.443,z*.58],.014)
      for(let i=0;i<3;i++)b.rod(0x543627,[x,.191+i*.034,z*.91-i*z*.045],[x,.204+i*.034,z*.89-i*z*.045],.058+i*.0025)
    }
    b.rod(oak,[x,.49,z*.58],[x,.12,z],.058,.039)
    b.rod(soot,[x,.11,z],[x,.307,z*.79],.051,.061)
    b.rod(hide,[x,.28,z*.8],[x,.315,z*.77],.064)
    jointAt(b,hip+2,hip+1,x,.115,z)
    b.at(x,0,z,0,s*.133,0,()=>shell(b,[[.013,.064,.123,.045],[.049,.066,.126,.045],[.09,.058,.09,.02],[.139,.045,.051,0]],[soot,hide,soot],n))
  }
  jointAt(b,0,-1,0,.91,0)
  shell(b,[[.568,.243,.165],[.8,.193,.13],[.958,.156,.11]],0x33261e,n)
  plates(b,[[.577,.258,.181],[.751,.226,.146],[.905,.185,.129],[.96,.161,.108]],red,12,level,true)
  jointAt(b,1,0,0,.961,0)
  b.at(0,.961,0,lean,step*.58,-step*.21,()=>{
    shell(b,[[-.042,.162,.12],[.063,.161,.116],[.262,.204,.143],[.357,.208,.117],[.402,.159,.105],[.436,.079,.077]],0x33251f,n)
    plates(b,[[.014,.172,.126],[.16,.194,.136],[.281,.215,.154],[.366,.215,.131]],red,12,level)
    shell(b,[[-.05,.187,.136],[-.039,.189,.138],[.03,.177,.135],[.042,.174,.13]],[hide,soot,hide],n)
    b.box(bronze,0,-.004,.141,.075,.054,.009)
    b.box(hide,0,-.004,.148,.053,.034,.009)
    if(level===2){
      b.rod(bronze,[0,-.004,.15],[0,-.004,.159],.015,.012,8)
      for(let s of [-1,1]){
        line(b,0x835330,.003,[s*.041,.021,.14],[s*.105,.021,.114],[s*.164,.021,.052])
        line(b,0x835330,.003,[s*.041,-.036,.141],[s*.105,-.036,.118],[s*.164,-.036,.062])
        for(let k=0;k<4;k++)b.rod(0x9e7347,[s*(.051+k*.012),-.009,.136-k*.0045],[s*(.051+k*.012),-.009,.139-k*.0045],.0035)
      }
      b.starts.push([b.w.length,0])
      b.at(-.122,-.032,.118,.17,-.51,-.13,()=>{
        b.oval(hide,0,0,0,.031,.023,.022)
        for(let s of [-1,1]){
          let p=[s*.035,-.217-s*.025,.016]
          line(b,0x50331e,.005,[0,0,.015],[s*.019,-.123,.021],p)
          b.rod(bronze,p,[p[0],p[1]-.014,p[2]],.009)
          b.rod(0x6d2718,[p[0],p[1]-.014,p[2]],[p[0]+s*.007,p[1]-.065,.024],.006,.015)
        }
      })
    }
    b.starts.push([b.w.length,1])
    shell(b,[[.369,.19,.114],[.416,.125,.098],[.433,.071,.066],[.554,.056,.058,.01]],[red,hide,oak],n)
    shell(b,[[.405,.14,.107],[.426,.132,.103],[.45,.091,.086]],[soot,0x65311e],n)
    if(level){
      for(let s of [-1,1]){
        for(let h of [-1,1]){
          const strap=(x,y,z)=>[s*x,y,h*z]
          line(b,hide,.016,strap(.075,.036,.124),strap(.119,.221,.121),strap(.143,.348,.105),strap(.157,.403,.052),strap(.162,.404,0))
          line(b,bronze,.0024,strap(.071,.036,.14),strap(.114,.221,.136),strap(.138,.348,.121),strap(.152,.41,.065))
          b.box(0x8b6746,s*.115,.22,h*.138,.039,.018,.01)
        }
        b.box(oak,s*.102,-.005,.112,.022,.079,.016)
      }
    }
    shell(b,[[.345,.235,.116],[.381,.214,.105],[.412,.129,.098]],[hide,0x553224],n)
    for(let s of [-1,1])arm(b,s,red,step,level,carrying)
    jointAt(b,2,1,0,.52,.013)
    b.at(0,.643,.013,tilt,look,step*.33,()=>mask(b,skin,level))
  })
  return b
}
const hero={red:0x86321f,skin:0xc6a780,step:.127,lean:.015,level:2}
function ranks(count){
  const marcher=options=>puppet({...options,carrying:true})
  const near=[
    [-.755,-1.008,2.49,-1.46,1.02,-.035],[-.43,-2.84,2.89,-1.17,1,-.09],
    [-2.33,-4.05,2.98,-.75,.98,.08],[2.95,-3.6,3.59,.12,1.03,.016],
    [1.75,1.61,3.32,.68,.94,.09],[-2.1,1.7,2.43,-.68,1.01,.02],
    [.25,3.25,3.12,.19,1.04,-.08],[3.87,.19,3.42,.64,1,.13],
    [-2.95,6.12,2.84,-.23,.95,.035],[-1.63,9.02,2.84,.04,1.01,.072],[-4.32,10.65,2.84,-.2,.97,.018]
  ]
  function place(x,z,yaw,s){
    return new T.Matrix4().makeRotationY(yaw).scale(V(s,s,s)).setPosition(x,ground(x,z),z)
  }
  const feet=[]
  near.forEach(([x,z,yaw,look,s,tilt],i)=>{
    marcher(i===0?{...hero,look,tilt}:{level:lowCost&&i>2?1:2,look,tilt,step:[.127,-.15,.06,-.093][i%4],lean:[.015,.103,.086,.031][i%4],red:[0x883621,0x773421,0x934229,0x542f25][i%4]}).build('近景木偶 '+i,[place(x,z,yaw,s)])
    feet.push([x,z])
  })
  for(let i=0;i<6;i++){
    const groups=[[],[]]
    for(let j=i;j<count;j+=6){
      const a=rand(-pi,pi),r=rand(5.3,34),x=r*Math.sin(a),z=-r*Math.cos(a)
      if(z<0&&Math.abs(x+z*.39)<1.4&&r<14)continue
      if(z>0&&z<16&&Math.abs(x*.954+z*.299)<.87)continue
      if(feet.some(([u,v])=>(x-u)**2+(z-v)**2<.72))continue
      groups[+(r<(lowCost?7:12))].push(place(x,z,pi-Math.atan2(18-x,44+z)+rand(-.35,.35),rand(.85,1.09)))
      feet.push([x,z])
    }
    const params={look:rand(-.7,.7),step:rand(-.21,.21),lean:rand(0,.14),tilt:rand(-.11,.11),red:pick([0x703125,0x49352b,0x433731,0x8c3c23])}
    groups.forEach((matrices,level)=>{
      if(matrices.length)marcher({...params,level}).build('军阵 '+i,matrices)
    })
  }
  return feet
}


