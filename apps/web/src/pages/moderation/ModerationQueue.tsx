import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

type Item = { id:number; status:string; reason?:string; report?: any; publicationId?:number; mediaId?:number };

export default function ModerationQueue(){
  const [items,setItems]=useState<Item[]>([]);
  const [loading,setLoading]=useState(true);
  const [selected,setSelected]=useState<Record<number,boolean>>({});
  const [status,setStatus]=useState('PENDING');
  const [reason,setReason]=useState('');

  const load=async()=>{ setLoading(true); const r=await api.get('/moderation/queue', { params: { status } }); setItems(r.data.items||[]); setLoading(false); };
  useEffect(()=>{ load(); },[status]);

  const countSelected = Object.values(selected).filter(Boolean).length;

  const bulk=async(action:'APPROVE'|'REJECT')=>{
    const ids = Object.entries(selected).filter(([k,v])=>v).map(([k])=>Number(k));
    if (!ids.length) return;
    await api.post('/moderation/queue/bulk', { ids, action, reason: reason || undefined });
    setSelected({}); setReason(''); await load();
  };

  return (
    <DashboardLayout title="Moderación">
      <div className="bg-white rounded shadow p-4 mb-4 flex items-center gap-2">
        <select className="border rounded px-2 py-1" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="PENDING">Pendientes</option>
          <option value="APPROVED">Aprobados</option>
          <option value="REJECTED">Rechazados</option>
        </select>
        <button className="px-3 py-1 rounded bg-gray-200" onClick={load}>Actualizar</button>
        <div className="ml-auto flex items-center gap-2">
          <input className="border rounded px-2 py-1" placeholder="Motivo (opcional)" value={reason} onChange={e=>setReason(e.target.value)} />
          <button className="px-3 py-1 rounded bg-green-600 text-white disabled:opacity-50" disabled={!countSelected} onClick={()=>bulk('APPROVE')}>Aprobar ({countSelected})</button>
          <button className="px-3 py-1 rounded bg-red-600 text-white disabled:opacity-50" disabled={!countSelected} onClick={()=>bulk('REJECT')}>Rechazar ({countSelected})</button>
        </div>
      </div>
      <div className="bg-white rounded shadow p-4">
        {loading? 'Cargando...' : (
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-3 py-2"><input type="checkbox" onChange={e=>{ const all:Record<number,boolean>={}; items.forEach(i=> all[i.id]=e.target.checked); setSelected(all); }} /></th>
                <th className="text-left px-3 py-2">ID</th>
                <th className="text-left px-3 py-2">Reporte</th>
                <th className="text-left px-3 py-2">Publicación</th>
                <th className="text-left px-3 py-2">Motivo</th>
              </tr>
            </thead>
            <tbody>
              {items.map(it => (
                <tr key={it.id} className="border-b">
                  <td className="px-3 py-2"><input type="checkbox" checked={!!selected[it.id]} onChange={e=> setSelected({...selected, [it.id]: e.target.checked})} /></td>
                  <td className="px-3 py-2">{it.id}</td>
                  <td className="px-3 py-2">{it.report ? `${it.report.type}${it.report.message ? ' - '+it.report.message : ''}` : '-'}</td>
                  <td className="px-3 py-2">{it.publicationId || '-'}</td>
                  <td className="px-3 py-2">{it.reason || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </DashboardLayout>
  );
}

