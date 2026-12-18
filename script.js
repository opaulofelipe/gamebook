(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const key = 'meus-jogos-v1';
  const format = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const validCount = n => Number.isSafeInteger(n) && n >= 0;
  const validTrophies = ({ have, total }) => validCount(have) && validCount(total) && have <= total;
  const percent = ({ have, total }) => total ? 100 * have / total : 0;

  function load() {
    let data;
    try { data = JSON.parse(localStorage.getItem(key)); } catch {}
    if (!Array.isArray(data?.games)) return { games: [], p: { sort: 'recent' } };

    // Um total da coleção só identifica o jogo se ele era o único cadastrado.
    if (data.t) {
      const only = data.games.length === 1 && data.games[0];
      if (only && !only.t && validTrophies(data.t)) only.t = data.t;
      else if (data.t.have || data.t.total) data.legacyTrophies = data.t;
      delete data.t;
    }
    for (const game of data.games) {
      if (!game.t || !validTrophies(game.t)) game.t = { have: 0, total: 0 };
    }
    data.p = { sort: data.p?.sort === 'rating' ? 'rating' : 'recent' };
    return data;
  }

  let state = load();
  function save(next) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      alert('Não foi possível salvar. Verifique o espaço disponível no navegador.');
      return false;
    }
    state = next;
    render();
    return true;
  }

  navigator.storage?.persist?.().catch(() => {});
  function render() {
    const { games, p } = state;
    $('#count').textContent = games.length;
    $('#order').hidden = games.length < 2;
    $('#sort').value = p.sort;
    $('#empty').hidden = games.length > 0;
    const grid = $('#grid');
    grid.replaceChildren();
    const recent = (a, b) => b.added - a.added;
    const best = (a, b) => b.rating - a.rating || recent(a, b);
    for (const game of games.slice().sort(p.sort === 'rating' ? best : recent)) {
      const card = $('#game').content.firstElementChild.cloneNode(true);
      const el = s => card.querySelector(s);
      const { name, rating, t } = game;
      const cover = el('.cover');
      if (game.cover) {
        const img = new Image();
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = () => img.replaceWith(GameStory.placeholder(name));
        img.src = game.cover;
        cover.prepend(img);
      } else cover.prepend(GameStory.placeholder(name));
      el('.score b').textContent = format(rating);
      el('.name').textContent = name;
      el('.name').title = name;
      el('.numbers').textContent = t.have + ' / ' + t.total;
      el('.pct').textContent = format(percent(t)) + '%';
      el('.track i').style.width = percent(t) + '%';
      el('.edit').setAttribute('aria-label', `Editar ${name}, nota ${format(rating)}, ${t.have} de ${t.total} troféus`);
      el('.pencil').setAttribute('aria-label', 'Editar ' + name);
      el('.edit').onclick = el('.pencil').onclick = () => openGame(game);
      el('.story').setAttribute('aria-label', 'Compartilhar story de ' + name);
      el('.story').onclick = () => openStory(game);
      grid.append(card);
    }
  }

  $('#sort').onchange = e => {
    if (!save({ ...state, p: { sort: e.target.value } })) e.target.value = state.p.sort;
  };

  const editor = $('#dg'), form = $('#form'), submit = form.querySelector('[type=submit]');
  let editing, cover, upload = 0, confirmTimer;
  function showCover(src) {
    cover = src;
    $('#prev').hidden = !src;
    if (src) $('#prev').src = src;
    else $('#prev').removeAttribute('src');
    $('#pick span').hidden = !!src;
    $('#pick').setAttribute('aria-label', src ? 'Trocar capa' : 'Escolher capa');
  }

  function trophies() {
    const count = input => input.validity.badInput ? NaN : Number(input.value);
    return { have: count($('#have')), total: count($('#total')) };
  }
  function showProgress() {
    const t = trophies();
    $('#progress').textContent = validTrophies(t) ? format(percent(t)) + '%' : '';
  }
  $('#have').oninput = $('#total').oninput = showProgress;

  function openGame(game) {
    editing = game;
    form.reset();
    submit.disabled = false;
    $('#dgT').textContent = game ? 'Editar jogo' : 'Novo jogo';
    $('#fName').value = game?.name ?? '';
    $('#fRate').value = game ? format(game.rating) : '';
    $('#have').value = game?.t.have ?? '';
    $('#total').value = game?.t.total ?? '';
    showProgress();
    showCover(game?.cover || '');
    const old = state.legacyTrophies;
    $('#legacy').hidden = !old || !game;
    if (old && game) $('#legacy').textContent = `Total antigo da coleção: ${old.have} de ${old.total}. Informe acima apenas os troféus deste jogo.`;
    $('#err').textContent = '';
    $('#del').hidden = !game;
    $('#del').textContent = 'Excluir';
    editor.showModal();
  }

  $('#bAdd').onclick = $('#first').onclick = () => openGame();
  $('#pick').onclick = () => $('#file').click();
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 540;
      c.height = 720;
      const ctx = c.getContext('2d');
      const ratio = Math.max(c.width / img.width, c.height / img.height);
      const w = img.width * ratio, h = img.height * ratio;
      ctx.fillStyle = '#ebeae2';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
      return c.toDataURL('image/jpeg', .82);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  $('#file').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    const token = ++upload;
    e.target.value = '';
    submit.disabled = true;
    $('#err').textContent = '';
    try {
      const src = await shrink(file);
      if (token === upload) showCover(src);
    } catch {
      if (token === upload) $('#err').textContent = 'Não foi possível ler a capa. Escolha outra imagem.';
    } finally {
      if (token === upload) submit.disabled = false;
    }
  };

  form.onsubmit = e => {
    e.preventDefault();
    if (submit.disabled) return;
    const name = $('#fName').value.trim(), raw = $('#fRate').value.trim().replace(',', '.');
    const t = trophies();
    const error = msg => { $('#err').textContent = msg; };
    if (!name || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || Number(raw) > 10) {
      return error('Informe o título e uma nota de 0 a 10.');
    }
    if (!validCount(t.have) || !validCount(t.total)) return error('Use números inteiros a partir de zero para os troféus.');
    if (t.have > t.total) return error('Os troféus conquistados não podem ultrapassar o total do jogo.');
    const fields = { name, rating: Math.round(Number(raw) * 10) / 10, cover, t };
    const games = editing
      ? state.games.map(g => g.id === editing.id ? { ...g, ...fields } : g)
      : [...state.games, { ...fields, id: Date.now().toString(36), added: Date.now() }];
    if (save({ ...state, games })) editor.close();
  };
  $('#del').onclick = () => {
    if (!confirmTimer) {
      $('#del').textContent = 'Confirmar exclusão';
      confirmTimer = setTimeout(() => {
        confirmTimer = null;
        $('#del').textContent = 'Excluir';
      }, 3000);
      return;
    }
    if (save({ ...state, games: state.games.filter(g => g.id !== editing.id) })) editor.close();
  };
  editor.onclose = () => {
    upload++;
    clearTimeout(confirmTimer);
    confirmTimer = null;
  };

  const story = $('#ds'), preview = $('#simg'), download = $('#dl'), share = $('#share');
  let storyFile, generation = 0;
  function resetStory() {
    generation++;
    if (preview.src) URL.revokeObjectURL(preview.src);
    preview.removeAttribute('src');
    preview.hidden = share.hidden = true;
    download.removeAttribute('href');
    $('#shareErr').textContent = '';
    storyFile = null;
  }
  story.onclose = resetStory;

  async function openStory(game) {
    resetStory();
    const token = generation;
    const status = $('#status');
    status.hidden = false;
    status.textContent = 'Gerando imagem…';
    story.showModal();
    try {
      const png = await GameStory.draw(game);
      if (token !== generation || !story.open) return;
      const slug = game.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      download.download = (slug || 'gamebook') + '-story.png';
      preview.alt = `${game.name}, nota ${format(game.rating)}, ${game.t.have} de ${game.t.total} troféus`;
      preview.src = download.href = URL.createObjectURL(png);
      preview.hidden = false;
      status.hidden = true;
      if (navigator.share && navigator.canShare) {
        storyFile = new File([png], download.download, { type: 'image/png' });
        share.hidden = !navigator.canShare({ files: [storyFile] });
      }
    } catch {
      if (token === generation && !status.hidden) status.textContent = 'Não foi possível gerar a imagem. Feche e tente novamente.';
    }
  }
  share.onclick = async () => {
    if (!storyFile) return;
    const token = generation;
    try {
      await navigator.share({ files: [storyFile] });
    } catch (err) {
      if (err.name !== 'AbortError' && token === generation) {
        $('#shareErr').textContent = 'Não foi possível compartilhar. Salve a imagem para publicar pelo Instagram.';
      }
    }
  };

  document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());
  document.querySelectorAll('dialog').forEach(d => d.onclick = e => {
    if (e.target !== d) return;
    const rect = d.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) d.close();
  });
  render();
})();
