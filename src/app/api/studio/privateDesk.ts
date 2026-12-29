import {z} from "zod";
import {randomUUID} from "node:crypto";
import {pool,channel,deny} from "@/lib/studio";
import {hash,packet,withCards,readCards} from "./cards";
import {options,privateDraft} from "./research";

const binding={id:z.uuid(),revision:z.string().regex(/^[a-f0-9]{64}$/)};
const request=z.union([
  z.strictObject({action:z.literal("researchReceipt"),id:z.uuid(),payloadHash:z.string().regex(/^[0-9a-f]{64}$/)}),
  z.strictObject({action:z.literal("attach"),packet}),
  z.strictObject({action:z.literal("list")}),
  z.strictObject({action:z.literal("explain"),...binding,reason:z.enum(["no-match","no-new-shots","editorial","technical","accounting"])}),
  z.strictObject({action:z.enum(["claim","verify","hold","qc"]),...binding}),
]);
const ok=(x:object)=>Response.json({ownerVersion:1,...x},{headers:{"Cache-Control":"private, no-store"}});

// Re-bind to the exact completed source, including at final QC. No submitted facts trusted here.
export async function bound(db:import("pg").PoolClient,id:string,revision:string) {
 const row=(await db.query("select * from studio_jobs where channel=$1 and id=$2 and kind='research-film' for update",[channel,id])).rows[0];
 if(!row)return;
 try {
  const stored=JSON.parse(row.payload);
  if(!z.uuid().safeParse(stored.researchId).success)return;
  const parent=(await db.query(withCards+" and j.id=$2 for update of j",[channel,stored.researchId])).rows[0];
  const story=parent && options(parent)?.find(s=>s.revision===revision);
  if(!story)return;
  const expected=privateDraft(channel,story);
  if(expected.id===id && expected.payload===row.payload)return {row,story};
 } catch {return;}
}
// Called only after the existing sync bearer check. Never return legacy queue data on this path.
export async function operate(raw:unknown){
 const parsed=request.safeParse(raw);
 if(!parsed.success)return deny();
 const op=parsed.data;
 if(op.action==="researchReceipt"){
   // One consistent owner-scoped read. No job acknowledgement, history update or queue scan.
   const sql="select j.id,j.status,j.kind,j.message,j.payload,c.settings->'paused' as paused,"+
     "(select e.payload from studio_jobs e where e.channel=j.channel and e.kind='research-evidence'"+
     " and e.status='sealed' and e.message=j.id::text) as cards"+
     " from studio_jobs j join studio_channel c on c.id=j.channel"+
     " where j.channel=$1 and j.id=$2 and j.kind='research'";
   const row=(await pool().query(sql,[channel,op.id])).rows[0];
   if(!row || typeof row.payload!=="string" || hash(row.payload)!==op.payloadHash ||
      !["received","running","completed","failed"].includes(row.status))return deny();
   const receipt=row.status==="completed" && typeof row.message==="string";
   const cards=receipt && row.cards ? readCards(row) : undefined;
   return ok({account:channel,id:row.id,payloadHash:op.payloadHash,status:row.status,paused:row.paused!==false,
     answerHash:receipt?hash(row.message):null,revisions:cards?.map(c=>c.revision)??[]});
 }
 const db=await pool().connect();
 try{
  await db.query("BEGIN");
  const channelRow=(await db.query("select settings from studio_channel where id=$1 for update",[channel])).rows[0];
  if(!channelRow)return deny();
  if(op.action==="attach"){
   const p=op.packet;
   const row=(await db.query(withCards+" and j.id=$2 for update of j",[channel,p.researchId])).rows[0];
   if(!row || row.status!=="completed" || row.kind!=="research" || hash(row.message)!==p.answerHash ||
      !/^1\. .+? 2\. .+? 3\. .+$/.test(row.message) || / 4\. /.test(row.message))return deny();
   const payload=JSON.stringify(p);
   if(row.cards===payload)return ok({sealed:true});
   if(options(row)||row.cards||p.checkedOn!==new Date().toISOString().slice(0,10))return deny();
   await db.query("insert into studio_jobs(id,channel,kind,payload,status,message) values($1,$2,'research-evidence',$3,'sealed',$4)",[randomUUID(),channel,payload,p.researchId]);
   await db.query("COMMIT");
   return ok({sealed:true});
  }
  if(op.action==="list"){
    const jobs=(await db.query("select id,status,payload from studio_jobs where channel=$1 and kind='research-film' and status in ('private-requested','private-working') order by updated limit 20",[channel])).rows;
    return ok({paused:!!channelRow.settings.paused,jobs:jobs.map(j=>({id:j.id,status:j.status,story:JSON.parse(j.payload)}))});
  }
  if(channelRow.settings.paused && op.action!=="hold")return deny();
  const match=await bound(db,op.id,op.revision);
  if(op.action==="explain"){
    if(!match || match.row.status!=="private-held" || (match.row.message && match.row.message!==op.reason))return deny();
    if(!match.row.message)
      await db.query("update studio_jobs set message=$1 where channel=$2 and id=$3 and status='private-held'",[op.reason,channel,op.id]);
    await db.query("COMMIT");
    return ok({explained:true});
  }
  if(!match || match.row.status!==(op.action==="claim"?"private-requested":"private-working"))return deny();
  if(op.action==="verify")return ok({verified:true,story:match.story});
  const state=op.action==="claim"?"private-working":op.action==="qc"?"private-qc":"private-held";
  await db.query("update studio_jobs set status=$1,updated=now() where id=$2 and channel=$3",[state,op.id,channel]);
  await db.query("COMMIT");
  return ok({state,story:match.story});
 }finally{await db.query("ROLLBACK").catch(()=>{});db.release();}
}
