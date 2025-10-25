import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

export default function WebhookEventDetail(){
  const { id } = useParams();
  const [ev,setEv]=useState<any>(null);
  const [loading,setLoading]=useState(true);
  const load=async()=>{ setLoading(true); const r=await api.get(`/webhooks/events/${id}`); setEv(r.data.event); setLoading(false); };
  useEffect(()=>{ load(); },[]);
  const retry=async()=>{ await api.post(`/webhooks/events/${id}/retry`); await load(); };
  return (
    <DashboardLayout title={`Evento #${id}`}>
      {loading? 'Cargando...' : ev ? (
        <div className="space-y-4">
          <div className="bg-white rounded shadow p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-gray-500">EndpointId:</span> {ev.endpointId}</div>
              <div><span className="text-gray-500">Tipo:</span> {ev.eventType}</div>
              <div><span className="text-gray-500">Estado:</span> {ev.status}</div>
              <div><span className="text-gray-500">Intentos:</span> {ev.attempts}</div>
              <div><span className="text-gray-500">Creado:</span> {new Date(ev.createdAt).toLocaleString()}</div>
              <div><span className="text-gray-500">Entregado:</span> {ev.deliveredAt ? new Date(ev.deliveredAt).toLocaleString() : '-'}</div>
              <div className="col-span-2"><span className="text-gray-500">Último error:</span> {ev.lastError || '-'}</div>
            </div>
            <div className="text-right mt-3">
              <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={retry}>Reintentar ahora</button>
            </div>
          </div>
          <div className="bg-white rounded shadow p-4">
            <h3 className="font-semibold mb-2">Payload</h3>
            <pre className="text-xs bg-gray-50 p-2 rounded whitespace-pre-wrap break-all">{JSON.stringify(ev.payload, null, 2)}</pre>
          </div>
          <div className="bg-white rounded shadow p-4">
            <h3 className="font-semibold mb-2">Request headers</h3>
            <pre className="text-xs bg-gray-50 p-2 rounded whitespace-pre-wrap break-all">{JSON.stringify(ev.requestHeaders || {}, null, 2)}</pre>
          </div>
          <div className="bg-white rounded shadow p-4">
            <h3 className="font-semibold mb-2">Response</h3>
            <div className="text-sm mb-2">Status: {ev.responseStatus ?? '-'}</div>
            <h4 className="font-medium">Headers</h4>
            <pre className="text-xs bg-gray-50 p-2 rounded whitespace-pre-wrap break-all">{JSON.stringify(ev.responseHeaders || {}, null, 2)}</pre>
            <h4 className="font-medium mt-2">Body</h4>
            <pre className="text-xs bg-gray-50 p-2 rounded whitespace-pre-wrap break-all">{ev.responseBody || '-'}</pre>
          </div>
        </div>
      ) : (
        <div>No encontrado</div>
      )}
    </DashboardLayout>
  );
}

