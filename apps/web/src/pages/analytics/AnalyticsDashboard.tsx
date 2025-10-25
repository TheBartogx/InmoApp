import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

export default function AnalyticsDashboard(){
  const [companyId,setCompanyId]=useState('');
  const [since,setSince]=useState('');
  const [metrics,setMetrics]=useState<any>(null);
  const [pubId,setPubId]=useState('');
  const [pubMetrics,setPubMetrics]=useState<any>(null);
  const [rt,setRt]=useState<any>(null);
  const [windowMin,setWindowMin]=useState(15);
  const [currency,setCurrency]=useState<string>(()=>localStorage.getItem('currency')||'');
  const [unit,setUnit]=useState<string>(()=>localStorage.getItem('unit')||'');

  const loadCompany=async()=>{ const r=await api.get('/reports/company/metrics', { params: { companyId: companyId||undefined, since: since||undefined } }); setMetrics(r.data); };
  const loadPub=async()=>{ if(!pubId) return; const r=await api.get(`/reports/publication/${pubId}/metrics`); setPubMetrics(r.data.metrics); };
  const loadRt=async()=>{ const r=await api.get('/reports/summary'); setRt(r.data); };

  useEffect(()=>{ loadRt(); },[]);

  const savePrefs=()=>{ localStorage.setItem('currency', currency); localStorage.setItem('unit', unit); alert('Preferencias guardadas (demo)'); };

  return (
    <DashboardLayout title="Analítica y Reportes">
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white rounded shadow p-4">
          <h3 className="font-semibold mb-2">Preferencias</h3>
          <input className="border rounded w-full px-2 py-1 mb-2" placeholder="Moneda (ISO e.g. USD)" value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase())} />
          <select className="border rounded w-full px-2 py-1 mb-2" value={unit} onChange={e=>setUnit(e.target.value)}>
            <option value="">Unidades</option>
            <option value="metric">Métrico (m²)</option>
            <option value="imperial">Imperial (ft²)</option>
          </select>
          <button className="px-3 py-2 rounded bg-blue-600 text-white" onClick={savePrefs}>Guardar</button>
          <div className="text-xs text-gray-500 mt-2">(Demo: guarda en localStorage; se puede persistir en perfil empresa)</div>
        </div>
        <div className="bg-white rounded shadow p-4 md:col-span-2">
          <h3 className="font-semibold mb-2">Tiempo real (últimos 24h)</h3>
          {rt ? (
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="bg-gray-50 p-3 rounded">Publicaciones actualizadas: {Object.keys(rt.publications||{}).length}</div>
              <div className="bg-gray-50 p-3 rounded">Leads: {Object.keys(rt.leads||{}).length}</div>
              <div className="bg-gray-50 p-3 rounded">Total leads: {rt.totals?.leads}</div>
            </div>
          ) : 'Cargando...'}
        </div>
        <div className="bg-white rounded shadow p-4 md:col-span-3">
          <h3 className="font-semibold mb-2">Métricas por publicación</h3>
          <div className="flex items-center gap-2 mb-2">
            <input className="border rounded px-2 py-1" placeholder="Publicación ID" value={pubId} onChange={e=>setPubId(e.target.value)} />
            <button className="px-3 py-1 rounded bg-gray-200" onClick={loadPub}>Ver</button>
          </div>
          {pubMetrics && (
            <div className="grid grid-cols-5 gap-4 text-sm">
              <div className="bg-gray-50 p-3 rounded">Vistas: {pubMetrics.views}</div>
              <div className="bg-gray-50 p-3 rounded">Clicks Tel: {pubMetrics.clicksPhone}</div>
              <div className="bg-gray-50 p-3 rounded">Clicks WA: {pubMetrics.clicksWhatsApp}</div>
              <div className="bg-gray-50 p-3 rounded">Compartidos: {pubMetrics.shares}</div>
              <div className="bg-gray-50 p-3 rounded">CTR Contacto: {(pubMetrics.ctrContact*100).toFixed(2)}%</div>
            </div>
          )}
        </div>
        <div className="bg-white rounded shadow p-4 md:col-span-3">
          <h3 className="font-semibold mb-2">Métricas por empresa</h3>
          <div className="flex items-center gap-2 mb-2">
            <input className="border rounded px-2 py-1" placeholder="Empresa ID" value={companyId} onChange={e=>setCompanyId(e.target.value)} />
            <input type="datetime-local" className="border rounded px-2 py-1" value={since} onChange={e=>setSince(e.target.value)} />
            <button className="px-3 py-1 rounded bg-gray-200" onClick={loadCompany}>Ver</button>
            <a className="px-3 py-1 rounded bg-blue-600 text-white" href="/api/reports/export.csv?type=publications">Export Publ CSV</a>
            <a className="px-3 py-1 rounded bg-blue-600 text-white" href="/api/reports/export.csv?type=leads">Export Leads CSV</a>
          </div>
          {metrics && (
            <div className="grid grid-cols-5 gap-4 text-sm">
              <div className="bg-gray-50 p-3 rounded">Top listings: {metrics.topListings?.length||0}</div>
              <div className="bg-gray-50 p-3 rounded">Tasa respuesta: {((metrics.responseRate||0)*100).toFixed(1)}%</div>
              <div className="bg-gray-50 p-3 rounded">SLA promedio (h): {(metrics.avgSlaHours||0).toFixed(1)}</div>
              <div className="bg-gray-50 p-3 rounded">Conversiones: {metrics.conversions||0}</div>
              <div className="bg-gray-50 p-3 rounded">Leads: {metrics.leadsCount||0}</div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

