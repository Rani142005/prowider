import {handleWebhook} from '../../../../lib/webhook.js';
export async function POST(req){
  const {code,...body} = await handleWebhook(await req.text(), req.headers.get('x-signature'));
  return Response.json(body,{status:code});
}
