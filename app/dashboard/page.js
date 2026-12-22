'use client';
import {useEffect,useState} from 'react';
export default function Page(){
  const [data,setData]=useState(null),[search,setSearch]=useState(''),[service,setService]=useState(''),[pages,setPages]=useState({}),[err,setErr]=useState('');
  useEffect(()=>{
    let live=true,timer;
    async function load(){
      try{
        const r=await fetch('/api/dashboard?'+new URLSearchParams({q:search,service,...pages}),{cache:'no-store'});
        if(!r.ok) throw 0; const d=await r.json(); if(live){setData(d);setErr('');}
      }catch{ if(live) setErr('Could not refresh. Retrying.'); }
      if(live) timer=setTimeout(load,2000);
    }
    load(); return ()=>{live=false;clearTimeout(timer)};
  },[search,service,pages]);
  return <><h1>Provider dashboard</h1>
    <input placeholder="Search leads" value={search} onChange={e=>{setSearch(e.target.value);setPages({})}}/>
    <select value={service} onChange={e=>{setService(e.target.value);setPages({})}}><option value="">All services</option>{[1,2,3].map(i=><option key={i} value={i}>Service {i}</option>)}</select>
    <p role="status">{err||(!data&&'Loading…')}</p>
    <div className="grid">{data?.map(p=>{const k='p'+p.id,n=pages[k]||1,matches=p.leads[0]?.matches||0;return <section key={p.id}>
      <h2>{p.name}{!p.active&&' (inactive)'}</h2>
      <p>Services {p.services.join(', ')}. Quota 10, remaining {p.remaining}, total received {p.total}. Subscription: {p.subscription}.</p>
      {!p.leads.length&&<p>No leads to show.</p>}
      <ul>{p.leads.map(l=><li key={l.id}><b>{l.name}</b>, {l.mobile}, {l.city}, Service {l.service_id}<br/>{l.description}<br/><small>{new Date(l.received).toLocaleString()}</small></li>)}</ul>
      <button disabled={n<2} onClick={()=>setPages({...pages,[k]:n-1})}>Previous</button>
      <button disabled={n*5>=matches} onClick={()=>setPages({...pages,[k]:n+1})}>Next</button>
    </section>})}</div></>;
}
