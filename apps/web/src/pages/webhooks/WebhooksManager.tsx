import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

type Endpoint = { id:number; url:string; secret:string; active:boolean; events:string[]; algo?:string; sigHeader?:string; tsHeader?:string; clockSkewSec?:number };

export default function WebhooksManager(){
  const [items,setItems]=useState<Endpoint[]>([]);
  const [loading,setLoading]=useState(true);
  const [form,setForm]=useState<Partial<Endpoint>>({ active:true, events:["publication.created"] });
  const [editing,setEditing]=useState<number|null>(null);

  const load=async()=>{ setLoading(true); const r=await api.get('/webhooks/endpoints'); setItems(r.data.endpoints||[]); setLoading(false); };
  useEffect(()=>{ load(); },[]);

  const save=async(e:any)=>{ e.preventDefault(); if(editing){ await api.put(`/webhooks/endpoints/${editing}`, form); } else { await api.post('/webhooks/endpoints', form); } setForm({ active:true, events:["publication.created"] }); setEditing(null); await load(); };

  const test=async(id:number)=>{ await api.post(`/webhooks/endpoints/${id}/test`); alert('Evento de prueba encolado'); };

  return (
    <DashboardLayout title="Webhooks">
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded shadow p-4">
          <h3 className="font-semibold mb-2">{editing? 'Editar endpoint' : 'Nuevo endpoint'}</h3>
          <form onSubmit={save} className="space-y-2">
            <input className="border rounded w-full px-2 py-1" placeholder="URL" value={form.url||''} onChange={e=>setForm({...form,url:e.target.value})} required />
            <input className="border rounded w-full px-2 py-1" placeholder="Secret" value={form.secret||''} onChange={e=>setForm({...form,secret:e.target.value})} required />
            <div className="flex gap-2 items-center">
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={!!form.active} onChange={e=>setForm({...form,active:e.target.checked})} /> Activo</label>
            </div>
            <div>
              <label className="text-sm">Eventos (coma)</label>
              <input className="border rounded w-full px-2 py-1" placeholder="publication.created,lead.created" value={(form.events||[]).join(',')} onChange={e=>setForm({...form, events: e.target.value.split(',').map(s=>s.trim()).filter(Boolean)})} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input className="border rounded px-2 py-1" placeholder="Algoritmo (sha256)" value={form.algo||'sha256'} onChange={e=>setForm({...form,algo:e.target.value})} />
              <input className="border rounded px-2 py-1" placeholder="Header firma" value={form.sigHeader||'X-Webhook-Signature'} onChange={e=>setForm({...form,sigHeader:e.target.value})} />
              <input className="border rounded px-2 py-1" placeholder="Header timestamp" value={form.tsHeader||'X-Webhook-Timestamp'} onChange={e=>setForm({...form,tsHeader:e.target.value})} />
              <input className="border rounded px-2 py-1" placeholder="Skew (s)" type="number" value={form.clockSkewSec||300} onChange={e=>setForm({...form,clockSkewSec:Number(e.target.value)})} />
            </div>
            <button className="px-3 py-2 rounded bg-blue-600 text-white">{editing?'Guardar cambios':'Crear endpoint'}</button>
          </form>
        </div>
        <div className="bg-white rounded shadow p-4">
          <h3 className="font-semibold mb-2">Endpoints</h3>
          {loading? 'Cargando...' : (
            <ul className="divide-y">
              {items.map(ep=> (
                <li key={ep.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">{ep.url}</div>
                    <div className="text-xs text-gray-500">{ep.active? 'Activo':'Inactivo'} · {ep.events?.join(', ')}</div>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-2 py-1 rounded bg-slate-600 text-white" onClick={()=>{ setEditing(ep.id); setForm(ep); }}>Editar</button>
                    <button className="px-2 py-1 rounded bg-green-600 text-white" onClick={()=>test(ep.id)}>Probar</button>
                    <button className="px-2 py-1 rounded bg-red-600 text-white" onClick={async ()=>{ await api.delete(`/webhooks/endpoints/${ep.id}`); await load(); }}>Eliminar</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="text-right mt-3">
            <a href="/webhooks/events" className="px-3 py-1 rounded bg-slate-700 text-white">Ver eventos</a>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
