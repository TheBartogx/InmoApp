import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

type Incident = { id:number; status:string; severity:string; type:string; title:string; description?:string; companyId?:number|null; assignedToId?:number|null; createdAt:string };

export default function IncidentsBoard(){
  const [items,setItems]=useState<Incident[]>([]);
  const [loading,setLoading]=useState(true);
  const [status,setStatus]=useState('');
  const [severity,setSeverity]=useState('');
  const [type,setType]=useState('');
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState(50);
  const [total,setTotal]=useState(0);

  const [form,setForm]=useState<Partial<Incident>>({ severity:'low', type:'other' as any });

  const load=async()=>{ setLoading(true); const r=await api.get('/incidents', { params: { status: status||undefined, severity: severity||undefined, type: type||undefined, page, pageSize } }); setItems(r.data.incidents||[]); setTotal(r.data.meta?.total||0); setLoading(false); };
  useEffect(()=>{ load(); },[]);

  const create=async(e:any)=>{ e.preventDefault(); await api.post('/incidents', form); setForm({ severity:'low', type:'publication' as any }); await load(); };
  const update=async(id:number, patch:any)=>{ await api.put(`/incidents/${id}`, patch); await load(); };

  return (
    <DashboardLayout title="Incidencias">
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white rounded shadow p-4">
          <h3 className="font-semibold mb-2">Nueva incidencia</h3>
          <form onSubmit={create} className="space-y-2">
            <select className="border rounded w-full px-2 py-1" value={form.type as any || ''} onChange={e=>setForm({...form, type:e.target.value as any})}>
              <option value="publication">Publicación</option>
              <option value="integration">Integración</option>
              <option value="api">API</option>
              <option value="other">Otro</option>
            </select>
            <select className="border rounded w-full px-2 py-1" value={form.severity as any || ''} onChange={e=>setForm({...form, severity:e.target.value as any})}>
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
            <input className="border rounded w-full px-2 py-1" placeholder="Título" value={form.title||''} onChange={e=>setForm({...form, title:e.target.value})} />
            <textarea className="border rounded w-full px-2 py-1" placeholder="Descripción" value={form.description||''} onChange={e=>setForm({...form, description:e.target.value})} />
            <button className="px-3 py-2 rounded bg-blue-600 text-white">Crear</button>
          </form>
        </div>
        <div className="bg-white rounded shadow p-4 md:col-span-2">
          <div className="flex gap-2 items-center mb-3">
            <select className="border rounded px-2 py-1" value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="">Estado</option>
              <option value="open">Abiertas</option>
              <option value="in_progress">En progreso</option>
              <option value="resolved">Resueltas</option>
              <option value="closed">Cerradas</option>
            </select>
            <select className="border rounded px-2 py-1" value={severity} onChange={e=>setSeverity(e.target.value)}>
              <option value="">Severidad</option>
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
            <select className="border rounded px-2 py-1" value={type} onChange={e=>setType(e.target.value)}>
              <option value="">Tipo</option>
              <option value="publication">Publicación</option>
              <option value="integration">Integración</option>
              <option value="api">API</option>
              <option value="other">Otro</option>
            </select>
            <button className="px-3 py-1 rounded bg-gray-200" onClick={()=>{ setPage(1); load(); }}>Filtrar</button>
            <div className="ml-auto flex items-center gap-2">
              <button className="px-3 py-1 rounded bg-gray-200" disabled={page<=1} onClick={()=>{ setPage(p=>p-1); setTimeout(load,0); }}>Anterior</button>
              <span className="text-sm">Página {page} / {Math.max(1, Math.ceil(total/pageSize))}</span>
              <button className="px-3 py-1 rounded bg-gray-200" disabled={page>=Math.ceil(total/pageSize)} onClick={()=>{ setPage(p=>p+1); setTimeout(load,0); }}>Siguiente</button>
            </div>
          </div>
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left px-3 py-2">ID</th>
                <th className="text-left px-3 py-2">Estado</th>
                <th className="text-left px-3 py-2">Severidad</th>
                <th className="text-left px-3 py-2">Tipo</th>
                <th className="text-left px-3 py-2">Título</th>
                <th className="text-right px-3 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map(inc => (
                <tr key={inc.id} className="border-b">
                  <td className="px-3 py-2">{inc.id}</td>
                  <td className="px-3 py-2">{inc.status}</td>
                  <td className="px-3 py-2">{inc.severity}</td>
                  <td className="px-3 py-2">{inc.type}</td>
                  <td className="px-3 py-2">{inc.title}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex items-center gap-2 justify-end">
                      <button className="px-2 py-1 rounded bg-yellow-600 text-white" onClick={()=>update(inc.id, { status: 'in_progress' })}>En progreso</button>
                      <button className="px-2 py-1 rounded bg-green-600 text-white" onClick={()=>update(inc.id, { status: 'resolved' })}>Resolver</button>
                      <button className="px-2 py-1 rounded bg-gray-600 text-white" onClick={()=>update(inc.id, { status: 'closed' })}>Cerrar</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}

