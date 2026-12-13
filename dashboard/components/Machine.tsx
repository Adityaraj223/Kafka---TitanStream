import {useId} from "react";

export const nodes=["Producer","Broker","Consumer"] as const;
export const colors=["#ad8aff","#43eba0","#67b4ff"];

// Three isometric drawings use a common ground plane and independent part geometry.
export function Machine({index}:{index:number}){
 const uid="machine"+useId().replace(/[^a-z0-9]/gi,"");
 const fill=(name:string)=>"url(#"+uid+name+")";
 const c=colors[index], light=["#e4daff","#ccffdf","#c8edff"][index];
 const mid=["#8151ef","#16b97c","#2887f3"][index], deep=["#382663","#104937","#153a6e"][index];
 const dark=["#1a1338","#092a24","#0d2449"][index];
 const grad=(name:string,stops:string[],x2="100%",y2="80%")=>
  <linearGradient id={uid+name} x1="0%" y1="0%" x2={x2} y2={y2}>{stops.map((v,i)=><stop key={i} offset={i/(stops.length-1)} stopColor={v}/>)}</linearGradient>;
 const floor="M25 124 100 87 175 124 100 161Z";
 return <svg viewBox="0 0 200 176" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
  <defs>
    {grad("metal",[c,mid,deep])}
    {grad("top",[deep,mid,c],"90%","115%")}
    {grad("plate",[mid,deep,dark],"35%","95%")}
    {grad("edge",[light,c,mid],"75%","85%")}
    {grad("left",[deep,dark,"#111421"],"65%","90%")}
    {grad("right",[dark,deep,mid],"150%","40%")}
    {grad("screen",["#100e23",dark,deep],"100%","145%")}
    {grad("glass",[c,mid,deep],"30%","100%")}
    <radialGradient id={uid+"halo"}><stop stopColor={mid} stopOpacity=".33"/><stop offset="1" stopColor={mid} stopOpacity="0"/></radialGradient>
    <filter id={uid+"blur"} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.3"/></filter>
    <filter id={uid+"bloom"} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="100" cy="111" rx="100" ry="65" fill={fill("halo")}/>
  <g stroke={c}>
    <path d="m4 125 96-48 96 48-96 48Z" opacity=".25" strokeDasharray="3 5"/>
    <path d="m14 125 86-43 86 43-86 43Z" opacity=".32" strokeWidth=".8"/>
    <path d={floor} transform="translate(0 3)" stroke={mid} strokeWidth="6" filter={fill("blur")}/>
    <path d="M25 117v8l75 37 75-37v-8l-75 36Z" fill={fill("left")} stroke={mid}/>
    <path d="M100 153v9l75-37v-8Z" fill={fill("right")} stroke={mid}/>
    <path d={floor} transform="translate(0 -6)" fill={fill("plate")} strokeWidth="1.4"/>
    <path d="m31 118 69 34.5 69-34.5" stroke={light} opacity=".58"/>
    <path d="m43 118 57 28 57-28-57-28Z" fill={dark} fillOpacity=".7" strokeOpacity=".4"/>
    <path d="M54 136l20 10m65-6 16-8" strokeWidth="2" filter={fill("bloom")}/>
  </g>
  {index===0&&<g>
    <path d="m66 114 30-15 38 19-30 15Z" fill={fill("plate")} stroke={c}/>
    <path d="M66 114v4l38 19 30-15v-4l-30 15Z" fill={dark} stroke={mid}/>
    <path d="M88 89v23l19 10V97Z" fill={fill("left")} stroke={c}/>
    <path d="M107 122l10-6V93l-10 4Z" fill={fill("metal")} stroke={c}/>
    <g transform="translate(45 20) skewY(25)">
      <path d="M3 0 18-14h94q5 0 5 6v58l-15 15V6q0-6-6-6Z" fill={fill("metal")} stroke={c} strokeWidth="1.4"/>
      <path d="m101 3 14-13v60l-14 14Z" fill={fill("right")} stroke={c}/>
      <rect width="103" height="69" rx="5" fill={fill("left")} stroke={c} strokeWidth="1.8"/>
      <rect x="5" y="5" width="93" height="57" rx="3" stroke={mid} fill={fill("screen")}/>
      <path d="M6 17h91" stroke={mid} opacity=".7"/>
      {[11,17,23].map((x,i)=><circle key={x} cx={x} cy="11" r="1.6" fill={i===0?light:c}/>)}
      <path d="M28 28 41 39 28 50m21-1h20" stroke={light} strokeWidth="4" filter={fill("bloom")}/>
      <path d="M87 65h7" stroke={c} strokeWidth="1.8"/>
      <path d="M107 12v12m4-16v12" stroke={mid} strokeWidth="1.6"/>
    </g>
  </g>}
  {index===1&&[0,1,2].map(i=><g key={i} transform={"translate(0 "+(i*-27)+")"}>
    <path d="M43 96 100 68l57 28v17q0 3-3 5l-51 25q-3 1-6 0l-51-25q-3-2-3-5Z" fill={fill("left")} stroke={mid} strokeWidth="1.3"/>
    <path d="m100 123 57-27v17q0 3-3 5l-51 25-3 1Z" stroke={mid} fill={fill("right")}/>
    <path d="m47 92 49-24q4-2 8 0l49 24q8 4 0 8l-49 24q-4 2-8 0l-49-24q-8-4 0-8Z" fill={fill(i===2?"top":"plate")} stroke={c} strokeWidth="1.4"/>
    <path d="m46 101 51 25q3 1.5 6 0l51-25" stroke={c} opacity=".7" filter={fill("bloom")}/>
    <path d="m51 111 22 11" stroke={c} strokeWidth="2.6" filter={fill("bloom")}/>
    {[82,88,94].map(x=><ellipse key={x} cx={x} cy={126+(x-82)*.5} rx="1.45" ry="1.8" fill={light} filter={fill("bloom")}/>)}
    {[110,115,120,125,130,135,140,145,150].map(x=><path key={x} d={"M"+x+" "+(125-(x-110)*.5)+"v7"} stroke={c} strokeOpacity=".44" strokeWidth="1.35"/>)}
    {i===2&&<g>
      <path d="m53 96 47-23 47 23-47 23Z" fill={dark} fillOpacity=".45" stroke={light} strokeOpacity=".56"/>
      <path d="m77 92 23-11 23 11-23 11Zm0 6 5-2 18 9 18-9 5 2-23 11Zm0 6 5-2 18 9 18-9 5 2-23 11Z" fill={light} filter={fill("bloom")}/>
    </g>}
  </g>)}
  {index===2&&<g>
    <path d="M41 93 98 65l60 28-58 30Z" fill={fill("top")} stroke={c} strokeWidth="1.5"/>
    <path d="m50 93 49-23 50 23-49 25Z" fill={dark} stroke={mid}/>
    {[0,1,2].map(i=><g key={i} transform={"translate("+(51+16*i)+" "+(54+8*i)+") skewY(-26)"}>
      <rect width="64" height="72" rx="4" fill={fill(i===2?"screen":"plate")} stroke={c} strokeWidth="1.6"/>
      <rect x="3" y="3" width="58" height="66" rx="2" fill={fill("glass")} fillOpacity={i===2?".38":".58"}/>
      {i===2?<g stroke={light}><path d="M11 14h25M11 21h39M11 28h29" strokeWidth="2.6"/>
      <path d="m21 43 8 8 15-17" strokeWidth="3.5" filter={fill("bloom")}/></g>:<path d="M9 11h42M9 17h33" stroke={c} strokeWidth="2"/>}
    </g>)}
    <path d="M41 93v22l59 29v-23Z" fill={fill("right")} stroke={mid} strokeWidth="1.4"/>
    <path d="m100 121 15-7 7 5 15-7 6-12 15-7v22l-58 29Z" fill={fill("plate")} stroke={c} strokeWidth="1.6"/>
    <path d="m41 93 59 28 15-7 7 5 15-7 6-12 15-7" stroke={light} strokeWidth="1.8" filter={fill("bloom")}/>
    <path d="m48 104 20 10m-20-5 14 7" stroke={c} strokeWidth="1.9"/>
  </g>}
 </svg>
}
