(function(){
  async function render(container){
    const pubId = container.getAttribute('data-publication-id');
    const apiKey = container.getAttribute('data-api-key');
    const apiBase = container.getAttribute('data-api-base') || 'http://localhost:4000';
    if (!pubId || !apiKey) { container.innerHTML = '<div style="color:#b00">Faltan data-publication-id o data-api-key</div>'; return; }
    try {
      container.innerHTML = '<div style="padding:8px;color:#666">Cargando publicación…</div>';
      // Usar query apiKey (el backend lo acepta por header o query) + header de versión
      const url = apiBase + '/api/v1/publications/' + encodeURIComponent(pubId) + '?apiKey=' + encodeURIComponent(apiKey) + '&_ts=' + Date.now();
      const r = await fetch(url, { mode: 'cors', headers: { 'X-API-Version': '1' } });
      if (!r.ok) {
        const msg = 'API error ' + r.status + ' ' + (r.statusText||'');
        console.error('Embed fetch error:', msg);
        container.innerHTML = '<div style="color:#b00">' + msg + '</div>';
        return;
      }
      const text = await r.text();
      let data; try { data = JSON.parse(text); } catch { throw new Error('Respuesta no JSON: ' + text.slice(0,120)); }
      const item = data.data;
      const prefix = (u)=> u ? (String(u).startsWith('/') ? (apiBase + u) : u) : '';
      const images = (item.media || []).map(m=>prefix(m.url));
      const main = images[0] || prefix(item.ogImageUrl) || (apiBase + '/og-default.png');
      container.innerHTML = `
        <div style="border:1px solid #ddd;border-radius:8px;overflow:hidden;font-family:sans-serif;">
          <div style="height:260px;background:#f3f3f3;display:flex;align-items:center;justify-content:center;">
            <img src="${main}" alt="${escapeHtml(item.title)}" style="width:100%;height:100%;object-fit:cover" />
          </div>
          <div style="padding:12px">
            <div style="font-weight:600;font-size:18px;margin-bottom:4px">${escapeHtml(item.title)}</div>
            <div style="color:#666;font-size:12px;margin-bottom:8px">${escapeHtml(item.city||'-')} · ${escapeHtml(item.type)} · ${escapeHtml(item.operation)}</div>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div style="font-size:16px;font-weight:600">${item.price ? (escapeHtml(item.currency||'') + ' ' + item.price) : '-'}</div>
              <a href="${apiBase + '/public/seo/' + item.id}" target="_blank" style="background:#0ea5e9;color:#fff;padding:6px 10px;border-radius:6px;text-decoration:none;font-size:12px">Ver SEO</a>
            </div>
          </div>
        </div>`;
    } catch (e) {
      console.error('Embed exception:', e);
      container.innerHTML = '<div style="color:#b00">Error al cargar publicación</div>';
    }
  }

  function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;' }[c])); }

  function init(){
    document.querySelectorAll('[data-inmoapi-embed]')
      .forEach(render);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
