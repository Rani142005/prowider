import {q,tx} from './db.js';
const MONTH = "to_char(now() at time zone 'Asia/Kolkata','YYYY-MM')";
const lock = c => c.query('select pg_advisory_xact_lock(1)');

// Caller must hold the lock. Assigns exactly three providers, or none.
async function allocate(c,id,service){
  await c.query(`update providers set used=0, period=${MONTH} where period<>${MONTH}`);
  const {rows} = await c.query('select p.id,p.name,p.active,p.used,r.mandatory from rules r join providers p on p.id=r.provider_id where service_id=$1 order by p.id',[service]);
  const ok = p => p.active && p.used<10;
  const must = rows.filter(p=>p.mandatory), bad = must.filter(p=>!ok(p));
  const {rows:[{cursor}]} = await c.query('select cursor from services where id=$1',[service]);
  const pool = rows.filter(p=>!p.mandatory);
  const rotated = [...pool.filter(p=>p.id>cursor), ...pool.filter(p=>p.id<=cursor)];
  const need = 3-must.length, picked = rotated.filter(ok).slice(0,need);
  const reason = bad.length ? 'Mandatory unavailable: '+bad.map(p=>`${p.name} (${p.active?'quota full':'inactive'})`).join(', ')
    : picked.length<need ? 'Not enough eligible providers' : null;
  if(reason){ await c.query('update leads set reason=$2 where id=$1',[id,reason]); return {id,status:'pending',reason}; }
  const ids = [...must,...picked].map(p=>p.id);
  await c.query('insert into assignments(lead_id,provider_id) select $1,unnest($2::int[])',[id,ids]);
  await c.query('insert into notifications(lead_id,provider_id) select $1,unnest($2::int[])',[id,ids]);
  await c.query('update providers set used=used+1 where id=any($1)',[ids]);
  await c.query('update services set cursor=$2 where id=$1',[service,picked.at(-1).id]);
  await c.query("update leads set status='allocated', reason=null where id=$1",[id]);
  return {id,status:'allocated',providers:ids};
}

// Email is simulated. A claim that is older than a minute can be retried.
export async function notify(){
  const rows = await q("update notifications set status='sending:'||extract(epoch from now())::bigint, attempts=attempts+1 where status in('pending','failed') or (status like 'sending:%' and split_part(status,':',2)::bigint < extract(epoch from now())-60) returning lead_id,provider_id");
  const fail = (await q("select value from settings where key='fail_email'"))[0]?.value==='1';
  for(const n of rows) await q('update notifications set status=$3,error=$4 where lead_id=$1 and provider_id=$2',
    [n.lead_id,n.provider_id,fail?'failed':'sent',fail?'Simulated email failure':null]);
  return {attempted:rows.length, result:fail?'failed':'sent'};
}

export async function createLead(b){
  const [name,mobile,city,description] = ['name','mobile','city','description'].map(k=>String(b?.[k]??'').trim());
  const service = Number(b?.service);
  if(!name || !city || !description || !/^\d{10}$/.test(mobile) || ![1,2,3].includes(service) || description.length>1000 || name.length>100 || city.length>100)
    return {code:400,error:'Fill in every field and enter a 10-digit mobile number.'};
  let result;
  try {
    result = await tx(async c=>{
      await lock(c);
      const {rows:[l]} = await c.query('insert into leads(name,mobile,city,service_id,description) values($1,$2,$3,$4,$5) returning id',[name,mobile,city,service,description]);
      return allocate(c,l.id,service);
    });
  } catch(e){
    if(e.code==='23505') return {code:409,error:'This mobile number already has an enquiry for this service.'};
    throw e;
  }
  await notify().catch(console.error); // never loses the saved lead
  return {code:201,...result};
}

export async function retryPending(){
  const out=[];
  for(const l of await q("select id,service_id from leads where status='pending' order by id"))
    out.push(await tx(async c=>{
      await lock(c);
      const {rows} = await c.query("select 1 from leads where id=$1 and status='pending'",[l.id]);
      return rows.length ? allocate(c,l.id,l.service_id) : {id:l.id,status:'already handled'};
    }));
  await notify();
  return out;
}
