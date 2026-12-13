import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Check, Copy, FileCode2, X, Braces, ChevronRight, ShieldCheck, HardDrive, Cable, Clock3, Layers3, Network } from "lucide-react";
import {type Entry,type Exchange,hex,type Recording} from "../app/wire";
import {Machine, nodes} from "./Machine";
export const guides=[
 {title:"Producer",desc:"One request, one partition",file:"TitanClient.java",method:"send",text:"The client encodes the topic, partition, key and value into a binary PRODUCE request. The partition is explicit here. Two messages with the same key can land in different partitions if you choose different destinations.",detail:"The client checks the correlation ID and operation on the reply. A lost reply leaves the write outcome unknown. Retrying can produce a duplicate."},
 {title:"Broker",desc:"An append-only log on disk",file:"PartitionLog.java",method:"append",text:"A Java NIO selector assembles the frame. A bounded pool handles the request off the event loop. The broker selects the partition and writes the next offset, timestamp, key, value and CRC32C to a segment.",detail:"FileChannel.force(true) completes before the producer gets its offset. This is local durability on one broker. It cannot protect against losing the disk."},
 {title:"Consumer",desc:"Read by position",file:"TitanClient.java",method:"fetch",text:"A FETCH request carries the partition, starting offset and maximum count. The broker scans its segments, validates checksums and returns records with the next available offset.",detail:"Reads do not delete records or move a shared cursor. Another client can fetch the same positions. Consumer groups and committed offsets are outside this build."},
];
export function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[]);
 return <dialog ref={ref} aria-labelledby="modal-heading" onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="modalInner"><div className="row spread"><h2 id="modal-heading">{title}</h2><button className="iconButton" aria-label="Close dialog" onClick={close}><X/></button></div>{children}</div>
 </dialog>
}
export function CopyButton({text,label}:{text:string;label:string}){
 const [status,set]=useState("");
 async function copy(){
  try{await navigator.clipboard.writeText(text);set("Copied")}catch{set("Copy unavailable")}
  window.setTimeout(()=>set(""),2000);
 }
 return <button className="copy smallButton" onClick={copy} title={label} aria-label={label}>{status==="Copied"?<Check/>:<Copy/>}<span aria-live="polite">{status||label}</span></button>;
}
export function NodeGuide({index}:{index:number}){
 const g=guides[index];
 return <div className="nodeDetails"><div className="nodeIntro"><Machine index={index}/><div><h3>{g.desc}</h3><code>{g.file} · {g.method}()</code></div></div><p>{g.text}</p><p>{g.detail}</p></div>
}
export function RecordDetail({entry,partition}:{entry:Entry;partition:number}){
 let json=false, value=entry.value??"null";
 try{value=JSON.stringify(JSON.parse(value),null,2);json=true;} catch{}
 const [format,setFormat]=useState(json);
 return <div className="recordDetail"><dl>{Object.entries({Topic:"orders",Partition:partition,Offset:entry.offset,Key:entry.key??"No key",Timestamp:new Date(entry.timestamp).toISOString()}).map(([k,v])=><div className="row spread" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><div className="row spread"><h3>Value</h3><div className="row">{json&&<button className="smallButton" onClick={()=>setFormat(v=>!v)}>{format?"Raw":"Format JSON"}</button>}<CopyButton label="Copy" text={entry.value??""}/></div></div><pre>{format?value:entry.value??"null"}</pre></div>;
}
export function Architecture({recording,open}:{recording:Recording|null;open:(index:number)=>void}){
 const [p,select]=useState(0);
 const before=recording?.steps[p][6],after=recording?.recovered[p];
 const match=before&&after&&hex(before.response.raw)===hex(after.response.raw);
 return <>
 <div className="pageTitle"><div><h1>Broker architecture</h1><p>Follow a single write through the Java implementation.</p></div></div>
 <div className="architecture">{guides.map((node,i)=><button key={i} onClick={()=>open(i)} className="panel archNode"><Machine index={i}/><h2>{node.title}<ChevronRight/></h2><p>{node.desc}</p><code>{node.file}</code></button>)}</div>
 <div className="archLower"><section className="panel sectionBody"><h2><HardDrive/>Restart check</h2><p>These are recorded FETCH responses from an isolated Java run. The broker closed, reopened the same log directory, then fetched each partition again.</p>
 <div className="segmented">{[0,1,2].map(i=><button key={i} aria-pressed={p===i} onClick={()=>select(i)}>P{i}</button>)}</div>
 {before&&after?<><div className="restartGrid">{[before,after].map((ex,j)=><div key={j}><h3>{j?"After restart":"Before restart"}</h3>{ex.entries.map(e=><div className="row spread compareLine" key={e.offset}><code>#{e.offset}</code><code>{e.key}</code></div>)}</div>)}</div>
 <p className="verified"><ShieldCheck/>{match? "All "+before.response.raw.length+" response bytes match.":"The two responses differ."}</p></>:<p>Restart recording unavailable.</p>}</section>
 <section className="panel sectionBody limits"><h2><BookOpen/>Design trade-offs</h2>
 {[
 ["Why use a selector?","A single reactor handles partial socket reads and writes. Disk work runs on two to four workers with a queue of 128. Excess requests are disconnected. Each socket has one request in flight."],
 ["What does an acknowledgement guarantee?","The complete record has been written and the local file forced. There is no replica quorum or producer deduplication. Losing the acknowledgement can lead to duplicate retries."],
 ["What happens to a torn write?","Startup checks record boundaries, consecutive offsets and CRC32C. An incomplete tail in the final segment is truncated. Corruption or a partial record in a sealed segment stops startup."],
 ["Where does throughput hit a limit?","The broker currently serializes requests under one lock. Fetch scans segments, and each append forces the file. Separate partition locks, sparse indexes and measured group commits are natural next steps."],
 ["Is this a distributed cluster?","This build has one Java broker and an independent ordered log per partition. Replication, controller consensus, transactions and group coordination are future work. Titan Protocol is specific to this project."]
 ].map(([q,a],i)=><details key={q} open={i===0}><summary>{q}<ChevronRight/></summary><p>{a}</p></details>)}</section></div>
 </>
}
export function WireView({exchange,recording}:{exchange:Exchange|null;recording:Recording|null}){
 const [sample,setSample]=useState(exchange?"current":"produce");
 const [reply,setReply]=useState(false);
 const [field,select]=useState(0);
 const ex=(sample==="current"?exchange:recording?.steps[0][sample==="produce"?1:2]);
 const packet=reply?ex?.response:ex?.request;
 const selected=packet?.fields[field];
 return <>
 <div className="pageTitle"><div><h1>Wire protocol</h1><p>Select a field to inspect its bytes in a real Titan Protocol v1 frame.</p></div></div>
 <section className="panel protocolPanel">
 <div className="row spread wrap"><div className="row wrap tabGroup">
 {[[ "current","Last operation"],["produce","Recorded PRODUCE"],["fetch","Recorded FETCH"]].map(([key,label])=><button key={key} disabled={key==="current"?!exchange:!recording} aria-pressed={sample===key} onClick={()=>{setSample(key);select(0);setReply(false)}}>{label}</button>)}
 </div>
 <div className="segmented">{["Request","Response"].map((label,i)=><button key={i} onClick={()=>{setReply(!!i);select(0)}} aria-pressed={reply===!!i}>{label}</button>)}</div></div>
 {ex&&packet&&selected?<div className="wireGrid"><div className="fieldList">
 <h2><Cable/>{ex.op} <span className="mono muted">orders / P{ex.partition}</span></h2>
 {packet.fields.map((f,i)=><button key={i} onClick={()=>select(i)} aria-pressed={field===i}><span>{f.name}</span><code>{f.value}</code></button>)}
 </div><div className="packet">
 <div className="row spread"><h2><Braces/>{packet.raw.length} bytes</h2><CopyButton text={hex(packet.raw)} label="Copy hex"/></div>
 <div className="hex">{packet.fields.map((f,i)=><button key={i} title={f.name} aria-label={"Inspect "+f.name} onClick={()=>select(i)} aria-pressed={field===i}>{hex(packet.raw.subarray(f.from,f.to))}</button>)}</div>
 <div className="fieldDesc"><h3>{selected.name}<code>{selected.to-selected.from} B</code></h3><p>{selected.why}</p><pre>{selected.value}</pre></div>
 </div></div>:<p>Choose an available capture or fetch a partition in the playground.</p>}
 </section><p className="footnote">All multibyte integers use big-endian order. TitanStream uses its own TCP protocol.</p></>
}
