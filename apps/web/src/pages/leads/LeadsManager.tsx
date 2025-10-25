import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

type Lead = { id:number; publicationId:number; name:string; email?:string; phone?:string; status:string; assigneeId?:number|null; createdAt:string };

export default function LeadsManager(){
  const [items,setItems]=useState<Lead[]>([]);
  const [loading,setLoading]=useState(true);
  const [assign,setAssign]=useState<Record<number,string>>({});
  const [status,setStatus]=useState('');
  const [publicationId,setPublicationId]=useState('');
  const [assigneeFilter,setAssigneeFilter]=useState('');
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState(50);
  const [total,setTotal]=useState(0);
  const [users,setUsers]=useState<any[]>([]);

  const load=async()=>{ setLoading(true); const r=await api.get('/leads', { params: { status: status||undefined, publicationId: publicationId||undefined, assigneeId: assigneeFilter||undefined, page, pageSize } }); setItems(r.data.leads||[]); setTotal(r.data.meta?.total||0); setLoading(false); };
  useEffect(()=>{ load(); (async()=>{ try{ const u=await api.get('/users/visible'); setUsers(u.data.visibleUsers||[]);}catch{} })(); },[]);

  const doAssign=async(id:number)=>{ const aid = Number(assign[id]); if(!aid) return; await api.put(`/leads/${id}/assign`, { assigneeId: aid }); await load(); };
  const doSetStatus=async(id:number,s:string)=>{ await api.post(`/leads/${id}/close`, { status: s }); await load(); };

  return (
    <DashboardLayout title="Leads">
      <div className="bg-white rounded shadow p-4 mb-4 flex gap-2 items-center flex-wrap">
        <select className="border rounded px-2 py-1" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">Todos</option>
          <option value="new">Nuevos</option>
          <option value="in_progress">En gestión</option>
          <option value="closed">Cerrados</option>
        </select>
        <input className="border rounded px-2 py-1" placeholder="Publicación ID" value={publicationId} onChange={e=>setPublicationId(e.target.value)} />
        <input className="border rounded px-2 py-1" placeholder="Asignado ID" value={assigneeFilter} onChange={e=>setAssigneeFilter(e.target.value)} />
        <button className="px-3 py-1 rounded bg-gray-200" onClick={()=>{ setPage(1); load(); }}>Filtrar</button>
        <div className="ml-auto flex items-center gap-2">
          <button className="px-3 py-1 rounded bg-gray-200" disabled={page<=1} onClick={()=>{ setPage(p=>p-1); setTimeout(load,0); }}>Anterior</button>
          <span className="text-sm">Página {page} / {Math.max(1, Math.ceil(total/pageSize))}</span>
          <button className="px-3 py-1 rounded bg-gray-200" disabled={page>=Math.ceil(total/pageSize)} onClick={()=>{ setPage(p=>p+1); setTimeout(load,0); }}>Siguiente</button>
        </div>
      </div>
      <div className="bg-white rounded shadow p-4 overflow-auto">
        {loading? 'Cargando...' : (
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left px-3 py-2">ID</th>
                <th className="text-left px-3 py-2">Publicación</th>
                <th className="text-left px-3 py-2">Nombre</th>
                <th className="text-left px-3 py-2">Contacto</th>
                <th className="text-left px-3 py-2">Estado</th>
                <th className="text-right px-3 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map(l => (
                <tr key={l.id} className="border-b">
                  <td className="px-3 py-2">{l.id}</td>
                  <td className="px-3 py-2">#{l.publicationId}</td>
                  <td className="px-3 py-2">{l.name}</td>
                  <td className="px-3 py-2">{l.email || '-'} · {l.phone || '-'}</td>
                  <td className="px-3 py-2">{l.status}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex gap-2 justify-end">
                      <select className="border rounded px-2 py-1" value={assign[l.id]||''} onChange={e=>setAssign({...assign,[l.id]:e.target.value})}>
                        <option value="">Asignar a…</option>
                        {users.map(u=> <option key={u.id} value={u.id}>{u.name} (#{u.id})</option>)}
                      </select>
                      <button className="px-2 py-1 rounded bg-blue-600 text-white" onClick={()=>doAssign(l.id)}>Asignar</button>
                      <button className="px-2 py-1 rounded bg-yellow-600 text-white" onClick={()=>doSetStatus(l.id,'in_progress')}>En gestión</button>
                      <button className="px-2 py-1 rounded bg-green-600 text-white" onClick={()=>doSetStatus(l.id,'closed')}>Cerrar</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </DashboardLayout>
  );
}
