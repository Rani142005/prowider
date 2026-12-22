'use client';
import {useState} from 'react';
const buttons=[['Generate test lead','generate',1],['10 leads at once','generate',10],['20 leads at once','generate',20],['Successful payment','success'],['Failed payment','failed'],['Duplicate webhook','duplicate'],['Invalid signature','invalid'],['Quotas, pending and history','status'],['Retry failed work','retry'],['Toggle email failure','toggleEmail'],['Toggle provider active','toggleActive']];
export default function Page(){
  const [key,setKey]=useState(''),[providerId,setP]=useState(1),[out,setOut]=useState(''),[busy,setBusy]=useState(false);
  async function run(action,count){
    setBusy(true);
    try{
      const r=await fetch('/api/admin',{method:'POST',headers:{'x-admin-key':key},body:JSON.stringify({action,count,providerId})});
      setOut(JSON.stringify(await r.json(),null,2));
    }catch{setOut('Request failed. Check the server logs.');}
    setBusy(false);
  }
  return <><h1>Test tools</h1>
    <input type="password" placeholder="Admin key" value={key} onChange={e=>setKey(e.target.value)}/>
    <select value={providerId} onChange={e=>setP(+e.target.value)}>{[1,2,3,4,5,6,7,8].map(i=><option key={i} value={i}>Provider {i}</option>)}</select>
    <div>{buttons.map(([t,a,n])=><button key={t} disabled={busy} onClick={()=>run(a,n)}>{t}</button>)}</div>
    <pre role="status">{out}</pre></>;
}
