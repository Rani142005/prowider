import {q} from '../../../lib/db.js';
export const dynamic='force-dynamic';
export async function GET(req){
  const p = new URL(req.url).searchParams;
  const search = p.get('q')||'', service = Number(p.get('service'))||0;
  const providers = await q(`select p.id,p.name,p.active,p.subscription,
    case when p.period=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM') then 10-p.used else 10 end as remaining,
    (select count(*)::int from assignments where provider_id=p.id) as total,
    (select array_agg(service_id order by service_id) from rules where provider_id=p.id) as services
    from providers p order by id`);
  await Promise.all(providers.map(async v=>{
    const page = Math.max(1,parseInt(p.get('p'+v.id))||1);
    v.leads = await q(`select l.*, a.created_at as received, count(*) over()::int as matches from assignments a join leads l on l.id=a.lead_id
      where a.provider_id=$1 and ($2=0 or l.service_id=$2) and strpos(lower(concat_ws(' ',l.name,l.mobile,l.city,l.description)),lower($3))>0
      order by a.created_at desc,l.id desc limit 5 offset $4`,[v.id,service,search,(page-1)*5]);
  }));
  return Response.json(providers);
}
