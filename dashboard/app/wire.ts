export type Entry = {offset:number; timestamp:number; key:string|null; value:string|null};
export type Part = {name:string; value:string; from:number; to:number; why:string};
export type Packet = {raw: Uint8Array; fields:Part[]};
export type Exchange = {
  op:"PRODUCE"|"FETCH"; partition:number; request:Packet; response:Packet;
  entries:Entry[]; end:number; key:string|null; value:string|null;
};
export type Recording = {steps:Exchange[][]; recovered:Exchange[]};
const decoder = new TextDecoder("utf-8",{fatal:true});
export const encoder = new TextEncoder();
export const partitions = [0,1,2];
export const hex = (bytes:Uint8Array) => Array.from(bytes, n=>n.toString(16).padStart(2,"0")).join(" ");

class Reader {
  at=0;
  fields:Part[]=[];
  view:DataView;
  constructor(readonly raw:Uint8Array){
    this.view=new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  take(n:number) {
    if(n<0||n>this.raw.length-this.at) throw Error("Incomplete Titan frame.");
    const from=this.at; this.at+=n;
    return this.raw.subarray(from,this.at);
  }
  int(width:number) {
    const start=this.at;
    this.take(width);
    if(width===1) return this.view.getUint8(start);
    if(width===2) return this.view.getUint16(start);
    if(width===4) return this.view.getInt32(start);
    const value=Number(this.view.getBigInt64(start));
    if (!Number.isSafeInteger(value)) throw Error("Integer outside browser range.");
    return value;
  }
  field(name:string,n:number,why:string) {
    const from=this.at, v=this.int(n);
    this.fields.push({from,to:this.at,name,value:String(v),why}); return v;
  }
  text(name:string, n:number,why:string){
    const from=this.at,len=this.int(n);
    const v=len===-1?null:decoder.decode(this.take(len));
    this.fields.push({from,to:this.at,name,value:v??"null",why});return v;
  }
  packet(){
    if(this.at!==this.raw.length) throw Error("Unexpected trailing frame data.");
    return {raw:this.raw,fields:this.fields};
  }
  frame(){
    const len=this.view.getInt32(this.at);
    if(len<7||len>1048576) throw Error("Invalid frame length.");
    const frame=new Reader(this.take(len+4));
    frame.field("Length",4,"Bytes after this four-byte prefix. The server rejects frames above 1 MiB.");
    if(frame.field("Version",2,"Both ends speak version 1 of Titan Protocol.")!==1) throw Error("Unknown Titan Protocol version.");
    const op=frame.field("Operation",1,"Operation 2 appends a message. Operation 3 reads from a partition.");
    const id=frame.field("Correlation ID",4,"The response echoes this ID so the client can match it to its request.");
    return {frame,op,id};
  }
  exchange():Exchange {
    const {frame:q,op,id}=this.frame();
    const {frame:r,op:responseOp,id:responseId}=this.frame();
    if(op!==responseOp||id!==responseId||![2,3].includes(op)) throw Error("Mismatched Titan frames.");
    if(r.field("Status",2,"A zero status means the operation succeeded.")!==0) throw Error("Broker rejected this request.");
    const topic=q.text("Topic",2,"A two-byte length followed by the UTF-8 topic name.");
    const partition=q.field("Partition",4,"The producer selects one ordered log within this topic.");
    if(topic!=="orders"||!partitions.includes(partition)) throw Error("Unexpected interview topic.");
    const keyHelp="A four-byte byte count and the key in UTF-8. A length of −1 encodes a null key.";
    const valueHelp="A four-byte length and the message bytes. The broker treats the value as opaque data.";
    const entries:Entry[]=[];let end=0,key=null,value=null;
    if(op===2){
      key=q.text("Key",4,keyHelp);value=q.text("Value",4,valueHelp);
      end=r.field("Offset",8,"The assigned position within this partition, returned after the local file is forced.")+1;
    }else{
      q.field("Start offset",8,"Inclusive position at which to start reading.");
      q.field("Limit",4,"Maximum number of records requested by the interview client.");
      end=r.field("End offset",8,"The next position to be assigned in this partition.");
      const count=r.field("Count",4,"Number of records present in this response.");
      if(count<0||count>256||count!==end)throw Error("Incomplete interview log.");
      for(let i=0;i<count;i++){
        const offset=r.field("Offset "+i,8,"Positions start at zero and increase within each partition.");
        if(offset!==i) throw Error("Non-contiguous offsets.");
        entries.push({offset,timestamp:r.field("Timestamp "+i,8,"Unix time in milliseconds recorded at append."),
          key:r.text("Key "+i,4,keyHelp),value:r.text("Value "+i,4,valueHelp)});
      }
    }
    return {op:op===2?"PRODUCE":"FETCH",partition,request:q.packet(),response:r.packet(),entries,end,key,value};
  }
}

export async function readRecording():Promise<Recording>{
  const embedded=document.getElementById("recording")?.textContent;
  const bytes=embedded?Uint8Array.from(atob(embedded),c=>c.charCodeAt(0)):await fetch("/orders.bin").then(async res=>{
    if(!res.ok) throw Error("The Java recording could not be loaded.");
    return new Uint8Array(await res.arrayBuffer());
  });
  const source=new Reader(bytes);
  const steps=partitions.map(p=>Array.from({length:7},(_,step)=>{
    const frame=source.exchange();
    if(frame.partition!==p||frame.op!==(step%2?"PRODUCE":"FETCH")||frame.end!==Math.ceil(step/2))
      throw Error("Unexpected recording order.");
    return frame;
  }));
  const recovered=partitions.map(p=>{
    const pair=source.exchange();
    if(pair.op!=="FETCH"||pair.partition!==p||JSON.stringify(pair.entries)!==JSON.stringify(steps[p][6].entries))
      throw Error("Log contents changed after restart.");
    return pair;
  });
  source.packet();
  return {steps,recovered};
}

export async function live(partition:number,input?:{key:string;value:string}){
  const op=input?"produce":"fetch";
  let body:Uint8Array<ArrayBuffer>|undefined;
  if(input){
    const k=encoder.encode(input.key),v=encoder.encode(input.value);
    body=new Uint8Array(2+k.length+v.length);
    new DataView(body.buffer).setUint16(0,k.length);
    body.set(k,2);body.set(v,k.length+2);
  }
  const res=await fetch("/api/"+op+"/"+partition,{method:"POST",headers:{"X-Titan-Lab":"1"},body,signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error(res.status===404?"Start the local Java interview server to use live mode.":(await res.text()).slice(0,160));
  const reader=new Reader(new Uint8Array(await res.arrayBuffer()));
  const pair=reader.exchange();reader.packet();
  if(pair.partition!==partition||pair.op!==op.toUpperCase()) throw Error("Unexpected broker response.");
  return pair;
}
