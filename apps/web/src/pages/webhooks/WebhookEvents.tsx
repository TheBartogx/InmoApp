import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

export default function WebhookEvents(){
  const [endpointId,setEndpointId]=useState('');
  const [status,setStatus]=useState('');
  const [items,setItems]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState(50);
  const [total,setTotal]=useState(0);
  const [openPayload,setOpenPayload]=useState<Record<number,boolean>>({});

  const load=async()=>{ setLoading(true); const r=await api.get('/webhooks/events', { params: { endpointId: endpointId||undefined, status: status||undefined, page, pageSize } }); setItems(r.data.events||[]); setTotal(r.data.meta?.total||0); setLoading(false); };
  useEffect(()=>{ load(); },[]);

  return (
    <DashboardLayout title="Eventos de Webhook">
      <div className="bg-white rounded shadow p-4 mb-4 flex gap-2 items-center">
        <input className="border rounded px-2 py-1" placeholder="endpointId" value={endpointId} onChange={e=>setEndpointId(e.target.value)} />
        <select className="border rounded px-2 py-1" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">Todos</option>
          <option>pending</option>
          <option>retrying</option>
          <option>delivered</option>
          <option>failed</option>
        </select>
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
                <th className="text-left px-3 py-2">Endpoint</th>
                <th className="text-left px-3 py-2">Tipo</th>
                <th className="text-left px-3 py-2">Estado</th>
                <th className="text-left px-3 py-2">Intentos</th>
                <th className="text-left px-3 py-2">Creado</th>
                <th className="text-left px-3 py-2">Último error</th>
                <th className="text-left px-3 py-2">Payload</th>
              </tr>
            </thead>
            <tbody>
              {items.map(ev => (
                <tr key={ev.id} className="border-b">
                  <td className="px-3 py-2">{ev.id}</td>
                  <td className="px-3 py-2">{ev.endpointId}</td>
                  <td className="px-3 py-2">{ev.eventType}</td>
                  <td className="px-3 py-2">{ev.status}</td>
                  <td className="px-3 py-2">{ev.attempts}</td>
                  <td className="px-3 py-2">{new Date(ev.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2">{ev.lastError || '-'}</td>
                  <td className="px-3 py-2">
                    <button className="px-2 py-1 rounded bg-slate-600 text-white" onClick={()=> setOpenPayload({...openPayload, [ev.id]: !openPayload[ev.id]})}>{openPayload[ev.id]? 'Ocultar':'Ver'}</button>
                    {openPayload[ev.id] && (
                      <pre className="mt-2 max-w-lg whitespace-pre-wrap break-all text-xs bg-gray-50 p-2 rounded">{JSON.stringify(ev.payload, null, 2)}</pre>
                    )}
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
