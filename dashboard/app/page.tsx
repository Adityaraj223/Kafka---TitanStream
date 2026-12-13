"use client";
import { useEffect, useState, useRef } from "react";
import {Activity, ArrowDownToLine, Braces, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleHelp, CirclePlay, CodeXml, Database, FileJson, FlaskConical, Inbox, Info, Layers3, List, LoaderCircle, Maximize2, Menu, Network, Pause, Play, Radio, RefreshCw, RotateCcw, Route, Send, Server, SquareTerminal, X, Zap } from "lucide-react";
import {Machine,nodes} from "../components/Machine";
import {Architecture, WireView, Modal, NodeGuide, RecordDetail} from "../components/Inspector";
import { encoder, live, readRecording, partitions, type Exchange, type Recording,type Entry } from "./wire";

const tabs=[{name:"Playground",path:"playground",icon:SquareTerminal},{name:"Architecture",path:"architecture",icon:Network},{name:"Wire protocol",path:"protocol",icon:Braces}];
const initialRows=()=>[null,null,null] as (Exchange|null)[];
const navIndex=()=>Math.max(0,tabs.findIndex(t=>"#"+t.path===window.location.hash));
type Mode="loading"|"live"|"replay"|"offline";
const tour=[
 ["Choose a partition","Each partition starts at offset 0. Select P0, P1 or P2 to choose the log for your message."],
 ["Send the order","Send the order below. Watch for the broker’s acknowledgement and the automatic fetch that follows."],
 ["Inspect a record","Open the newest row in the message log. Fetch again to see that reading preserves the record."],
 ["Examine the bytes","In Wire protocol, select a field to highlight its bytes. Switch between the request and response."],
 ["Check recovery","Compare the recorded log before and after a restart. Open a design question to explore the limits of this single broker."]
];

function Flow({partition,signal,open,large=false}:{partition:number;signal:{op:string;tick:number};open:(n:number)=>void;large?:boolean}){
 return <section className={"flow panel "+(large?"largeFlow":"")} aria-label="Interactive message flow">
 <div className="flowTools row spread">
  <div className="row flowTitle"><Activity/> Message flow</div>
  <div className="row"><span className="topicTag"><Layers3/>orders <span>/</span> P{partition}</span>{!large&&<button className="iconButton" title="Expand message flow" aria-label="Expand message flow" onClick={()=>open(3)}><Maximize2/></button>}</div>
 </div>
 <div className="diagram">
  {["PRODUCE","FETCH"].map((op,i)=><div key={op} className={"line leg"+i}><span>{op}</span><div className="rail"><b/><i/>{signal.tick>0&&(signal.op==="send"||i===1)&&<em key={signal.tick} className={signal.op==="send"?"roundtrip":"read"}/>}</div></div>)}
  {nodes.map((node,index)=><button key={node} className={"machine node"+index} onClick={()=>open(index)} title={"Explore the "+node.toLowerCase()}><Machine index={index}/><span>{node}</span></button>)}
 </div>
 </section>
}

function Editor({value,setValue,readOnly}:{value:string;setValue:(s:string)=>void;readOnly:boolean}){
 const backdrop=useRef<HTMLPreElement>(null);
 const nums=useRef<HTMLDivElement>(null);
 const tokens=value.split(/("(?:[^"\\]|\\.)*"|-?\b\d+(?:\.\d+)?\b|\b(?:true|false|null)\b)/g);
 const lines=value.split("\n").length;
 return <div className="editor">
 <div className="numbers" ref={nums}>{Array.from({length:lines},(_,i)=><div key={i}>{i+1}</div>)}</div>
 <pre ref={backdrop} aria-hidden="true">{tokens.map((s,i)=><span key={i} className={i%2===0?"":s.startsWith('"')?tokens[i+1]?.trimStart().startsWith(":")?"property":"string":"number"}>{s}</span>)}{"\n"}</pre>
 <textarea id="message" aria-label="Message value" spellCheck={false} readOnly={readOnly} value={value} wrap="off" onScroll={e=>{if(backdrop.current){backdrop.current.scrollTop=e.currentTarget.scrollTop;backdrop.current.scrollLeft=e.currentTarget.scrollLeft}if(nums.current)nums.current.scrollTop=e.currentTarget.scrollTop}} onChange={e=>setValue(e.target.value)}/>
 </div>;
}

export default function Home(){
 const [tab,setTab]=useState(0),[mode,setMode]=useState<Mode>("loading");
 const [selected,setSelected]=useState(0),[recording,setRecording]=useState<Recording|null>(null);
 const [logs,setLogs]=useState(initialRows),[last,setLast]=useState<Exchange|null>(null);
 const [key,setKey]=useState("order-101"),[value,setValue]=useState('{\n  "amount": 4999\n}');
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[note,setNote]=useState("");
 const [info,setInfo]=useState<number|null>(null),[detail,setDetail]=useState<Entry|null>(null);
 const [step,setStep]=useState(-1),[signal,setSignal]=useState({op:"",tick:0});
 const [reload,setReload]=useState(0),[manualReplay,setReplay]=useState(false);
 const [local,setLocal]=useState(false);
 const [filter,setFilter]=useState("");
 const sending=useRef(false);
 const replay=mode==="replay";
 const rows=logs[selected]?.entries||[];
 const sample=recording?.steps[selected][1];
 const inputKey=replay?sample?.key||"":key, inputValue=replay?sample?.value||"":value;
 const keySize=encoder.encode(inputKey).length,size=encoder.encode(inputValue).length;
 const invalid=keySize>128||size>2048||size===0;
 const ready=mode==="live"||replay;
 const visible=rows.filter(e=>[e.offset,e.key,e.value].some(x=>String(x??"").toLowerCase().includes(filter.trim().toLowerCase()))).reverse();
 const complete=replay&&rows.length>=3;
 const fresh=(p:number)=>{setSelected(p);setNote("");setError("");setFilter("")};
 useEffect(()=>{
  const sync=()=>{setTab(navIndex());setInfo(null);setDetail(null)};
  sync();window.addEventListener("hashchange",sync);
  const onMachine=!document.getElementById("recording")&&["127.0.0.1","localhost","[::1]"].includes(location.hostname);
  setLocal(onMachine);setReplay(new URLSearchParams(location.search).has("replay"));
  return()=>window.removeEventListener("hashchange",sync);
 },[]);
 useEffect(()=>{
  let abandoned=false;
  const localHost=!document.getElementById("recording")&&["127.0.0.1","localhost","[::1]"].includes(location.hostname);
  const playback=manualReplay||!localHost||new URLSearchParams(location.search).has("replay");
  setMode("loading");setNote("");setError("");setLast(null);setLogs(initialRows());setFilter("");
  const recordingPromise=readRecording();
  recordingPromise.then(r=>{if(!abandoned)setRecording(r)}).catch(()=>{if(!abandoned)setRecording(null)});
  (async()=>{
   try {
    if(playback){
     const r=await recordingPromise;
     if(abandoned)return;
     setLogs(r.steps.map(s=>s[0]));setMode("replay");
    } else {
     const l=await Promise.all(partitions.map(p=>live(p)));
     if(abandoned)return;setLogs(l);setMode("live");
    }
   }catch(e){if(!abandoned){setMode("offline");setError(playback?"Could not load the recorded Java run.":"Local broker unavailable. Start the interview server and reconnect.")}}
  })();
  return()=>{abandoned=true};
 },[manualReplay,reload]);

 function go(i:number){
   window.location.hash=tabs[i].path;
   setTab(i);setDetail(null);setInfo(null);window.scrollTo({top:0,behavior:"instant"});
 }
 function guide(i:number){
   setStep(i);if(i<0)return;
   go(i===3?2:i===4?1:0);
   if(i===1||i===2)window.requestAnimationFrame(()=>document.getElementById(i===1?"composer":"log")?.scrollIntoView({block:"center",behavior:"smooth"}));
 }
 function again(){
   if(!recording)return;
   const next=logs.slice();next[selected]=recording.steps[selected][0];setLogs(next);
   setFilter("");setLast(null);setError("");setNote("Replay rewound for P"+selected+".");
 }
 async function operate(send:boolean){
  if(sending.current||!ready||(send&&invalid))return;
  if(send&&complete){again();return}
  sending.current=true;setBusy(true);setError("");setNote("");
  let ack:Exchange|undefined;
  const p=selected;
  try{
   const n=rows.length;
   if(send)ack=replay?recording!.steps[p][n*2+1]:await live(p,{key,value});
   const batch=replay?recording!.steps[p][(n+Number(send))*2]:await live(p);
   if(ack&&batch.entries[ack.end-1]?.value!==ack.value)throw Error("The fetched value did not match the acknowledgement.");
   const next=logs.slice();next[p]=batch;setLogs(next);setLast(ack??batch);setFilter("");
   setSignal(v=>({op:send?"send":"fetch",tick:v.tick+1}));
   setNote(ack?(replay?"Replayed":"Published")+" to P"+p+" at offset "+(ack.end-1)+".":(replay?"Replayed ":"Fetched ")+batch.end+" record"+(batch.end===1?"":"s")+" from P"+p+".");
   if(send&&step===1) guide(2);
  }catch(e){
   setError((ack?"Offset "+(ack.end-1)+" was acknowledged. Fetch again before resending. ":"")+(e instanceof Error?e.message:"Request failed."));
  }finally{sending.current=false;setBusy(false)}
 }
 const status={loading:"Connecting",live:"Broker online",replay:"Recorded run",offline:"Disconnected"}[mode];
 return <>
 <header><div className="topBar shell">
 <a href="#playground" aria-label="Kafka - TitanStream home" className="brand" onClick={()=>setStep(-1)}><img src="/mark.svg" width="36" height="36" alt=""/>Kafka - TitanStream</a>
 <nav aria-label="Main navigation">{tabs.map((t,i)=><a key={t.path} href={"#"+t.path} aria-current={tab===i?"page":undefined} onClick={()=>{setStep(-1);go(i)}}><t.icon/>{t.name}</a>)}</nav>
 <div className="row headerActions"><button className={"status "+mode} onClick={()=>setInfo(4)} title="About this session"><span/>{status}</button><div className="divider"/><button className="iconButton" aria-label="About this playground" onClick={()=>setInfo(4)}><CircleHelp/></button></div>
 </div></header>
 <main className="shell">
 {step>=0&&<aside className="tour panel"><span className="stepNumber">{step+1} / {tour.length}</span><div><strong>{tour[step][0]}</strong><p>{tour[step][1]}</p></div><div className="row"><button className="iconButton" aria-label="Previous step" disabled={step===0} onClick={()=>guide(step-1)}><ChevronLeft/></button><button className="smallButton" onClick={()=>guide(step===tour.length-1?-1:step+1)}>{step===tour.length-1?"Finish":"Next"}</button><button className="iconButton" aria-label="Exit walkthrough" onClick={()=>guide(-1)}><X/></button></div></aside>}
 {tab===0?<><div className="pageTitle"><div><h1>Event playground</h1><p>{replay?"Replay a real Java broker run, from the first write to the consumer.":"Send a message through TitanStream and inspect how it’s stored."}</p></div>
 {step===-1&&<button className="outline guideButton" onClick={()=>guide(0)}><CirclePlay/>Guided tour</button>}</div>
 <Flow partition={selected} signal={signal} open={setInfo}/>
 {error&&<div role="alert" className="alert row wrap"><CircleAlert/>{error}{mode==="offline"&&<><button className="smallButton" onClick={()=>setReload(r=>r+1)}>Reconnect</button>{local&&!manualReplay&&<button className="smallButton" onClick={()=>setReplay(true)}>Open recorded run</button>}</>}</div>}
 <div className="workspace">
 <form className={"panel composer "+(step===0||step===1?"spotlight":"")} id="composer" onSubmit={e=>{e.preventDefault();void operate(true)}} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();void operate(true)}}}>
 <div className="cardHeader row spread"><h2><Send/>{replay?"Replay message":"Produce message"}</h2><span className="topic"><Layers3/>orders</span></div>
 <div className="composeBody">
 <div className="inputs"><div><label htmlFor="key">Message key</label><input id="key" value={inputKey} onChange={e=>setKey(e.target.value)} readOnly={replay} disabled={!ready||busy} placeholder="Optional"/></div>
 <div><label htmlFor="partition">Partition</label><div className="select"><select id="partition" value={selected} disabled={busy} onChange={e=>fresh(+e.target.value)}>{partitions.map(p=><option key={p} value={p}>Partition {p}</option>)}</select><ChevronDown/></div></div></div>
 <div className="valueLabel row spread"><label htmlFor="message">Message value</label><span>{size} B</span></div>
 <Editor value={inputValue} setValue={setValue} readOnly={busy||!ready||replay}/>
 {invalid&&ready&&<div className="validation">{keySize>128?"Key must fit in 128 bytes.":size>2048?"Value must fit in 2,048 bytes.":"Enter a message value."}</div>}
 <button className="primary" type="submit" disabled={!ready||busy||invalid}>{busy?<LoaderCircle className="spin"/>:complete?<RotateCcw/>:replay?<Play/>:<Send/>}{complete?"Rewind partition":replay?"Replay publish":"Send message"}</button>
 </div></form>
 <section className={"panel records "+(step===2?"spotlight":"")} id="log">
 <div className="cardHeader row spread"><h2><Database/>Message log</h2><button className="smallButton" disabled={!ready||busy} title={replay?"Replay the recorded fetch":"Read the selected partition from disk"} onClick={()=>void operate(false)}><RefreshCw className={busy?"spin":""}/>{replay?"Replay fetch":"Fetch"}</button></div>
 <div className="partitionTabs">{partitions.map(p=><button disabled={busy} key={p} aria-pressed={selected===p} onClick={()=>fresh(p)}><span className="longLabel">Partition </span><span className="shortLabel">P</span>{p}<span className="count">{logs[p]?.end??"–"}</span></button>)}</div>
 {rows.length===0?<div className="empty">
 <div className="emptyIcon">{mode==="loading"?<LoaderCircle className="spin"/>:mode==="offline"?<CircleAlert/>:<Inbox/>}</div>
 <strong>{mode==="loading"?"Reading the log":mode==="offline"?"Broker unavailable":"No messages yet"}</strong>
 <p>{!ready?"Waiting for a connection.":replay?"Replay a publish to inspect the recorded message.":"Send a message to see it appear here."}</p></div>
 :<div className="results"><div className="filterRow"><input type="search" aria-label="Search this partition" placeholder="Search by key, value or offset" value={filter} onChange={e=>setFilter(e.target.value)}/></div>
 <div className="tableScroll"><div className="tableRow columns"><span>Offset</span><span>Key</span><span>Value</span><span>Time</span></div>
 {visible.map(e=><button key={e.offset} className="tableRow" onClick={()=>setDetail(e)}><span>{e.offset}</span><span>{e.key??"—"}</span><span>{e.value??"null"}</span><span>{new Date(e.timestamp).toLocaleTimeString("en-GB",{hour12:false})}</span><ChevronRight/></button>)}
 {visible.length===0&&<p className="noResult">No matches in partition {selected}.</p>}</div></div>}
 <div className="logFoot row spread" aria-live="polite"><span>{note||("End offset  "+(logs[selected]?.end??"–"))}</span>{last&&<button onClick={()=>{setStep(-1);go(2)}}><CodeXml/>Inspect frame</button>}</div>
 </section>
 </div></>:tab===1?<Architecture recording={recording} open={setInfo}/>:<WireView exchange={last} recording={recording}/>}
 <footer><span>Java 21</span><b>·</b><span>Single node</span><b>·</b><span>Titan Protocol v1</span></footer>
 </main>
 {info!==null&&<Modal title={info<3?nodes[info]:info===3?"Message flow":"About this playground"} close={()=>setInfo(null)}>
 {info<3?<NodeGuide index={info}/>:info===3?<Flow partition={selected} signal={signal} open={setInfo} large/>:<div className="about">
 <p>TitanStream is a single-node event broker built with Java NIO and an append-only partition log.</p>
 <h3>{status}</h3>
 <p>{replay?"This replay uses the exact requests and replies captured from a Java run. Each partition has three recorded publishes of the same example order. Rewinding only changes your position in the recording. No live requests are sent.":"The interview server owns a separate local broker. The playground can publish and read the orders topic. Each partition stores up to 256 messages in this lab, and the records survive a restart."}</p>
 <p>Click a component to see how it works. Open a message row for its full contents, or inspect the bytes in Wire protocol.</p>
 {local&&<button className="outline" onClick={()=>{setInfo(null);if(location.search)history.replaceState(null,"",location.pathname+location.hash);setReplay(!manualReplay);setReload(v=>v+1);go(0)}}>{replay?"Connect to local broker":"Switch to recorded run"}</button>}
 </div>}</Modal>}
 {detail&&<Modal title="Message details" close={()=>setDetail(null)}><RecordDetail entry={detail} partition={selected}/></Modal>}
 </>;
}
