import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

type ApiKey = { id:number; key:string; companyId:number; scopes:string[]; active:boolean; createdAt:string };

export default function ApiKeysManager(){
  const [items,setItems]=useState<ApiKey[]>([]);
  const [loading,setLoading]=useState(true);
  const [scopes,setScopes]=useState('read:publications,read:media,create:leads');
  const [companyId,setCompanyId]=useState('');

  const load=async()=>{ setLoading(true); const r=await api.get('/apikeys'); setItems(r.data.keys||[]); setLoading(false); };
  useEffect(()=>{ load(); },[]);

  const create=async(e:any)=>{ e.preventDefault(); await api.post('/apikeys', { companyId: companyId||undefined, scopes: scopes.split(',').map(s=>s.trim()).filter(Boolean) }); await load(); };
  const toggle=async(id:number,active:boolean)=>{ await api.put(`/apikeys/${id}`, { active: !active }); await load(); };
  const remove=async(id:number)=>{ if(!confirm('Eliminar API Key?')) return; await api.delete(`/apikeys/${id}`); await load(); };

  return (
    <DashboardLayout title="API Keys">
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded shadow p-4">
          <h3 className="font-semibold mb-2">Crear API Key</h3>
          <form onSubmit={create} className="space-y-2">
            <input className="border rounded w-full px-2 py-1" placeholder="Company ID (solo Admin)" value={companyId} onChange={e=>setCompanyId(e.target.value)} />
            <input className="border rounded w-full px-2 py-1" placeholder="Scopes (coma)" value={scopes} onChange={e=>setScopes(e.target.value)} />
            <button className="px-3 py-2 rounded bg-blue-600 text-white">Crear</button>
          </form>
        </div>
        <div className="bg-white rounded shadow p-4">
          <h3 className="font-semibold mb-2">Keys</h3>
          {loading? 'Cargando...' : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50"><th className="text-left px-3 py-2">Key</th><th className="text-left px-3 py-2">Company</th><th className="text-left px-3 py-2">Scopes</th><th className="text-left px-3 py-2">Estado</th><th className="text-right px-3 py-2">Acciones</th></tr>
              </thead>
              <tbody>
                {items.map(k=> (
                  <tr key={k.id} className="border-b">
                    <td className="px-3 py-2 font-mono text-xs break-all">{k.key}</td>
                    <td className="px-3 py-2">{k.companyId}</td>
                    <td className="px-3 py-2">{k.scopes.join(', ')}</td>
                    <td className="px-3 py-2">{k.active? 'Activa':'Inactiva'}</td>
                    <td className="px-3 py-2 text-right">
                      <button className="px-2 py-1 rounded bg-yellow-600 text-white" onClick={()=>toggle(k.id, k.active)}>{k.active? 'Desactivar':'Activar'}</button>
                      <button className="px-2 py-1 rounded bg-red-600 text-white ml-2" onClick={()=>remove(k.id)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

