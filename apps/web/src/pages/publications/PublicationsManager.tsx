import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";

type PubStatus = "DRAFT"|"REVIEW"|"ACTIVE"|"PAUSED"|"RESERVED"|"SOLD"|"RENTED"|"EXPIRED";
type Operation = "VENTA"|"ALQUILER"|"TEMPORAL"|"PERMUTA"|"PREVENTA"|"ANTICRETICO";
type PropertyType = "DEPARTAMENTO"|"CASA"|"PH"|"TERRENO"|"OFICINA"|"LOCAL"|"DEPOSITO"|"COCHERA"|"CAMPO"|"HOTEL"|"INDUSTRIAL"|"OTROS";

interface Pub {
  id: number; title: string; status: PubStatus; operation: Operation; type: PropertyType; price?: number; currency?: string; city?: string;
}

export default function PublicationsManager() {
  const { user } = useAuth();
  const [items, setItems] = useState<Pub[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<""|PubStatus>("");
  const [op, setOp] = useState<""|Operation>("");
  const [type, setType] = useState<""|PropertyType>("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [order, setOrder] = useState("recent");
  const [aptoProfesional, setAptoProfesional] = useState(false);
  const [aptoCredito, setAptoCredito] = useState(false);
  const [mascotas, setMascotas] = useState(false);
  const [orientation, setOrientation] = useState("");
  const [amenitiesSel, setAmenitiesSel] = useState<string[]>([]);
  const AMENITY_OPTIONS = [
    "parrilla",
    "pileta",
    "terraza",
    "jardin",
    "sum",
    "laundry",
    "seguridad_24h",
    "ascensor",
    "baulera",
    "cochera",
  ];
  const [favIds, setFavIds] = useState<number[]>([]);
  const [onlyFavs, setOnlyFavs] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [media, setMedia] = useState<any[]>([]);
  const tours = media.filter(m=> m.kind === 'TOUR360' || m.kind === 'VIDEO');
  const plans = media.filter(m=> m.kind === 'PLAN');
  const [tourUrl,setTourUrl] = useState('');
  const [videoUrl,setVideoUrl] = useState('');
  const [share, setShare] = useState<{ url: string; qrDataUrl: string } | null>(null);

  // Create form
  const [openCreate, setOpenCreate] = useState(false);
  const [cTitle, setCTitle] = useState("");
  const [cOperation, setCOperation] = useState<Operation>("VENTA");
  const [cType, setCType] = useState<PropertyType>("DEPARTAMENTO");
  const [cPrice, setCPrice] = useState<string>("");
  const [cCurrency, setCCurrency] = useState("USD");
  const [cCity, setCCity] = useState("");

  const load = async () => {
    setLoading(true);
    const res = await api.get("/publications", { params: { q, status, operation: op, type, priceMin, priceMax, order, aptoProfesional: aptoProfesional || undefined, aptoCredito: aptoCredito || undefined, mascotas: mascotas || undefined, orientation: orientation || undefined, amenities: amenitiesSel.length ? amenitiesSel : undefined } });
    setItems(res.data.publications);
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { (async ()=>{ try { const r = await api.get('/favorites'); setFavIds(r.data.publicationIds||[]);} catch{} })(); }, []);
  const [savedSearches, setSavedSearches] = useState<any[]>([]);
  const loadSaved = async () => { try { const r = await api.get('/searches'); setSavedSearches(r.data.searches || []);} catch {} };
  useEffect(() => { loadSaved(); }, []);

  const filtered = useMemo(() => {
    let list = items;
    if (onlyFavs) list = list.filter(it => favIds.includes(it.id));
    return list;
  }, [items, onlyFavs, favIds]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post("/publications", {
      title: cTitle,
      operation: cOperation,
      type: cType,
      price: cPrice ? Number(cPrice) : undefined,
      currency: cCurrency,
      city: cCity,
    });
    setOpenCreate(false);
    setCTitle(""); setCPrice(""); setCCurrency("USD"); setCCity("");
    await load();
  };

  const quickUpdate = async (id: number, patch: Partial<Pub>) => {
    await api.put(`/publications/${id}`, patch);
    await load();
  };

  const remove = async (id: number) => {
    if (!confirm("¿Eliminar publicación?")) return;
    await api.delete(`/publications/${id}`);
    await load();
  };

  const openDetail = async (id: number) => {
    setSelectedId(id);
    const res = await api.get(`/publications/${id}`);
    setDetail(res.data.publication);
    setMedia(res.data.publication.media || []);
    setShare(null);
  };

  const transition = async (status: PubStatus) => {
    if (!selectedId) return;
    await api.post(`/publications/${selectedId}/transition`, { status });
    await openDetail(selectedId);
    await load();
  };

  const schedule = async (when: string) => {
    if (!selectedId) return;
    await api.post(`/publications/${selectedId}/schedule`, { scheduledAt: when });
    await openDetail(selectedId);
  };

  const upload = async (files: FileList | null) => {
    if (!selectedId || !files || !files.length) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("files", f));
    await api.post(`/publications/${selectedId}/media`, fd, { headers: { "Content-Type": "multipart/form-data" } });
    await openDetail(selectedId);
  };

  const uploadPlans = async (files: FileList | null) => {
    if (!selectedId || !files || !files.length) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("files", f));
    await api.post(`/publications/${selectedId}/media?kind=PLAN`, fd, { headers: { "Content-Type": "multipart/form-data" } });
    await openDetail(selectedId);
  };

  const saveMediaOrder = async () => {
    const orders = media.map((m, idx) => ({ id: m.id, ordering: idx }));
    await api.put(`/publications/${selectedId}/media/reorder`, { orders });
    await openDetail(selectedId!);
  };

  const toggleMark = async (m: any) => {
    await api.put(`/publications/media/${m.id}/watermark`, { watermark: !m.watermark });
    await openDetail(selectedId!);
  };

  const delMedia = async (m: any) => {
    if (!confirm("¿Eliminar imagen?")) return;
    await api.delete(`/publications/media/${m.id}`);
    await openDetail(selectedId!);
  };

  const moveMedia = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    if (to < 0 || to >= media.length) return;
    const arr = [...media];
    const tmp = arr[index];
    arr[index] = arr[to];
    arr[to] = tmp;
    setMedia(arr);
  };

  const fetchShare = async () => {
    if (!selectedId) return;
    const res = await api.get(`/publications/${selectedId}/share`);
    setShare({ url: res.data.url, qrDataUrl: res.data.qrDataUrl, ...(res.data.share||{}) } as any);
  };
  const apiBase = 'http://localhost:4000';
  const imgSrc = (u?: string) => (u ? (u.startsWith('/') ? apiBase + u : u) : '');
  const openSeo = () => {
    if (!selectedId) return;
    window.open(`/public/seo/${selectedId}`, '_blank');
  };

  const toggleFav = async (id: number) => {
    try {
      if (favIds.includes(id)) {
        await api.delete(`/favorites/${id}`);
        setFavIds(favIds.filter(x=>x!==id));
      } else {
        await api.post(`/favorites/${id}`);
        setFavIds([...favIds, id]);
      }
    } catch {}
  };

  return (
    <DashboardLayout title="Publicaciones">
      <div className="bg-white rounded-xl shadow p-4 mb-4 grid gap-3 md:grid-cols-6 items-center">
        <input className="border rounded px-3 py-2 md:col-span-2" placeholder="Buscar (título, ciudad, código)" value={q} onChange={(e)=>setQ(e.target.value)} />
        <select className="border rounded px-3 py-2" value={status} onChange={(e)=>setStatus(e.target.value as any)}>
          <option value="">Todos los estados</option>
          {(["DRAFT","REVIEW","ACTIVE","PAUSED","RESERVED","SOLD","RENTED","EXPIRED"] as PubStatus[]).map(s=> <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="border rounded px-3 py-2" value={op} onChange={(e)=>setOp(e.target.value as any)}>
          <option value="">Operación</option>
          {(["VENTA","ALQUILER","TEMPORAL","PERMUTA","PREVENTA","ANTICRETICO"] as Operation[]).map(o=> <option key={o} value={o}>{o}</option>)}
        </select>
        <select className="border rounded px-3 py-2" value={type} onChange={(e)=>setType(e.target.value as any)}>
          <option value="">Tipo</option>
          {(["DEPARTAMENTO","CASA","PH","TERRENO","OFICINA","LOCAL","DEPOSITO","COCHERA","CAMPO","HOTEL","INDUSTRIAL","OTROS"] as PropertyType[]).map(t=> <option key={t} value={t}>{t}</option>)}
        </select>
        <div className="flex gap-2">
          <input className="border rounded px-3 py-2 w-28" type="number" placeholder="$ Min" value={priceMin} onChange={(e)=>setPriceMin(e.target.value)} />
          <input className="border rounded px-3 py-2 w-28" type="number" placeholder="$ Max" value={priceMax} onChange={(e)=>setPriceMax(e.target.value)} />
        </div>
        <select className="border rounded px-3 py-2" value={order} onChange={(e)=>setOrder(e.target.value)}>
          <option value="recent">Más recientes</option>
          <option value="price_asc">Precio ↑</option>
          <option value="price_desc">Precio ↓</option>
          <option value="featured">Destacadas primero</option>
          <option value="relevance">Relevancia</option>
        </select>
        <div className="flex gap-4 md:col-span-6 items-center flex-wrap">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyFavs} onChange={(e)=>setOnlyFavs(e.target.checked)} />
            <span className="text-sm">Solo favoritos</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={aptoProfesional} onChange={(e)=>setAptoProfesional(e.target.checked)} />
            <span className="text-sm">Apto profesional</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={aptoCredito} onChange={(e)=>setAptoCredito(e.target.checked)} />
            <span className="text-sm">Apto crédito</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={mascotas} onChange={(e)=>setMascotas(e.target.checked)} />
            <span className="text-sm">Mascotas</span>
          </label>
          <select className="border rounded px-2 py-1" value={orientation} onChange={(e)=>setOrientation(e.target.value)}>
            <option value="">Orientación</option>
            <option value="N">N</option>
            <option value="NE">NE</option>
            <option value="E">E</option>
            <option value="SE">SE</option>
            <option value="S">S</option>
            <option value="SO">SO</option>
            <option value="O">O</option>
            <option value="NO">NO</option>
          </select>
          <div className="flex flex-wrap gap-1">
            {AMENITY_OPTIONS.map((a)=>{
              const active = amenitiesSel.includes(a);
              return (
                <button type="button" key={a} onClick={()=> setAmenitiesSel(prev => active ? prev.filter(x=>x!==a) : [...prev, a])} className={`px-2 py-1 rounded text-xs border ${active? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}>
                  {a}
                </button>
              );
            })}
          </div>
          <button className="bg-gray-200 px-3 py-2 rounded" onClick={load}>Filtrar</button>
          <button className="bg-blue-600 text-white px-3 py-2 rounded" onClick={()=>setOpenCreate(v=>!v)}>
            {openCreate ? "Cerrar" : "Crear"}
          </button>
          <SaveSearchInline params={{ q, status, operation: op, type, priceMin, priceMax, order, aptoProfesional, aptoCredito, mascotas, orientation, amenities: amenitiesSel }} onSaved={loadSaved} />
        </div>
      </div>

      {/* Búsquedas guardadas */}
      <div className="bg-white rounded-xl shadow p-4 mb-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Búsquedas guardadas</h3>
          <button className="text-sm text-blue-700" onClick={loadSaved}>Actualizar</button>
        </div>
        {savedSearches.length === 0 ? (
          <div className="text-sm text-gray-500 mt-2">No tenés búsquedas guardadas.</div>
        ) : (
          <ul className="mt-2 divide-y">
            {savedSearches.map((s:any)=> (
              <li key={s.id} className="py-2 flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm">{s.name || 'Sin título'}</div>
                  <div className="text-xs text-gray-500">{new Date(s.createdAt).toLocaleString()}</div>
                </div>
                <div className="flex gap-2">
                  <button className="px-3 py-1 rounded bg-slate-600 text-white" onClick={async ()=>{ const r = await api.post(`/searches/${s.id}/run`); setItems(r.data.matches || []); setSelectedId(null); }}>Ejecutar</button>
                  <button className="px-3 py-1 rounded bg-red-500 text-white" onClick={async ()=>{ await api.delete(`/searches/${s.id}`); await loadSaved(); }}>Eliminar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {openCreate && (
        <form onSubmit={create} className="bg-white rounded-xl shadow p-4 mb-6 grid gap-3 md:grid-cols-6">
          <input className="border rounded px-3 py-2 md:col-span-3" placeholder="Título" value={cTitle} onChange={(e)=>setCTitle(e.target.value)} required />
          <select className="border rounded px-3 py-2" value={cOperation} onChange={(e)=>setCOperation(e.target.value as Operation)}>
            {(["VENTA","ALQUILER","TEMPORAL","PERMUTA","PREVENTA","ANTICRETICO"] as Operation[]).map(o=> <option key={o} value={o}>{o}</option>)}
          </select>
          <select className="border rounded px-3 py-2" value={cType} onChange={(e)=>setCType(e.target.value as PropertyType)}>
            {(["DEPARTAMENTO","CASA","PH","TERRENO","OFICINA","LOCAL","DEPOSITO","COCHERA","CAMPO","HOTEL","INDUSTRIAL","OTROS"] as PropertyType[]).map(t=> <option key={t} value={t}>{t}</option>)}
          </select>
          <input className="border rounded px-3 py-2" placeholder="Ciudad" value={cCity} onChange={(e)=>setCCity(e.target.value)} />
          <input className="border rounded px-3 py-2" type="number" placeholder="Precio" value={cPrice} onChange={(e)=>setCPrice(e.target.value)} />
          <input className="border rounded px-3 py-2" placeholder="Moneda" value={cCurrency} onChange={(e)=>setCCurrency(e.target.value)} />
          <div className="md:col-span-6 text-right">
            <button className="bg-blue-600 text-white px-4 py-2 rounded">Crear publicación</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        {loading ? (
          <div className="p-6">Cargando...</div>
        ) : (
          <table className="min-w-full">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">ID</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Título</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Estado</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Operación</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Tipo</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Precio</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Ciudad</th>
                <th className="text-right text-xs font-semibold text-gray-500 px-4 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className={`border-b ${selectedId===p.id?'bg-blue-50':''}`}>
                  <td className="px-4 py-2 text-sm text-gray-600">{p.id}</td>
                  <td className="px-4 py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <button className="text-blue-700 hover:underline" onClick={()=>openDetail(p.id)}>{p.title}</button>
                      <button title={favIds.includes(p.id)?'Quitar de favoritos':'Agregar a favoritos'} onClick={()=>toggleFav(p.id)}>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={favIds.includes(p.id)?'#f59e0b':'none'} stroke="#f59e0b" strokeWidth="1.5" className="w-5 h-5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.2 20.54a.562.562 0 01-.84-.61l1.285-5.385a.563.563 0 00-.182-.557L2.26 10.385a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345l2.125-5.111z" />
                        </svg>
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <select className="border rounded px-2 py-1 text-sm" value={p.status} onChange={(e)=>quickUpdate(p.id,{ status: e.target.value as any })}>
                      {(["DRAFT","REVIEW","ACTIVE","PAUSED","RESERVED","SOLD","RENTED","EXPIRED"] as PubStatus[]).map(s=> <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-2 text-sm">{p.operation}</td>
                  <td className="px-4 py-2 text-sm">{p.type}</td>
                  <td className="px-4 py-2 text-sm">{p.price ? `${p.currency ?? ''} ${p.price}` : "-"}</td>
                  <td className="px-4 py-2 text-sm">{p.city ?? "-"}</td>
                  <td className="px-4 py-2 text-right space-x-2">
                    <button className="bg-red-500 text-white px-3 py-1 rounded" onClick={()=>remove(p.id)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedId && detail && (
        <div className="bg-white rounded-xl shadow p-4 mt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Detalle #{detail.id} — {detail.title}</h3>
              <div className="flex gap-2">
                <button className="px-3 py-1 rounded bg-green-600 text-white" onClick={()=>transition("ACTIVE")}>Activar</button>
                <button className="px-3 py-1 rounded bg-yellow-600 text-white" onClick={()=>transition("PAUSED")}>Pausar</button>
                <button className="px-3 py-1 rounded bg-gray-600 text-white" onClick={()=>transition("DRAFT")}>Borrador</button>
                <button className="px-3 py-1 rounded bg-orange-600 text-white" onClick={()=>transition("RESERVED")}>Reservada</button>
                <button className="px-3 py-1 rounded bg-blue-700 text-white" onClick={()=>transition("RENTED")}>Alquilada</button>
                <button className="px-3 py-1 rounded bg-purple-700 text-white" onClick={()=>transition("SOLD")}>Vendida</button>
                <button className="px-3 py-1 rounded bg-slate-700 text-white" onClick={openSeo}>Ver publicación</button>
              </div>
            </div>

          <div className="grid md:grid-cols-3 gap-6 mt-4">
            <div>
              <h4 className="font-medium mb-2">Programar publicación</h4>
              <ScheduleForm onSchedule={schedule} />
              <div className="mt-4">
                <h4 className="font-medium mb-2">Compartir</h4>
                <button className="px-3 py-1 rounded bg-slate-700 text-white" onClick={fetchShare}>Generar enlace + QR</button>
                {share && (
                  <div className="mt-2">
                    <a href={share.url} className="text-blue-700 underline" target="_blank" rel="noreferrer">{share.url}</a>
                    <div className="mt-2"><img src={share.qrDataUrl} alt="QR" className="w-40 h-40" /></div>
                    <div className="flex gap-2 mt-2 text-sm">
                      {('facebook' in (share as any)) && <a href={(share as any).facebook} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-blue-600 text-white">Facebook</a>}
                      {('instagram' in (share as any)) && <a href={(share as any).instagram} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-pink-600 text-white">Instagram</a>}
                      {('whatsapp' in (share as any)) && <a href={(share as any).whatsapp} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-green-600 text-white">WhatsApp</a>}
                      {('x' in (share as any)) && <a href={(share as any).x} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-black text-white">X</a>}
                      {('linkedin' in (share as any)) && <a href={(share as any).linkedin} target="_blank" rel="noreferrer" className="px-2 py-1 rounded bg-sky-700 text-white">LinkedIn</a>}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="md:col-span-2">
              <h4 className="font-medium mb-2">Multimedia</h4>
              <input type="file" accept="image/*" multiple onChange={(e)=>upload(e.target.files)} />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                {media.filter(m=> m.kind === 'IMAGE').map((m, idx) => (
                  <div key={m.id} className="border rounded p-2">
                    <img src={imgSrc(m.url)} alt="img" className="w-full h-28 object-cover rounded" />
                    <div className="flex justify-between mt-2 text-xs">
                      <button onClick={()=>moveMedia(idx,-1)} className="px-2 py-1 bg-gray-200 rounded">▲</button>
                      <button onClick={()=>moveMedia(idx,1)} className="px-2 py-1 bg-gray-200 rounded">▼</button>
                      <button onClick={()=>toggleMark(m)} className={`px-2 py-1 rounded ${m.watermark? 'bg-blue-600 text-white':'bg-gray-200'}`}>WM</button>
                      <button onClick={()=>delMedia(m)} className="px-2 py-1 bg-red-500 text-white rounded">X</button>
                    </div>
                  </div>
                ))}
              </div>
              {media.length>0 && (
                <div className="text-right mt-3">
                  <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={saveMediaOrder}>Guardar orden</button>
                </div>
              )}

              <div className="mt-6">
                <h4 className="font-medium mb-2">Recorrido virtual / Video</h4>
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="flex gap-2 items-center">
                    <input className="border rounded px-2 py-1 w-full" placeholder="URL 360 (Matterport/iframe)" value={tourUrl} onChange={e=>setTourUrl(e.target.value)} />
                    <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={async()=>{ if(!tourUrl||!selectedId) return; await api.post(`/publications/${selectedId}/media/link`, { url: tourUrl, kind:'TOUR360' }); setTourUrl(''); await openDetail(selectedId); }}>Guardar</button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <input className="border rounded px-2 py-1 w-full" placeholder="URL Video (YouTube/Vimeo)" value={videoUrl} onChange={e=>setVideoUrl(e.target.value)} />
                    <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={async()=>{ if(!videoUrl||!selectedId) return; await api.post(`/publications/${selectedId}/media/link`, { url: videoUrl, kind:'VIDEO' }); setVideoUrl(''); await openDetail(selectedId); }}>Guardar</button>
                  </div>
                </div>
                {tours.length>0 && (
                  <div className="mt-3 text-xs">
                    {tours.map(t => (
                      <div key={t.id} className="flex items-center justify-between border rounded p-2 mb-2">
                        <div className="truncate w-3/4">{t.kind}: {t.url}</div>
                        <button className="px-2 py-1 bg-red-500 text-white rounded" onClick={()=>delMedia(t)}>Eliminar</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6">
                <h4 className="font-medium mb-2">Planos</h4>
                <input type="file" accept="image/*" multiple onChange={(e)=>uploadPlans(e.target.files)} />
                {plans.length>0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                    {plans.map((p) => (
                      <div key={p.id} className="border rounded p-2">
                        <img src={imgSrc(p.url)} alt="plan" className="w-full h-28 object-cover rounded" />
                        <div className="text-right mt-2 text-xs">
                          <button className="px-2 py-1 bg-red-500 text-white rounded" onClick={()=>delMedia(p)}>Eliminar</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </DashboardLayout>
  );
}

function SaveSearchInline({ params, onSaved }: { params: any, onSaved?: ()=>void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(true);
  const [push, setPush] = useState(false);
  const [freq, setFreq] = useState("immediate");

  const save = async () => {
    try {
      await api.post('/searches', { name, params, notifyEmail: email, notifyPush: push, frequency: freq });
      setOpen(false);
      setName("");
      alert('Búsqueda guardada');
      onSaved && onSaved();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Error al guardar búsqueda');
    }
  };

  return (
    <div className="inline-block">
      {!open ? (
        <button className="px-3 py-2 rounded bg-slate-600 text-white" onClick={()=>setOpen(true)}>Guardar búsqueda</button>
      ) : (
        <div className="flex flex-wrap items-center gap-2 bg-slate-50 border rounded px-3 py-2">
          <input className="border rounded px-2 py-1" placeholder="Nombre" value={name} onChange={(e)=>setName(e.target.value)} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={email} onChange={(e)=>setEmail(e.target.checked)} /> Email</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={push} onChange={(e)=>setPush(e.target.checked)} /> Push</label>
          <select className="border rounded px-2 py-1 text-sm" value={freq} onChange={(e)=>setFreq(e.target.value)}>
            <option value="immediate">Inmediata</option>
            <option value="daily">Diaria</option>
            <option value="weekly">Semanal</option>
          </select>
          <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={save}>Guardar</button>
          <button className="px-3 py-1 rounded bg-gray-200" onClick={()=>setOpen(false)}>Cancelar</button>
        </div>
      )}
    </div>
  );
}

function ScheduleForm({ onSchedule }: { onSchedule: (when: string) => void }) {
  const [dt, setDt] = useState("");
  return (
    <div className="flex gap-2 items-center">
      <input type="datetime-local" className="border rounded px-2 py-1" value={dt} onChange={(e)=>setDt(e.target.value)} />
      <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={()=> dt && onSchedule(new Date(dt).toISOString())}>Programar</button>
    </div>
  );
}
