import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

type Pub = any;

export default function PublicView(){
  const { id } = useParams();
  const [item,setItem]=useState<Pub|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [share,setShare]=useState<any|null>(null);
  const apiKey = typeof window !== 'undefined' ? (localStorage.getItem('apiKey') || '') : '';

  const load = async () => {
    try {
      setLoading(true); setError(null);
      const r = await api.get(`/v1/publications/${id}`, { headers: { 'X-API-Key': apiKey, 'X-API-Version': '1' } });
      setItem(r.data.data);
      setLoading(false);
      try {
        const s = await api.get(`/publications/${id}/share`);
        setShare(s.data);
      } catch {}
    } catch (e:any) {
      setError(e?.response?.data?.error?.message || 'Error al cargar'); setLoading(false);
    }
  };

  useEffect(()=>{ load(); },[id]);

  if (loading) return <DashboardLayout title="Publicación">Cargando...</DashboardLayout>;
  if (error) return <DashboardLayout title="Publicación">{error}</DashboardLayout>;
  if (!item) return <DashboardLayout title="Publicación">No encontrada</DashboardLayout>;

  const apiBase = 'http://localhost:4000';
  const prefix = (u?:string) => u ? (u.startsWith('/') ? apiBase + u : u) : '';
  const images = (item.media || []).map((m:any)=> prefix(m.url));
  const main = images[0] || prefix(item.ogImageUrl) || (apiBase + '/og-default.png');
  const tours = (item.media || []).filter((m:any)=> m.kind==='TOUR360' || m.kind==='VIDEO');
  const plans = (item.media || []).filter((m:any)=> m.kind==='PLAN').map((m:any)=> prefix(m.url));

  return (
    <DashboardLayout title="Vista pública">
      <div className="bg-white rounded shadow overflow-hidden">
        <div className="h-72 bg-gray-100">
          <img src={main} alt={item.title} className="w-full h-full object-cover" />
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-6">
            <div className="flex-1">
              <h1 className="text-2xl font-semibold mb-1">{item.title}</h1>
              <div className="text-sm text-gray-600 mb-3">{item.city || '-'} · {item.type} · {item.operation}</div>
              <div className="grid md:grid-cols-3 gap-6">
                <div className="md:col-span-2">
                  <h2 className="font-medium mb-2">Descripción</h2>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{item.description || 'Sin descripción'}</p>
                  {tours.length>0 && (
                    <div className="mt-4 space-y-3">
                      {tours.map((t:any,i:number)=> (
                        <div key={i} className="aspect-video bg-black">
                          <iframe src={t.url} title={`tour-${i}`} className="w-full h-full" allowfullscreen></iframe>
                        </div>
                      ))}
                    </div>
                  )}
                  {images.length>1 && (
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {images.slice(1).map((u:string,i:number)=> (
                        <img key={i} src={u} alt="" className="w-full h-24 object-cover rounded" />
                      ))}
                    </div>
                  )}
                  {plans.length>0 && (
                    <div className="mt-4">
                      <h3 className="font-medium mb-1">Planos</h3>
                      <div className="grid grid-cols-3 gap-2">
                        {plans.map((u:string,i:number)=> (
                          <img key={i} src={u} alt="plan" className="w-full h-24 object-cover rounded" />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="text-sm text-gray-500">Precio</div>
                    <div className="text-lg font-semibold">{item.price ? `${item.currency || ''} ${item.price}` : '-'}</div>
                  </div>
                  {share && (
                    <div className="mt-3">
                      <div className="text-sm font-medium mb-1">Compartir</div>
                      <div className="flex gap-2 text-xs">
                        {share.facebook && <a href={share.facebook} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-blue-600 text-white">Facebook</a>}
                        {share.instagram && <a href={share.instagram} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-pink-600 text-white">Instagram</a>}
                        {share.whatsapp && <a href={share.whatsapp} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-green-600 text-white">WhatsApp</a>}
                      </div>
                      <div className="mt-2"><img src={share.qrDataUrl} alt="QR" className="w-28 h-28" /></div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
