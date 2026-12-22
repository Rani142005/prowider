'use client';
import {useState} from 'react';
export default function Page(){
  const [msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
  async function send(e){
    e.preventDefault(); const form=e.currentTarget; setBusy(true); setMsg('');
    try{
      const r=await fetch('/api/leads',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      const d=await r.json();
      if(r.ok){form.reset();setMsg('Your enquiry has been received.');} else setMsg(d.error);
    }catch{setMsg('Could not send. Check your connection and try again.');}
    setBusy(false);
  }
  return <><h1>Request a service</h1><form onSubmit={send}>
    <input name="name" placeholder="Your name" required/>
    <input name="mobile" placeholder="10-digit mobile number" pattern="[0-9]{10}" required/>
    <input name="city" placeholder="City" required/>
    <select name="service" required>{[1,2,3].map(i=><option key={i} value={i}>Service {i}</option>)}</select>
    <textarea name="description" placeholder="What do you need?" maxLength="1000" required/>
    <button disabled={busy}>Send enquiry</button></form><p role="status">{msg}</p></>;
}
