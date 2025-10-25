import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";

export default function PublicPreview(){
  const { id } = useParams();
  const [pub,setPub]=useState<any>(null);
  const [loading,setLoading]=useState(true);
  const [share,setShare]=useState<any>(null);

  const load=async()=>{
    setLoading(true);
    const r = await api.get(`/publications/${id}`);
    setPub(r.data.publication);
    setLoading(false);
    try { const s=await api.get(`/publications/${id}/share`); setShare(s.data); } catch {}
  };
  useEffect(()=>{ load(); },[id]);

  if (loading) return <DashboardLayout title="Previsualización">Cargando...</DashboardLayout>;
  if (!pub) return <DashboardLayout title="Previsualización">No encontrada</DashboardLayout>;

  const images: string[] = (pub.media || []).map((m:any)=>m.url);
  const main = images[0] || pub.ogImageUrl || '/og-default.png';

  return (
    <DashboardLayout title="Previsualización pública">
      <div className="bg-white rounded shadow overflow-hidden">
        <div className="h-64 bg-gray-100">
          <img src={main} alt={pub.title} className="w-full h-full object-cover" />
        </div>
        <div className="p-4">
          <h1 className="text-2xl font-semibold mb-1">{pub.title}</h1>
          <div className="text-sm text-gray-600 mb-4">{pub.city || '-'} · {pub.type} · {pub.operation}</div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2">
              <h2 className="font-medium mb-2">Descripción</h2>
              <p className="text-sm text-gray-800 whitespace-pre-wrap">{pub.description || 'Sin descripción'}</p>
              {images.length>1 && (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {images.slice(1).map((u,i)=> (
                    <img key={i} src={u} alt="" className="w-full h-24 object-cover rounded" />
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="bg-gray-50 p-3 rounded">
                <div className="text-sm text-gray-500">Precio</div>
                <div className="text-lg font-semibold">{pub.price ? `${pub.currency || ''} ${pub.price}` : '-'}</div>
              </div>
              {share && (
                <div className="mt-3">
                  <div className="text-sm font-medium mb-1">Compartir</div>
                  <div className="flex gap-2 text-xs">
                    {share.facebook && <a href={share.facebook} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-blue-600 text-white">Facebook</a>}
                    {share.instagram && <a href={share.instagram} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-pink-600 text-white">Instagram</a>}
                    {share.whatsapp && <a href={share.whatsapp} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-green-600 text-white">WhatsApp</a>}
                  </div>
                  <div className="mt-2"><img src={share.qrDataUrl} alt="QR" className="w-32 h-32" /></div>
                </div>
              )}
              <div className="mt-3 text-sm">
                <Link to={`/public/seo/${id}`} className="text-blue-600 underline" target="_blank">Abrir en ruta SEO</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

