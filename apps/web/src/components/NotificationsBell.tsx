import { useEffect, useRef, useState } from "react";
import api from "../lib/api";

type Notif = { id:number; type:string; payload:any; createdAt:string };

export default function NotificationsBell(){
  const [items,setItems]=useState<Notif[]>([]);
  const [open,setOpen]=useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = async ()=>{
    try { const r = await api.get('/notifications/inapp'); setItems(r.data.notifications || []); } catch {}
  };

  useEffect(()=>{ load(); const id=setInterval(load, 30000); return ()=>clearInterval(id); },[]);

  useEffect(()=>{
    const handler=(e:MouseEvent)=>{ if(ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return ()=> document.removeEventListener('mousedown', handler);
  },[]);

  const markRead = async (id:number)=>{
    try { await api.post(`/notifications/inapp/${id}/read`); await load(); } catch {}
  };

  const count = items.length;

  return (
    <div className="relative" ref={ref}>
      <button onClick={()=>setOpen(v=>!v)} className="relative p-2 rounded-full hover:bg-gray-100" title="Notificaciones">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-gray-700">
          <path d="M12 2a6 6 0 00-6 6v3.586l-1.707 1.707A1 1 0 005 15h14a1 1 0 00.707-1.707L18 11.586V8a6 6 0 00-6-6zm0 20a3 3 0 002.995-2.824L15 19h-2a1 1 0 01-1-1v-1H9a3 3 0 003 5z" />
        </svg>
        {count>0 && (
          <span className="absolute -top-1 -right-1 text-[10px] bg-red-500 text-white rounded-full px-1.5 py-0.5">{count}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white border rounded shadow z-50">
          <div className="p-2 border-b text-sm font-medium">Notificaciones</div>
          <div className="max-h-80 overflow-auto">
            {items.length===0 ? (
              <div className="p-3 text-sm text-gray-500">Sin notificaciones</div>
            ) : items.map(n => (
              <div key={n.id} className="p-3 border-b text-sm flex items-start gap-2">
                <div className="flex-1">
                  <div className="font-medium">{labelFor(n.type)}</div>
                  <div className="text-gray-600 text-xs break-all">{previewPayload(n.payload)}</div>
                  <div className="text-gray-400 text-[11px] mt-1">{new Date((n as any).createdAt || Date.now()).toLocaleString()}</div>
                </div>
                <button className="text-blue-600 text-xs" onClick={()=>markRead(n.id)}>Marcar leído</button>
              </div>
            ))}
          </div>
          <div className="p-2 text-right">
            <button className="text-xs text-blue-600" onClick={load}>Actualizar</button>
          </div>
        </div>
      )}
    </div>
  );
}

function labelFor(t:string){
  switch(t){
    case 'lead.overdue': return 'Lead con SLA vencido';
    case 'publication.expiring': return 'Publicación por vencer';
    default: return t;
  }
}

function previewPayload(p:any){
  if(!p) return '';
  try {
    if (p.publicationId) return `PUB #${p.publicationId}`;
    if (p.leadId) return `LEAD #${p.leadId}`;
    return JSON.stringify(p);
  } catch { return ''; }
}

