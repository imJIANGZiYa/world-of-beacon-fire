// 烽烟 · 望归. Offline stereo score, rendered with node compose.cjs. No samples or network.
const fs=require('node:fs')
const sr=32000,N=60*sr,pi=Math.PI,tau=2*pi
const buffer=()=>new Float32Array(N)
const left=buffer(),right=buffer(),hall=buffer()
let seed=691
const noise=()=>2*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-1
const hz=n=>440*2**((n-69)/12)
const {sin,cos,exp,sqrt}=Math
function ease(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function line(start,duration,gain,pan,send,voice){
  const a=Math.round(start*sr),b=Math.min(N,Math.round((start+duration)*sr))
  const l=sqrt(.5-.5*pan),r=sqrt(.5+.5*pan)
  for(let i=a;i<b;i++){
    const value=gain*voice((i-a)/sr,(b-i)/sr,i-a)
    left[i]+=l*value;right[i]+=r*value;hall[i]+=send*value
  }
}

// Bowed banks. Small pitch and bow-pressure differences between desks.
function bow(note,at,length,amp,pan,attack,players=4){
  for(let j=0;j<players;j++){
    const f=hz(note+.085*noise()),initial=pi*noise(),speed=4.6+.8*noise()
    const tab=new Float32Array(2048)
    for(let k=1;k<=Math.min(42,3400/f);k++){
      const freq=k*f,peak=c=>1/(1+((freq-c)/(c*.19))**2)
      const a=(1+.18*noise())*(.62+.41*peak(270)+.64*peak(520)+.24*peak(1840))/k**1.39
      const phase=.42*noise()
      for(let n=0;n<2048;n++)tab[n]+=a*sin(tau*k*n/2048+phase)
    }
    let ph=1024*(1+noise())
    line(at+.045*j,length,amp/sqrt(players),pan+.19*noise(),.48,(t,end)=>{
      const vibrato=sin(tau*speed*t+initial+.29*sin(t*1.9))
      ph+=f*2048/sr*(1+.0027*vibrato+.0019*sin(2.6*t+initial))
      if(ph>=2048)ph-=2048
      const n=ph|0,s=tab[n]+(tab[(n+1)&2047]-tab[n])*(ph-n)
      return ease(t/attack)*ease(end/Math.min(1.8,length*.36))*(.89+.11*sin(t*2.47+initial))*s
    })
  }
}
// D pedal under changing fifths, then a descent through B flat and G.
for(const [at,d,root,chord,level] of [
  [0,4,38,[57],.29],[8,4,34,[41,50,57],.66],
  [12,5,38,[45,53,60],1],[17,2,36,[43,55],.66],
  [23,3,34,[41,48,53],.82],[26,4,31,[38,46,53],1.08],
  [30,4,34,[41,50,57],1.17],[34,4,36,[43,52,55],1.22],
  [38,5,38,[45,50,53,60],1.35],[43,3,33,[40,46,52],1.06],
  [46,3,34,[50,57],.43],[53,4,38,[45,57],.24]
]){
  bow(root,at,d+1.55,.154*level,-.08,at===0?2.5:1)
  chord.forEach((n,i)=>bow(n,at+.06*i,d+1.24,(.094-i*.013)*level,[.42,-.51,.18,-.34][i],1.26,3))
  if(at>=12&&at<46)for(let i=0;i<d;i+=at>=26?1:2){
    bow(root+12,at+i,.9,.094*level,.15,.08,2)
    if(at>=30)bow(chord[0]+12,at+i+.52,.52,.052*level,-.42,.065,2)
  }
}
bow(26,7,8,.09,.02,3.1,3)
bow(26,36,13,.113,-.01,2,3)
// A low skin hit and a quieter answer, with a soft attack before the wall erupts.
function drum(at,amp,pan){
  line(at,2.9,amp,pan,.42,(t,end)=>{
    const p=tau*(49*t+2.05*(1-exp(-15*t)))
    const skin=.61*sin(p)+.32*sin(1.53*p)+.16*sin(2.18*p+.7)
    return ease(t/.008)*ease(end/.35)*(skin*exp(-3.55*t)+.16*sin(4.72*p)*exp(-22*t))
  })
}
for(const t of [11,12,14,16,17,24,26,28,30,32,33,34,36,38,40,42,43,45]){
  const v=t<12?.21:t===12||t===26||t===38?.75:.54
  drum(t,v,-.09)
  if(t>=12&&t<44&&t%4===0)drum(t+.74,.205,.34)
}
// Sparse bowed harmonics above the gaps in the lower strings.
for(const [at,key,pan] of [[.15,74,-.53],[4.6,77,.46],[18.6,79,-.35],[21.1,74,.48],[46.7,77,.38],[51.4,81,-.45],[54.1,74,.29]]){
  line(at,4.9,.032,pan,1.3,(t,end)=>{
    const p=tau*hz(key)*t+.09*sin(4*t)
    return ease(t/1.18)*ease(end/3.4)*(sin(p)+.12*sin(2.003*p))
  })
}

// Wordless soprano. A harmonic glottal source moves continuously between vowels.
// Each knot gives phrase time, MIDI pitch and vowel opening (u -> o -> a).
const song=[
  [1.7,8.5,.91,[[0,68.4,.08],[.54,69,.32],[2.65,69,.49],[3.15,72,.78],[4.41,72,.8],[4.9,70,.58],[5.87,69,.48],[7.7,69,.13],[8.5,68.7,0]]],
  [11.3,6.7,.76,[[0,68.6,.12],[.6,69,.6],[1.81,72,.81],[3.21,72,.9],[3.76,74,.95],[5.24,74,.81],[6.7,72,.27]]],
  [18.76,6.35,.84,[[0,72.2,.2],[.48,72,.62],[1.98,72,.77],[2.38,70,.83],[3.25,69,.68],[4.44,65,.48],[6.35,64.9,.06]]],
  [26.53,6.72,.98,[[0,66.5,.18],[.33,67,.53],[1.42,70,.76],[2.7,72,.9],[4.12,74,.99],[5.6,74,.88],[6.72,73.8,.37]]],
  [34.03,5.7,1.03,[[0,71.6,.34],[.48,72,.77],[1.66,76,.98],[3.11,76,.93],[3.76,74,.86],[4.48,74,.83],[5.7,73.8,.55]]],
  [40.24,5.28,.93,[[0,74,.51],[.87,74,.95],[1.7,72,.78],[2.95,70,.76],[4.22,69,.55],[5.28,68.7,.15]]],
  [46.62,5.4,.88,[[0,69.6,.13],[.59,70,.49],[1.96,70,.62],[2.58,69,.54],[3.48,65,.53],[5.4,64.9,.19]]],
  [52.6,5.46,.65,[[0,69.2,.21],[.65,69,.54],[2.42,69,.48],[4.63,68.95,.06],[5.46,68.6,0]]]
]
function sing([at,len,gain,notes],part=0,pan=.04,level=1){
  const phase=noise()*pi,speed=5.48+.24*noise(),size=1+noise()*.021
  const amps=new Float64Array(10),next=amps.slice()
  const solo=at<10||(at>=18&&at<23)||at>=46
  let cycle=0,step=0
  line(at,len,(solo?.143:.196)*gain*level,pan,solo?1.08:.67,(t,end,i)=>{
    while(step+2<notes.length&&notes[step+1][0]<=t)step++
    const a=notes[step],b=notes[step+1],x=(t-a[0])/(b[0]-a[0])
    const g=ease(x),v=a[2]+(b[2]-a[2])*g
    const port=ease(1-(b[0]-t)/Math.min(b[0]-a[0],.32+.04*Math.abs(b[1]-a[1])))
    const note=a[1]+(b[1]-a[1])*(.18*g+.82*port)+part
    const vibrato=sin(tau*speed*t+.65*sin(t*3.13)+phase)
    const bend=.092*vibrato*ease(t/1.18)*(.8+.22*sin(t*2.75))+.023*sin(t*4.9+phase)
    const f=hz(note+bend+.009*sin(13*t+phase))
    cycle+=f/sr
    if(cycle>1)cycle-=1
    if(i%64===0){
      const f1=Math.max(.97*f,(405+430*v)*size),f2=(1120+396*v+66*sin(t*.91))*size
      let power=0
      for(let k=1;k<amps.length;k++){
        const w=k*f,bump=(center,width)=>1/(1+((w-center)/width)**2)
        const a=((k===1?.56:.09)+1.13*bump(f1,165)+.98*bump(f2,192)
          +.48*bump(2950*size,268)+.19*bump(3550*size,290))/k**1.45
        next[k]=a;power+=a*a
      }
      for(let k=1;k<amps.length;k++)next[k]/=sqrt(power)
    }
    const p=tau*cycle,c=2*cos(p)
    let lower=0,current=sin(p),signal=0
    for(let k=1;k<amps.length;k++){
      amps[k]+=.009*(next[k]-amps[k])
      signal+=amps[k]*current
      const upper=c*current-lower;lower=current;current=upper
    }
    const envelope=ease(t/.71)*ease(end/1.38)*(.57+.43*v)*(.95+.04*sin(3*t+phase)+.026*vibrato)
    return envelope*signal
  })
}
for(const phrase of song){
  sing(phrase)
  const [at,len,vol,notes]=phrase
  if(at>=26&&at<46){
    sing([at+.105,len,vol,notes],-.036,-.57,.105)
    sing([at+.159,len,vol,notes],.031,.61,.093)
  }
}

// Diffuse reflections: eight mutually coupled, damped delay lines.
const lines=[1709,2017,2273,2477,2819,3011,3251,3517].map(n=>({
  data:new Float32Array(n),i:0,last:0,feedback:10**(-3*n/(sr*4.9))
}))
const taps=new Float64Array(8)
let peak=0,energy=0
for(let i=0;i<N;i++){
  let sum=0
  for(const [j,l] of lines.entries()){
    const v=l.data[l.i]
    taps[j]=v;sum+=v
  }
  const input=(hall[i]+(hall[i-419]||0)*.42-(hall[i-829]||0)*.32)*.28
  for(const [j,l] of lines.entries()){
    l.last+=.624*(taps[j]-sum*.25-l.last)
    l.data[l.i]=input*(j%2?1:-1)+l.last*l.feedback
    if(++l.i===l.data.length)l.i=0
  }
  const fade=ease((N-i)/(sr*2.3))
  left[i]=fade*(left[i]+.61*(taps[0]+taps[3]-taps[5]+taps[6]))
  right[i]=fade*(right[i]+.61*(taps[1]-taps[2]+taps[4]+taps[7]))
  peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
  energy+=left[i]**2+right[i]**2
}
if(!Number.isFinite(peak)||peak===0)throw Error('Invalid score')
const out=Buffer.alloc(44+N*4)
out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8)
out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(2,22)
out.writeUInt32LE(sr,24);out.writeUInt32LE(sr*4,28);out.writeUInt16LE(4,32);out.writeUInt16LE(16,34)
out.write('data',36);out.writeUInt32LE(N*4,40)
const scale=.122/sqrt(energy/(2*N))
for(let i=0;i<N;i++){
  out.writeInt16LE(Math.round(30100*Math.tanh(left[i]*scale)),44+4*i)
  out.writeInt16LE(Math.round(30100*Math.tanh(right[i]*scale)),46+4*i)
}
fs.writeFileSync('wanggui.wav',out)
console.log({seconds:N/sr,scale,peak:Math.tanh(peak*scale)*30100/32768})
