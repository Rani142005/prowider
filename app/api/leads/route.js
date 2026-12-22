import {createLead} from '../../../lib/leads.js';
export async function POST(req){
  const {code,...body} = await createLead(await req.json().catch(()=>null));
  return Response.json(body,{status:code});
}
