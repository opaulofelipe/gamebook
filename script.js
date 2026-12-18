(() => {
'use strict';
const $ = s => document.querySelector(s), K = 'meus-jogos-v1';
let S = { games: [], t: { have: 0, total: 0 }, p: { sort: 'recent', title: 'Meus jogos', order: 'rating', count: 8 } }, edit = null, cover = '', blob = null, tok = 0;
try { const d = JSON.parse(localStorage.getItem(K)); if (d) S = { ...S, ...d, t: { ...S.t, ...d.t }, p: { ...S.p, ...d.p } }; } catch {}
const save = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch { alert('Sem espaço para salvar. Remova algum jogo e tente de novo.'); } };
const f1 = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
navigator.storage?.persist?.();

/* ---------- lista ---------- */
function render() {
  $('#count').textContent = S.games.length;
  $('#sort').textContent = 'Ordenar por: ' + (S.p.sort === 'rating' ? 'maiores notas' : 'mais recentes');
  const g = $('#grid'); g.innerHTML = '';
  $('#empty').hidden = S.games.length > 0;
  [...S.games].sort(S.p.sort === 'rating' ? (a, b) => b.rating - a.rating || b.added - a.added : (a, b) => b.added - a.added).forEach(x => {
    const b = document.createElement('button'), c = document.createElement('div'), m = document.createElement('div');
    b.className = 'card'; c.className = 'cover'; m.className = 'meta';
    if (x.cover) { const im = new Image(); im.src = x.cover; im.alt = ''; c.append(im); } else c.textContent = x.name[0].toUpperCase();
    m.innerHTML = '<span class="name"></span><span class="score"></span>';
    m.children[0].textContent = x.name; m.children[1].textContent = f1(x.rating);
    b.append(c, m); b.onclick = () => openGame(x.id); g.append(b);
  });
}
$('#sort').onclick = () => { S.p.sort = S.p.sort === 'rating' ? 'recent' : 'rating'; save(); render(); };

/* ---------- troféus ---------- */
function prog() {
  const { have: h, total: t } = S.t, p = t > 0 ? Math.min(100, h / t * 100) : 0;
  $('#fill').style.width = p + '%'; $('#pct').textContent = f1(p) + '%'; $('#prog').setAttribute('aria-valuenow', Math.round(p));
}
const fit = e => e.style.width = Math.max(1, e.value.length) * .62 + .25 + 'em';
['have', 'total'].forEach(k => {
  const e = $('#' + k); e.value = S.t[k]; fit(e);
  e.oninput = () => { S.t[k] = Math.max(0, parseInt(e.value) || 0); fit(e); prog(); save(); };
  e.onblur = () => { e.value = S.t[k]; fit(e); };
});

/* ---------- adicionar / editar ---------- */
const dg = $('#dg'), prev = $('#prev');
function showCover() { prev.hidden = !cover; if (cover) prev.src = cover; $('#pick span').hidden = !!cover; }
function openGame(id) {
  edit = id || null; const g = S.games.find(x => x.id === id);
  $('#dgT').textContent = g ? 'Editar jogo' : 'Novo jogo';
  $('#fName').value = g ? g.name : ''; $('#fRate').value = g ? g.rating : ''; $('#err').textContent = '';
  cover = g ? g.cover : ''; showCover(); $('#del').hidden = !g; $('#del').textContent = 'Excluir'; dg.showModal();
}
$('#bAdd').onclick = () => openGame();
$('#pick').onclick = () => $('#file').click();
function shrink(f) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(f), i = new Image();
    i.onload = () => {
      URL.revokeObjectURL(u);
      const c = document.createElement('canvas'); c.width = 360; c.height = 480;
      const x = c.getContext('2d'), r = Math.max(360 / i.width, 480 / i.height), w = i.width * r, h = i.height * r;
      x.fillStyle = '#cdd2d8'; x.fillRect(0, 0, 360, 480); x.drawImage(i, (360 - w) / 2, (480 - h) / 2, w, h);
      ok(c.toDataURL('image/jpeg', .82));
    };
    i.onerror = no; i.src = u;
  });
}
$('#file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { cover = await shrink(f); showCover(); $('#err').textContent = ''; } catch { $('#err').textContent = 'Não consegui ler essa imagem.'; }
  e.target.value = '';
};
$('#form').onsubmit = e => {
  e.preventDefault();
  const name = $('#fName').value.trim(), r = parseFloat($('#fRate').value);
  if (!name || isNaN(r) || r < 0 || r > 10) { $('#err').textContent = 'Informe o nome e uma nota de 0 a 10.'; return; }
  const rating = Math.round(r * 10) / 10;
  if (edit) Object.assign(S.games.find(x => x.id === edit), { name, rating, cover });
  else S.games.push({ id: Date.now().toString(36), name, rating, cover, added: Date.now() });
  save(); render(); dg.close();
};
$('#del').onclick = e => {
  const b = e.target;
  if (b.dataset.s) { S.games = S.games.filter(x => x.id !== edit); save(); render(); dg.close(); delete b.dataset.s; }
  else { b.dataset.s = 1; b.textContent = 'Confirmar exclusão'; setTimeout(() => { delete b.dataset.s; b.textContent = 'Excluir'; }, 3000); }
};
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

/* ---------- imagem para stories (1080x1920) ---------- */
async function draw({ title, order, count }) {
  await Promise.all(['800 100px Archivo', '500 40px Archivo'].map(f => document.fonts.load(f))).catch(() => {});
  const W = 1080, H = 1920, P = 84, IW = W - 2 * P, INK = '#e4e7ea', DIM = 'rgba(228,231,234,.68)', F = 'Archivo,system-ui,sans-serif';
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); };
  x.fillStyle = '#2540ff'; x.fillRect(0, 0, W, H); x.textAlign = 'left';
  x.fillStyle = INK; x.font = `800 46px ${F}`; x.fillText(title.trim() || 'Meus jogos', P, 262, IW - 180);
  x.textAlign = 'right'; x.fillStyle = DIM; x.font = `500 40px ${F}`; x.fillText(new Date().getFullYear(), W - P, 262);
  const { have: h, total: t } = S.t, p = t > 0 ? Math.min(1, h / t) : 0;
  x.textAlign = 'left'; x.fillText('Troféus conquistados', P, 392);
  x.fillStyle = INK; x.font = `800 190px ${F}`; x.fillText(String(h), P, 520); const hw = x.measureText(String(h)).width;
  x.fillStyle = DIM; x.font = `500 72px ${F}`; x.fillText('/ ' + t, P + hw + 24, 520);
  x.textAlign = 'right'; x.fillStyle = INK; x.font = `800 64px ${F}`; x.fillText(f1(p * 100) + '%', W - P, 520);
  x.fillStyle = 'rgba(228,231,234,.25)'; rr(P, 556, IW, 28, 3); x.fill();
  x.fillStyle = INK; rr(P, 556, Math.max(0, IW * p), 28, 3); x.fill();
  const L = [...S.games].sort(order === 'rating' ? (a, b) => b.rating - a.rating || b.added - a.added : (a, b) => b.added - a.added).slice(0, count);
  const imgs = await Promise.all(L.map(g => g.cover ? new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = g.cover; }) : null));
  if (!L.length) { x.textAlign = 'center'; x.fillStyle = DIM; x.font = `500 48px ${F}`; x.fillText('Adicione jogos para vê-los aqui', W / 2, 1100); return c; }
  const n = L.length, cols = n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), gap = cols === 3 ? 28 : 22, names = n <= 8, lh = names ? 54 : 0, rg = 34, top = 650, av = 1022;
  let cw = (IW - gap * (cols - 1)) / cols, ch = cw * 4 / 3;
  if (rows * (ch + lh) + (rows - 1) * rg > av) { ch = (av - (rows - 1) * rg) / rows - lh; cw = ch * .75; }
  const gh = rows * (ch + lh) + (rows - 1) * rg, gw = cols * cw + (cols - 1) * gap, ox = P + (IW - gw) / 2, oy = top + (av - gh) / 2;
  L.forEach((g, i) => {
    const cx = ox + (i % cols) * (cw + gap), cy = oy + Math.floor(i / cols) * (ch + lh + rg);
    x.save(); rr(cx, cy, cw, ch, 6); x.clip(); x.fillStyle = '#cdd2d8'; x.fillRect(cx, cy, cw, ch);
    if (imgs[i]) x.drawImage(imgs[i], cx, cy, cw, ch);
    else { x.font = `800 ${cw * .5}px ${F}`; x.fillStyle = 'rgba(16,26,51,.55)'; x.textAlign = 'center'; x.fillText(g.name[0].toUpperCase(), cx + cw / 2, cy + ch / 2 + cw * .17); }
    x.restore();
    const r = f1(g.rating); x.font = `800 26px ${F}`; const bw = x.measureText(r).width + 24;
    x.fillStyle = '#101a33'; rr(cx + 10, cy + ch - 50, bw, 40, 4); x.fill();
    x.fillStyle = INK; x.textAlign = 'left'; x.fillText(r, cx + 22, cy + ch - 21);
    if (names) {
      x.font = `500 30px ${F}`; x.fillStyle = INK; let nm = g.name;
      if (x.measureText(nm).width > cw) { while (nm.length > 1 && x.measureText(nm + '…').width > cw) nm = nm.slice(0, -1); nm = nm.trimEnd() + '…'; }
      x.fillText(nm, cx, cy + ch + 38);
    }
  });
  return c;
}
const ds = $('#ds');
async function story() {
  const t = ++tok, c = await draw(S.p); if (t !== tok) return;
  const b = await new Promise(r => c.toBlob(r, 'image/png')); if (t !== tok) return;
  blob = b; const im = $('#simg'), old = im.src; im.src = URL.createObjectURL(b); if (old.startsWith('blob:')) URL.revokeObjectURL(old);
}
$('#bStory').onclick = () => { $('#sTitle').value = S.p.title; $('#sOrder').value = S.p.order; $('#sCount').value = S.p.count; ds.showModal(); story(); };
['sTitle', 'sOrder', 'sCount'].forEach(id => $('#' + id).oninput = () => {
  Object.assign(S.p, { title: $('#sTitle').value, order: $('#sOrder').value, count: +$('#sCount').value }); save();
  clearTimeout(story.t); story.t = setTimeout(story, 250);
});
const file = () => new File([blob], 'meus-jogos-story.png', { type: 'image/png' });
if (navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })) $('#share').hidden = false;
$('#share').onclick = () => { if (blob) navigator.share({ files: [file()] }).catch(() => {}); };
$('#dl').onclick = () => {
  if (!blob) return; const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'meus-jogos-story.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

render(); prog();
})();
