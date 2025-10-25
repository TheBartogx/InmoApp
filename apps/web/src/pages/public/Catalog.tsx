import { useEffect, useMemo, useState } from "react";
import api from "../../lib/api";
import { useNavigate } from "react-router-dom";

type Pub = { id:number; title:string; city?:string; price?:number; currency?:string; type:string; operation:string; image?:string };

export default function Catalog() {
  const navigate = useNavigate();
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('apiKey') || '');
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [op, setOp] = useState('');
  const [type, setType] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [order, setOrder] = useState('recent');
  const [items, setItems] = useState<Pub[]>([]);
  const [loading, setLoading] = useState(false);
  // moved detail view to route /public/view/:id

  const load = async () => {
    if (!apiKey) return;
    setLoading(true);
    const res = await api.get('/v1/publications', { params: { q, city, operation: op || undefined, type: type || undefined, priceMin, priceMax, order }, headers: { 'X-API-Key': apiKey } });
    setItems(res.data.data || []);
    setLoading(false);
  };

  useEffect(() => { if (apiKey) load(); }, []); // eslint-disable-line

  const select = (p: Pub) => navigate(`/public/view/${p.id}`);

  const apiBase = 'http://localhost:4000';
  const imgSrc = (u?:string) => u ? (u.startsWith('/') ? apiBase + u : u) : '';

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-6xl mx-auto p-4 flex items-center gap-3">
          <h1 className="text-xl font-semibold">Catálogo público</h1>
          <div className="ml-auto flex items-center gap-2">
            <input className="border rounded px-2 py-1" placeholder="API Key" value={apiKey} onChange={(e)=> setApiKey(e.target.value)} />
            <button className="px-3 py-1 rounded bg-blue-600 text-white" onClick={()=>{ localStorage.setItem('apiKey', apiKey); load(); }}>Usar</button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-4 grid md:grid-cols-3 gap-6">
        <section className="md:col-span-1 bg-white rounded shadow p-3 space-y-2">
          <input className="border rounded w-full px-2 py-1" placeholder="Buscar (título/ciudad)" value={q} onChange={(e)=>setQ(e.target.value)} />
          <input className="border rounded w-full px-2 py-1" placeholder="Ciudad" value={city} onChange={(e)=>setCity(e.target.value)} />
          <select className="border rounded w-full px-2 py-1" value={op} onChange={(e)=>setOp(e.target.value)}>
            <option value="">Operación</option>
            {['VENTA','ALQUILER','TEMPORAL','PERMUTA','PREVENTA','ANTICRETICO'].map(o=> <option key={o} value={o}>{o}</option>)}
          </select>
          <select className="border rounded w-full px-2 py-1" value={type} onChange={(e)=>setType(e.target.value)}>
            <option value="">Tipo</option>
            {['DEPARTAMENTO','CASA','PH','TERRENO','OFICINA','LOCAL','DEPOSITO','COCHERA','CAMPO','HOTEL','INDUSTRIAL','OTROS'].map(t=> <option key={t} value={t}>{t}</option>)}
          </select>
          <div className="flex gap-2">
            <input className="border rounded w-full px-2 py-1" type="number" placeholder="$ Min" value={priceMin} onChange={(e)=>setPriceMin(e.target.value)} />
            <input className="border rounded w-full px-2 py-1" type="number" placeholder="$ Max" value={priceMax} onChange={(e)=>setPriceMax(e.target.value)} />
          </div>
          <select className="border rounded w-full px-2 py-1" value={order} onChange={(e)=>setOrder(e.target.value)}>
            <option value="recent">Más recientes</option>
            <option value="price_asc">Precio ↑</option>
            <option value="price_desc">Precio ↓</option>
            <option value="featured">Destacadas primero</option>
          </select>
          <button className="w-full px-3 py-2 rounded bg-blue-600 text-white" onClick={load} disabled={!apiKey || loading}>{loading? 'Cargando...' : 'Buscar'}</button>
        </section>
        <section className="md:col-span-2 bg-white rounded shadow p-3">
          {items.length === 0 ? (
            <div className="text-sm text-gray-600">No hay resultados</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((p) => (
                <div key={p.id} className="border rounded overflow-hidden shadow-sm hover:shadow-md transition">
                  <div className="h-40 bg-gray-100">
                    <img src={imgSrc((p as any).image)} alt={p.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-3">
                    <div className="font-medium truncate" title={p.title}>{p.title}</div>
                    <div className="text-xs text-gray-500 mb-2">{p.city || '-'} · {p.type} · {p.operation}</div>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-700">{p.price ? `${p.currency || ''} ${p.price}` : '-'}</div>
                      <button className="px-2 py-1 rounded bg-slate-600 text-white" onClick={()=>select(p)}>Ver</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
