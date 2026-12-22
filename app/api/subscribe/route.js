import {q,isAdmin} from '../../../lib/db.js';
export async function POST(req){
  if(!isAdmin(req)) return Response.json({error:'Unauthorized'},{status:401});
  const id = Number((await req.json().catch(()=>({}))).providerId);
  if(!Number.isInteger(id)||id<1||id>8) return Response.json({error:'providerId must be 1 to 8'},{status:400});
  const [p] = await q('insert into payments(provider_id) values($1) returning id,status',[id]);
  return Response.json(p,{status:201});
}
