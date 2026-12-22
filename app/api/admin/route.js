import crypto from 'crypto';
import {q,isAdmin} from '../../../lib/db.js';
import {createLead,retryPending,notify} from '../../../lib/leads.js';
import {sign,handleWebhook} from '../../../lib/webhook.js';
export async function POST(req){
  if(!isAdmin(req)) return Response.json({error:'Wrong admin key'},{status:401});
  const {action,count,providerId,service} = await req.json();
  let out;
  if(action==='generate') out = await Promise.all(Array.from({length:Math.min(count,20)},()=>createLead({
    name:'Test User', mobile:'9'+String(crypto.randomInt(1e9)).padStart(9,'0'), city:'Pune', description:'Test enquiry',
    service:service||crypto.randomInt(1,4)})));
  else if(['success','failed','duplicate','invalid'].includes(action)){
    const [p] = await q('insert into payments(provider_id) values($1) returning id',[providerId]);
    const raw = JSON.stringify({eventId:crypto.randomUUID(),paymentId:p.id,type:action==='failed'?'payment.failed':'payment.success'});
    out = [await handleWebhook(raw, action==='invalid'?'bad':sign(raw))];
    if(action==='duplicate') out.push(...await Promise.all([1,2,3].map(()=>handleWebhook(raw,sign(raw)))));
  }
  else if(action==='toggleActive') out = await q('update providers set active=not active where id=$1 returning name,active',[providerId]);
  else if(action==='toggleEmail') out = await q("insert into settings values('fail_email','1') on conflict(key) do update set value=case settings.value when '1' then '0' else '1' end returning value as email_failing");
  else if(action==='retry') out = {allocations:await retryPending(), notifications:await notify()};
  else if(action==='status') out = {
    quotas:await q("select id,active,subscription,case when period=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM') then used else 0 end as used from providers order by id"),
    pending:await q("select id,service_id,reason from leads where status='pending'"),
    failedNotifications:await q("select * from notifications where status<>'sent'"),
    paymentEvents:await q('select * from payment_events order by id desc limit 10')};
  else return Response.json({error:'Unknown action'},{status:400});
  return Response.json(out);
}
