// Book do Wesley: troca de tema por capítulo, vídeo que toca só quando aparece e "ver todo o material".
(() => {
  document.documentElement.classList.add('js');
  const dados = JSON.parse(document.getElementById('dados').textContent);
  const body = document.body;
  const raiz = document.documentElement;

  // Tema da página = capítulo que ocupa o meio da tela
  const capitulos = [...document.querySelectorAll('.capitulo')];
  const aplicarTema = (sec) => {
    const t = sec ? JSON.parse(sec.dataset.tema) : null;
    body.style.setProperty('--pagina-fundo', t ? t.fundo : '');
    body.style.setProperty('--pagina-tinta', t ? t.tinta : '');
  };
  const obsTema = new IntersectionObserver((entradas) => {
    for (const e of entradas) if (e.isIntersecting) aplicarTema(e.target);
  }, { rootMargin: '-50% 0px -50% 0px' });
  capitulos.forEach(c => obsTema.observe(c));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) aplicarTema(null); }, { rootMargin: '-50% 0px -50% 0px' })
    .observe(document.querySelector('.abertura'));
  const contato = document.querySelector('.contato');
  new IntersectionObserver(([e]) => { if (e.isIntersecting) aplicarTema(null); }, { rootMargin: '-50% 0px -50% 0px' }).observe(contato);

  let escolherDepois = () => {};
  // Passagens: cada capítulo recebe --p (0 a 1) conforme a rolagem. Nada anima sozinho.
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  const estreito = matchMedia('(max-width: 820px)');
  const comPassagem = [...document.querySelectorAll('.capitulo[data-passagem]')];
  const presos = new Set(['janela']);
  let pedido = 0;
  // Anderson: a rolagem da página rola a gravação do site dele (todo quadro do vídeo é chave, então o salto é suave).
  function rolarSite(sec, p) {
    const v = sec.querySelector('video');
    if (!v.getAttribute('src')) { v.src = v.dataset.src; v.preload = 'auto'; }
    if (!v.duration) return;
    v.pause();
    const t = Math.min(1, Math.max(0, (p - .2) / .65)) * (v.duration - .05);
    if (Math.abs(v.currentTime - t) > .02) v.currentTime = t;
  }
  const rolando = (v) => !(reduzido.matches || estreito.matches) && v.closest('[data-passagem="caminho"]');
  function medir() {
    pedido = 0;
    const parado = reduzido.matches || estreito.matches;
    const vh = innerHeight;
    for (const sec of comPassagem) {
      if (parado) { sec.style.removeProperty('--p'); continue; }
      const curso = sec.querySelector('.janela-curso') || sec;
      const r = curso.getBoundingClientRect();
      const p = presos.has(sec.dataset.passagem)
        ? -r.top / Math.max(1, r.height - vh)
        : (vh - r.top) / Math.max(1, r.height);
      const pp = Math.min(1, Math.max(0, p));
      sec.style.setProperty('--p', pp.toFixed(4));
      if (sec.dataset.passagem === 'caminho') rolarSite(sec, pp);
    }
  }
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(() => { medir(); escolherDepois(); }); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  reduzido.addEventListener('change', pedir);
  estreito.addEventListener('change', pedir);
  medir();

  // Abertura: um corte de cada trabalho; a página e a promessa vestem, em corte seco, o cliente que está passando.
  const abertura = document.querySelector('.abertura');
  const rolo = abertura.querySelector('.rolo video');
  const cortes = JSON.parse(abertura.dataset.cortes || '[]');
  let corteAtual = null;
  function marcarCorte() {
    const t = rolo.currentTime;
    let c = cortes[0];
    for (const x of cortes) if (t >= x.inicio) c = x;
    if (!c || c.id === corteAtual) return;
    corteAtual = c.id;
    abertura.style.setProperty('--ab-fundo', c.fundo);
    abertura.style.setProperty('--ab-tinta', c.tinta);
    abertura.style.setProperty('--ab-destaque', c.destaque);
    abertura.dataset.veste = c.id;
  }
  rolo.addEventListener('timeupdate', marcarCorte);
  rolo.addEventListener('seeked', marcarCorte);
  marcarCorte();
  if (!reduzido.matches) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) rolo.play().catch(() => {}); else rolo.pause();
    }, { threshold: .25 }).observe(rolo);
  }

  // Vídeos: carregam ao chegar perto; toca só o mais visível
  const videos = [...document.querySelectorAll('main video')];
  const visivel = new Map();
  // Cada vídeo começa no quadro da capa escolhida, não no quadro 0 (que costuma ser o meio de uma passagem).
  const carregar = (v) => {
    if (v.getAttribute('src') || !v.dataset.src) return;
    v.src = v.dataset.src;
    v.addEventListener('loadedmetadata', () => { if (!rolando(v)) v.currentTime = Number(v.dataset.inicio || 0); }, { once: true });
  };
  const obsPerto = new IntersectionObserver((es) => es.forEach(e => e.isIntersecting && carregar(e.target)), { rootMargin: '800px 0px' });
  // Vídeo que sai de cena volta para a capa escolhida, em vez de parar num quadro do meio da animação.
  const descansar = (v) => { v.pause(); v.removeAttribute('src'); v.load(); };
  const escolher = () => {
    if (document.querySelector('.ver-tudo[open]')) { videos.forEach(v => { if (!v.paused) descansar(v); }); return; }
    // Entre os bem visíveis, toca o mais perto do centro da tela, com preferência para a peça principal.
    let melhor = null, menor = Infinity;
    for (const v of videos) {
      if (rolando(v) || (visivel.get(v) || 0) <= 0.35) continue;
      const r = v.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2);
      const d2 = v.closest('.obra') ? d - 1e5 : d; // a peça principal do capítulo tem preferência
      if (d2 < menor) { menor = d2; melhor = v; }
    }
    for (const v of videos) {
      if (rolando(v)) continue;
      if (v === melhor) { carregar(v); v.play().catch(() => {}); } else if (!v.paused) descansar(v);
    }
  };
  escolherDepois = () => escolher();
  const obsVisivel = new IntersectionObserver((es) => {
    es.forEach(e => visivel.set(e.target, e.intersectionRatio));
    escolher();
  }, { threshold: [0, .2, .35, .5, .7, .9, 1] });
  videos.forEach(v => { obsPerto.observe(v); obsVisivel.observe(v); });

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('.som');
    if (!b) return;
    const v = b.closest('figure').querySelector('video');
    v.muted = !v.muted;
    if (!v.muted) { carregar(v); v.play().catch(() => {}); }
    b.setAttribute('aria-pressed', String(!v.muted));
    b.textContent = v.muted ? 'Ligar o som' : 'Desligar o som';
  });

  // Ver todo o material
  const dlg = document.querySelector('.ver-tudo');
  const $ = (s) => dlg.querySelector(s);
  let atual = null, indice = 0, alturaAntes = 0;

  function mostrar(i) {
    const pecas = dados[atual].pecas;
    indice = (i + pecas.length) % pecas.length;
    const p = pecas[indice];
    const palco = $('.vt-midia');
    palco.replaceChildren();
    if (p.tipo === 'video') {
      const v = document.createElement('video');
      Object.assign(v, { src: p.src, poster: p.poster, controls: true, autoplay: true, playsInline: true, loop: true });
      palco.append(v);
    } else {
      const img = document.createElement('img');
      Object.assign(img, { src: p.src, alt: p.legenda || dados[atual].nome });
      palco.append(img);
    }
    $('.vt-legenda').textContent = p.legenda;
    $('.vt-conta').textContent = `${indice + 1} de ${pecas.length}`;
    dlg.querySelectorAll('.vt-grade button').forEach((b, j) => b.setAttribute('aria-current', String(j === indice)));
    dlg.querySelector('.vt-grade button[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function abrir(id, i = 0, viaHistorico = false) {
    if (!dados[id]) return;
    atual = id;
    alturaAntes = window.scrollY;
    const t = dados[id].tema;
    dlg.style.cssText = `--fundo:${t.fundo};--tinta:${t.tinta};--destaque:${t.destaque}` +
      (t.fonteTitulo && !t.fonteTitulo.startsWith('svg:') ? `;--fonte-titulo:'${t.fonteTitulo}'` : '');
    $('.vt-nome').textContent = dados[id].nome;
    $('.vt-grade').replaceChildren(...dados[id].pecas.map((p, j) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.indice = j; b.setAttribute('aria-label', p.legenda || `Peça ${j + 1}`);
      const img = document.createElement('img'); img.loading = 'lazy'; img.alt = '';
      img.src = p.tipo === 'video' ? p.poster : p.src;
      b.append(img); li.append(b); return li;
    }));
    if (!viaHistorico) history.pushState({ verTudo: id }, '', `#ver-${id}`);
    dlg.showModal();
    escolher();
    mostrar(i);
  }

  function fechar(viaHistorico = false) {
    if (!dlg.open) return;
    $('.vt-midia').replaceChildren();
    dlg.close();
    window.scrollTo({ top: alturaAntes, behavior: 'instant' });
    if (!viaHistorico && location.hash.startsWith('#ver-')) history.back();
    escolher();
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ver]');
    if (b) abrir(b.dataset.ver, Number(b.dataset.indice || 0));
  });
  $('.vt-fechar').addEventListener('click', () => fechar());
  $('.vt-ant').addEventListener('click', () => mostrar(indice - 1));
  $('.vt-prox').addEventListener('click', () => mostrar(indice + 1));
  $('.vt-grade').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (b) mostrar(Number(b.dataset.indice));
  });
  dlg.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar(); });
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg || ev.target === $('.vt-palco')) fechar(); });
  dlg.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') mostrar(indice - 1);
    if (ev.key === 'ArrowRight') mostrar(indice + 1);
  });
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => {
    const m = location.hash.match(/^#ver-(\w+)/);
    if (m) abrir(m[1], 0, true);
    else { fechar(true); window.scrollTo({ top: alturaAntes, behavior: 'instant' }); }
  });
  const inicial = location.hash.match(/^#ver-(\w+)/);
  if (inicial) { history.replaceState(null, '', location.pathname); abrir(inicial[1]); }
})();
