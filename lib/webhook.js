import crypto from 'crypto';
import {q,tx} from './db.js';
import {retryPending} from './leads.js';
export const sign = raw => crypto.createHmac('sha256',process.env.WEBHOOK_SECRET).update(raw).digest('hex');
export async function handleWebhook(raw,signature){
  if(!process.env.WEBHOOK_SECRET) return {code:500,outcome:'secret not configured'};
  const a=Buffer.from(sign(raw)), b=Buffer.from(signature||'');
  const log=(c,e,outcome)=>c.query('insert into payment_events(event_id,payment_id,type,outcome) values($1,$2,$3,$4)',[e.eventId,e.paymentId,e.type,outcome]);
  if(a.length!==b.length || !crypto.timingSafeEqual(a,b)){
    await q("insert into payment_events(outcome) values('invalid signature')");
    return {code:401,outcome:'invalid signature'};
  }
  let e; try{ e=JSON.parse(raw); }catch{ return {code:400,outcome:'bad JSON'}; }
  if(!e.eventId || !e.paymentId || !['payment.success','payment.failed'].includes(e.type)) return {code:400,outcome:'bad event'};
  const result = await tx(async c=>{
    await c.query('select pg_advisory_xact_lock(1)');
    const fresh = await c.query('insert into processed_events values($1) on conflict do nothing',[e.eventId]);
    if(!fresh.rowCount){ await log(c,e,'duplicate'); return {code:200,outcome:'duplicate ignored'}; }
    const {rows:[p]} = await c.query('select * from payments where id::text=$1 for update',[e.paymentId]);
    if(!p || p.status!=='pending'){ await log(c,e,'ignored'); return {code:200,outcome:'ignored: payment unknown or already settled'}; }
    const ok = e.type==='payment.success';
    await c.query('update payments set status=$2 where id=$1',[p.id,ok?'paid':'failed']);
    if(ok) await c.query("update providers set subscription='active', used=0, period=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM') where id=$1",[p.provider_id]);
    const outcome = ok?'activated':'payment failed';
    await log(c,e,outcome); return {code:200,outcome};
  });
  if(result.outcome==='activated') await retryPending().catch(console.error);
  return result;
}
