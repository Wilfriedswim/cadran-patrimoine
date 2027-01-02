(function () {
  const STORAGE_BRANDS = 'cp_mobile_brands_v1';
  const STORAGE_SEEN = 'cp_mobile_seen_v1';
  const STORAGE_RADAR = 'cp_mobile_radar_v1';
  const STORAGE_BUY = 'cp_mobile_buy_v1';
  const STORAGE_HIDDEN = 'cp_mobile_hidden_v1';
  const DATA_URL = 'data/brands.json';
  // Jamais de photo de remplacement : montrer une autre montre induirait en erreur.
  const NO_PHOTO = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#111317"/>' +
    '<text x="100" y="105" fill="#A67231" font-family="sans-serif" font-size="15" text-anchor="middle">Photo indisponible</text></svg>'
  );

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  const state = {
    tab: 'accueil',
    category: 'Tous',
    search: '',
    brands: readJson(STORAGE_BRANDS, []),
    seen: readJson(STORAGE_SEEN, []),
    radar: readJson(STORAGE_RADAR, ['lemania', 'universal-geneve']),
    buy: readJson(STORAGE_BUY, []),
    hidden: readJson(STORAGE_HIDDEN, []),
    learnMode: 'calibres',
    learnSearch: '',
    calibres: [],
    terms: []
  };

  function persist() {
    try {
      localStorage.setItem(STORAGE_BRANDS, JSON.stringify(state.brands));
      localStorage.setItem(STORAGE_SEEN, JSON.stringify(state.seen));
      localStorage.setItem(STORAGE_RADAR, JSON.stringify(state.radar));
      localStorage.setItem(STORAGE_BUY, JSON.stringify(state.buy));
      localStorage.setItem(STORAGE_HIDDEN, JSON.stringify(state.hidden));
    } catch {}
  }

  function toast(msg) {
    const el = document.getElementById('appToast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  // Les marques retirées restent stockées : sinon la prochaine mise à jour les reproposerait.
  function shownBrands() {
    return state.brands.filter((b) => !state.hidden.includes(b.id));
  }

  function hideBrand(b) {
    if (!confirm(`Retirer ${b.name} ? Elle ne vous sera plus proposée.`)) return;
    state.hidden.push(b.id);
    state.radar = state.radar.filter((id) => id !== b.id);
    state.buy = state.buy.filter((x) => x.id !== b.id);
    persist();
    renderAll();
    toast(`${b.name} retirée`);
  }

  function restoreBrand(id) {
    state.hidden = state.hidden.filter((x) => x !== id);
    persist();
    renderAll();
  }

  function getNewBrands() {
    return shownBrands().filter((b) => !state.seen.includes(b.id));
  }

  function getArchivedBrands() {
    const q = state.search.trim().toLowerCase();
    return shownBrands().filter((b) => {
      if (state.category !== 'Tous' && b.category !== state.category) return false;
      if (!q) return true;
      return [b.name, b.origin, b.category, b.summary, ...(b.watches || []).flatMap((w) => [w.name, w.ref, w.calibre])]
        .join(' ').toLowerCase().includes(q);
    });
  }

  function toggleRadar(id) {
    if (state.radar.includes(id)) {
      state.radar = state.radar.filter((x) => x !== id);
      state.buy = state.buy.filter((x) => x.id !== id);
      toast('Retiré du Radar');
    } else {
      state.radar.push(id);
      toast('Ajouté au Radar ★');
    }
    persist();
    updateBadges();
    renderAll();
  }

  function markSeen(id) {
    if (!state.seen.includes(id)) state.seen.push(id);
    persist();
    updateBadges();
    renderAll();
  }

  function skipBrand(id) {
    const index = state.brands.findIndex((b) => b.id === id);
    if (index < 0) return;
    state.brands.push(...state.brands.splice(index, 1));
    persist();
    renderDeck();
  }

  function updateBadges() {
    const n = getNewBrands().length;
    document.getElementById('unreadBadge').textContent = n;
    document.getElementById('bottomRadarCount').textContent = state.radar.length;
  }

  function renderDeck() {
    const queue = getNewBrands();
    const stage = document.getElementById('deckStage');
    const controls = document.getElementById('deckControls');
    const counter = document.getElementById('deckCounter');
    counter.textContent = nText(queue.length);

    if (!queue.length) {
      controls.classList.add('hidden');
      stage.innerHTML = `
        <div class="w-full rounded-3xl bg-paper border border-line p-7 flex flex-col items-center justify-center text-center space-y-3">
          <div class="text-3xl text-brass">✦</div>
          <h2 class="font-serif text-2xl font-bold text-ink">Tout est à jour</h2>
          <p class="text-xs text-muted max-w-xs">Toutes les propositions ont été consultées. Les prochaines arriveront avec une mise à jour. En attendant, parcourez vos archives.</p>
          <button id="openArchivesFromEmpty" class="px-4 py-2.5 rounded-2xl bg-ink text-paper text-xs font-semibold">Voir les archives</button>
        </div>
      `;
      document.getElementById('openArchivesFromEmpty')?.addEventListener('click', () => switchTab('archives'));
      document.getElementById('newQueueList').innerHTML = '';
      return;
    }

    controls.classList.remove('hidden');
    const top = queue[0];
    const inRadar = state.radar.includes(top.id);
    const watchesHtml = (top.watches || []).map((w) => `
      <div class="flex items-center justify-between text-xs py-1 border-b border-line/60 last:border-b-0">
        <span class="font-medium text-ink">${w.name}</span>
        <span class="font-mono text-[11px] text-brassDark">${w.ref}</span>
      </div>
    `).join('');

    stage.innerHTML = `
      <article id="swipeCard" class="swipe-card w-full rounded-3xl bg-paper border border-line shadow-lg overflow-hidden flex flex-col justify-between">
        <div>
          <div class="relative h-56 bg-shell">
            <img loading="lazy" decoding="async" src="${top.photo}" alt="${top.name}" onerror="this.onerror=null;this.src='${NO_PHOTO.replace(/'/g, '%27')}'" class="w-full h-full object-cover" />
            <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-brass text-paper text-[10px] font-semibold uppercase tracking-wider">Nouvelle proposition</span>
            <button id="cardDetailBtn" class="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-shell/85 text-paper text-[11px] font-medium backdrop-blur-xs">Fiche complète</button>
          </div>
          <div class="p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="font-serif text-3xl font-bold text-ink leading-none">${top.name}</h2>
                <p class="text-xs text-muted mt-1">${top.origin} · <span class="font-mono">${top.caseSizes || '36–39 mm'}</span></p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-parchment border border-line text-[11px] font-medium">${top.category}</span>
            </div>
            <p class="text-xs text-muted leading-relaxed">${top.summary}</p>
            <div class="rounded-2xl bg-parchment/80 border border-line px-3 py-1.5">${watchesHtml}</div>
          </div>
        </div>
        <div class="px-4 pb-3 flex items-center justify-between text-[11px] text-muted">
          <span>← Passer</span>
          <span>${inRadar ? '★ Dans le Radar' : 'Glisser pour classer'}</span>
          <span>Archiver →</span>
        </div>
      </article>
    `;

    // Touch swipe support
    const card = document.getElementById('swipeCard');
    let startX = 0;
    let dx = 0;
    card.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      card.classList.add('dragging');
    }, { passive: true });
    card.addEventListener('touchmove', (e) => {
      dx = e.touches[0].clientX - startX;
      card.style.transform = `translateX(${dx}px) rotate(${dx * 0.04}deg)`;
    }, { passive: true });
    card.addEventListener('touchcancel', () => {
      card.classList.remove('dragging');
      card.style.transform = '';
      dx = 0;
    });
    card.addEventListener('touchend', () => {
      card.classList.remove('dragging');
      if (dx > 90) {
        card.style.transform = 'translateX(420px) rotate(16deg)';
        card.style.opacity = '0';
        setTimeout(() => markSeen(top.id), 180);
      } else if (dx < -90) {
        card.style.transform = 'translateX(-420px) rotate(-16deg)';
        card.style.opacity = '0';
        setTimeout(() => skipBrand(top.id), 180);
      } else {
        card.style.transform = '';
      }
      dx = 0;
    });

    document.getElementById('cardDetailBtn').addEventListener('click', () => openDetail(top.id));
    document.getElementById('skipBtn').onclick = () => skipBrand(top.id);
    document.getElementById('radarSwipeBtn').onclick = () => {
      if (!state.radar.includes(top.id)) state.radar.push(top.id);
      markSeen(top.id);
      toast(`${top.name} ajoutée au Radar ★`);
    };
    document.getElementById('archiveSwipeBtn').onclick = () => {
      markSeen(top.id);
      toast(`${top.name} archivée`);
    };

    document.getElementById('newQueueList').innerHTML = queue.slice(1, 6).map((b) => `
      <button data-open="${b.id}" class="queue-item w-full flex items-center justify-between p-3 rounded-2xl bg-paper border border-line text-left">
        <div>
          <div class="font-serif text-lg font-bold text-ink leading-none">${b.name}</div>
          <div class="text-[11px] text-muted mt-1">${b.category} · ${b.decade || 'Vintage'}</div>
        </div>
        <span class="text-xs font-mono text-brassDark">Voir →</span>
      </button>
    `).join('');
    document.querySelectorAll('.queue-item').forEach((el) => el.addEventListener('click', () => openDetail(el.dataset.open)));
  }

  function nText(n) {
    if (!n) return 'Aucune proposition non lue';
    return `${n} proposition${n > 1 ? 's' : ''} à découvrir`;
  }

  function renderChips() {
    const cats = ['Tous', 'Chronographes', 'Plongée', 'Aviation & GMT', 'Alarmes & Complications'];
    if (shownBrands().some((b) => b.category === 'Autre')) cats.push('Autre');
    if (!cats.includes(state.category)) state.category = 'Tous';
    const wrap = document.getElementById('archiveChips');
    wrap.innerHTML = cats.map((c) => `
      <button data-cat="${c}" class="chip px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border ${
        state.category === c ? 'bg-ink text-paper border-ink' : 'bg-paper text-ink border-line'
      }">${c}</button>
    `).join('');
    wrap.querySelectorAll('.chip').forEach((btn) => btn.addEventListener('click', () => {
      state.category = btn.dataset.cat;
      renderChips();
      renderArchives();
    }));
  }

  function renderArchives() {
    const list = getArchivedBrands();
    document.getElementById('archiveCountLabel').textContent = `${list.length} maison${list.length > 1 ? 's' : ''} dans l’historique`;
    document.getElementById('archiveFeed').innerHTML = list.map((b) => {
      const inRadar = state.radar.includes(b.id);
      const isUnread = !state.seen.includes(b.id);
      return `
        <article class="rounded-2xl bg-paper border border-line overflow-hidden flex gap-3 p-2.5 items-center">
          <img loading="lazy" decoding="async" src="${b.photo}" alt="${b.name}" onerror="this.onerror=null;this.src='${NO_PHOTO.replace(/'/g, '%27')}'" class="w-20 h-20 rounded-xl object-cover shrink-0 bg-shell" />
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5">
              <button data-open="${b.id}" class="open-arch font-serif text-xl font-bold text-ink truncate">${b.name}</button>
              ${isUnread ? '<span class="w-2 h-2 rounded-full bg-brass shrink-0"></span>' : ''}
            </div>
            <p class="text-[11px] text-muted truncate">${b.category} · ${b.custom ? 'Ajout personnel' : b.caseSizes || '36–39 mm'}</p>
            <p class="text-[11px] font-mono text-brassDark truncate mt-0.5">${(b.watches || []).map((w) => w.ref).join(' · ')}</p>
          </div>
          <div class="shrink-0 flex flex-col items-center gap-1">
            <button data-radar="${b.id}" aria-label="Radar" class="arch-radar px-2.5 py-2 rounded-xl border text-xs ${
              inRadar ? 'bg-brass text-paper border-brass' : 'bg-parchment text-ink border-line'
            }">★</button>
            <button data-hide="${b.id}" class="arch-hide py-2 text-[11px] text-muted underline">Retirer</button>
          </div>
        </article>
      `;
    }).join('');
    document.querySelectorAll('.open-arch').forEach((el) => el.addEventListener('click', () => openDetail(el.dataset.open)));
    document.querySelectorAll('.arch-radar').forEach((el) => el.addEventListener('click', () => toggleRadar(el.dataset.radar)));
    document.querySelectorAll('.arch-hide').forEach((el) => el.addEventListener('click', () => hideBrand(state.brands.find((b) => b.id === el.dataset.hide))));

    const hidden = state.brands.filter((b) => state.hidden.includes(b.id));
    const panel = document.getElementById('hiddenPanel');
    panel.classList.toggle('hidden', !hidden.length);
    document.getElementById('hiddenCount').textContent = hidden.length;
    document.getElementById('hiddenList').innerHTML = hidden.map((b) => `
      <div class="flex items-center justify-between gap-2 py-2 border-t border-line">
        <span class="text-sm text-ink">${b.name}</span>
        <button data-restore="${b.id}" class="restore-brand px-3 py-2 text-xs font-semibold text-brassDark">Rétablir</button>
      </div>`).join('');
    panel.querySelectorAll('.restore-brand').forEach((el) => el.addEventListener('click', () => restoreBrand(el.dataset.restore)));
  }

  function toggleBuy(id, model) {
    const same = (x) => x.id === id && x.model === model;
    if (state.buy.some(same)) {
      state.buy = state.buy.filter((x) => !same(x));
    } else {
      state.buy.push({ id, model });
      toast('Ajouté à la liste d’achat');
    }
    persist();
    renderRadar();
    if (state.buy.some(same)) {
      document.getElementById('buyList').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function findPepite(id, model) {
    return (state.pepites || []).find((x) => x.brandId === id && x.model === model);
  }

  function pepiteHtml(id, model) {
    const p = findPepite(id, model);
    if (!p) return '<p class="text-xs text-muted">Pas encore d’annonce analysée pour ce modèle : envoyez-moi votre liste avec le bouton ci-dessous.</p>';
    return `
      <div class="rounded-xl bg-parchment border border-line p-3 space-y-1.5">
        <div class="text-[11px] font-semibold uppercase tracking-wider text-brassDark">Meilleure affaire repérée le ${p.date.split('-').reverse().join('/')}</div>
        <div class="text-sm font-semibold text-ink">${p.title}</div>
        <div class="font-serif text-2xl font-bold text-ink">${p.price} <span class="font-sans text-[11px] font-normal text-muted">${p.total} · ${p.condition}</span></div>
        <p class="text-xs text-ink"><strong>Pourquoi :</strong> ${p.why}</p>
        <p class="text-xs text-muted"><strong class="text-ink">À vérifier :</strong> ${p.check}</p>
        <a href="${p.url}" target="_blank" rel="noopener" class="block text-center py-2.5 rounded-xl bg-brass text-paper text-xs font-semibold">Voir l’annonce sur Vinted ↗</a>
        <p class="text-[10px] text-muted">Prix demandé, authenticité non vérifiée. L’annonce peut être déjà vendue.</p>
      </div>`;
  }

  function buyItems() {
    return state.buy.flatMap((item) => {
      const b = state.brands.find((x) => x.id === item.id);
      return b ? [{ item, b, brand: b.name, model: item.model }] : [];
    });
  }

  function renderBuyList() {
    const section = document.getElementById('buySection');
    const items = buyItems();
    section.classList.toggle('hidden', !items.length);
    const list = document.getElementById('buyList');
    list.innerHTML = items.map(({ b, model }) => `
      <article class="rounded-2xl bg-paper border border-brass/60 p-4 space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <h3 class="font-serif text-xl font-bold text-ink leading-tight">${fullName(b.name, model)}</h3>
          <button class="buy-remove text-xs text-brassDark font-semibold">Retirer</button>
        </div>
        ${pepiteHtml(b.id, model)}
        <div class="text-[11px] font-semibold text-muted">Chercher d’autres annonces</div>
        <div class="grid grid-cols-3 gap-2">
          ${dealLinks(b.name, model).map((l) => `<a href="${l.url}" target="_blank" rel="noopener" class="text-center py-2.5 rounded-xl bg-ink text-paper text-xs font-medium">${l.label} ↗</a>`).join('')}
        </div>
        ${b.checkpoints && !findPepite(b.id, model) ? `<p class="text-xs text-muted"><strong class="text-ink">Avant d’acheter :</strong> ${b.checkpoints}</p>` : ''}
      </article>`).join('');
    list.querySelectorAll('article').forEach((card, i) => {
      const { item } = items[i];
      card.querySelector('.buy-remove').addEventListener('click', () => toggleBuy(item.id, item.model));
    });
  }

  async function shareBuyList() {
    const text = buyListText(buyItems());
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      toast('Liste copiée');
    } catch {}
  }

  function renderRadar() {
    renderBuyList();
    const items = shownBrands().filter((b) => state.radar.includes(b.id));
    const feed = document.getElementById('radarFeed');
    if (!items.length) {
      feed.innerHTML = `<div class="rounded-2xl bg-paper border border-line p-6 text-center text-xs text-muted">Aucune montre dans votre Radar pour l’instant.</div>`;
      return;
    }
    feed.innerHTML = items.map((b) => `
      <article class="rounded-2xl bg-paper border border-line p-4 space-y-2">
        <div class="flex items-center justify-between">
          <button data-open="${b.id}" class="open-rad font-serif text-2xl font-bold text-ink">${b.name}</button>
          <button data-radar="${b.id}" class="rem-rad text-xs text-brassDark font-semibold">Retirer</button>
        </div>
        <p class="text-xs text-muted">${b.summary}</p>
        <div class="text-[11px] font-semibold text-muted pt-1">Touchez ce que vous voulez acheter</div>
        <div class="flex flex-wrap gap-1.5">
          ${(b.watches?.length ? b.watches : [{ name: '' }]).map((w) => {
            const on = state.buy.some((x) => x.id === b.id && x.model === w.name);
            return `<button data-buy="${b.id}" data-model="${w.name}" aria-pressed="${on}" class="buy-chip px-3 py-2 rounded-xl border text-xs ${on ? 'bg-brass text-paper border-brass' : 'bg-parchment text-ink border-line'}">${on ? '✓' : '+'} ${[w.name || 'Toute la marque', w.ref].filter(Boolean).join(' · ')}</button>`;
          }).join('')}
        </div>
      </article>
    `).join('');
    feed.querySelectorAll('.buy-chip').forEach((el) => el.addEventListener('click', () => toggleBuy(el.dataset.buy, el.dataset.model)));
    feed.querySelectorAll('.open-rad').forEach((el) => el.addEventListener('click', () => openDetail(el.dataset.open)));
    feed.querySelectorAll('.rem-rad').forEach((el) => el.addEventListener('click', () => toggleRadar(el.dataset.radar)));
  }

  function openDetail(id) {
    const b = state.brands.find((x) => x.id === id);
    if (!b) return;
    document.getElementById('sheetCategory').textContent = `${b.category} · ${b.custom ? 'Ajout personnel' : b.decade || 'Vintage'}`;
    document.getElementById('sheetTitle').textContent = b.name;
    document.getElementById('sheetBody').innerHTML = `
      <img src="${b.photo}" alt="${b.name}" onerror="this.onerror=null;this.src='${NO_PHOTO.replace(/'/g, '%27')}'" class="w-full h-48 object-cover rounded-2xl bg-shell" />
      ${b.photoCredit ? `<p class="text-[10px] text-muted">${b.photoCredit}</p>` : ''}
      <p class="text-xs text-muted">${b.custom ? 'Marque ajoutée par vous, sans fiche vérifiée.' : `${b.origin} · Boîtiers ${b.caseSizes || '36–39 mm'}`}</p>
      <p class="text-sm text-ink leading-relaxed">${b.summary}</p>
      ${websiteLink(b)}
      ${historySection(b)}
      ${movementSection(b)}
      <div class="rounded-2xl bg-parchment border border-line px-3 pt-3">
        <div class="text-xs font-semibold uppercase tracking-wider text-brassDark">${b.custom ? 'Modèle recherché' : 'Références emblématiques'}</div>
        <p class="text-xs text-muted mt-0.5">Touchez un modèle pour le chercher ou vous documenter.</p>
        ${(b.watches || []).map((w) => {
          const links = searchLinks(b.name, w.name);
          return `
          <details class="ref-item border-b border-line/60 last:border-b-0">
            <summary class="flex items-center gap-2 py-3">
              <span class="ref-chevron text-brass text-lg leading-none transition-transform">›</span>
              <span class="flex-1 min-w-0">
                <strong class="block text-sm text-ink">${w.name}</strong>
                <span class="block text-xs text-muted">Calibre : ${w.calibre || 'non renseigné'}</span>
              </span>
              <span class="font-mono text-xs text-brassDark">${w.ref}</span>
            </summary>
            <div class="pb-3 space-y-2">
              ${calibresFor(w.calibre, state.calibres).map((c) => `
                <div class="rounded-xl bg-paper border border-line p-2.5 space-y-1">
                  <div class="text-xs font-semibold text-ink">${c.name} · <span class="text-brassDark">${c.type}</span></div>
                  <p class="text-xs text-muted leading-relaxed">${c.text}</p>
                  ${sourceList(c.sources)}
                </div>`).join('')}
              ${linkGroup('Chercher à l’achat', links.shops, 'bg-ink text-paper border-ink')}
              ${linkGroup('Se documenter', links.sources, 'bg-paper text-ink border-line')}
            </div>
          </details>`;
        }).join('')}
      </div>
      <div class="rounded-2xl bg-parchment border border-line p-3">
        <div class="text-[11px] font-semibold uppercase tracking-wider text-ink mb-1">Points de vigilance</div>
        <p class="text-xs text-muted">${b.checkpoints || 'Vérifier cadran, poussoirs et calibre.'}</p>
      </div>
      ${ficheTerms(b)}
      <button id="sheetRadarBtn" class="w-full py-3 rounded-2xl bg-ink text-paper text-xs font-semibold">
        ${state.radar.includes(b.id) ? 'Retirer du Radar' : 'Ajouter au Radar ★'}
      </button>
      ${b.custom ? '<button id="sheetDeleteBtn" class="w-full py-2 text-xs font-semibold text-muted">Supprimer cette marque</button>' : ''}
    `;
    document.getElementById('sheetDeleteBtn')?.addEventListener('click', () => removeCustomBrand(b));
    const radarBtn = document.getElementById('sheetRadarBtn');
    radarBtn.onclick = () => {
      toggleRadar(b.id);
      radarBtn.textContent = state.radar.includes(b.id) ? 'Retirer du Radar' : 'Ajouter au Radar ★';
    };
    const sheet = document.getElementById('detailSheet');
    sheet.classList.remove('hidden');
    sheet.firstElementChild.scrollTop = 0;
  }

  function websiteLink(b) {
    if (b.custom) return '';
    if (!b.website) return '<p class="text-xs text-muted">Pas de site officiel identifié pour cette marque.</p>';
    return `
      <a href="${b.website.url}" target="_blank" rel="noopener" class="block rounded-2xl bg-paper border border-brass px-4 py-3">
        <span class="block text-sm font-semibold text-brassDark">Site officiel ↗</span>
        <span class="block text-xs text-muted">${new URL(b.website.url).hostname.replace(/^www\./, '')} · ${b.website.note}</span>
      </a>`;
  }

  function movementSection(b) {
    const calibre = (b.watches || []).flatMap((w) => calibresFor(w.calibre, state.calibres))[0];
    if (!calibre) return '';
    return `
      <div class="rounded-2xl bg-paper border border-line p-4">
        <div class="text-xs font-semibold uppercase tracking-wider text-brassDark mb-2">Son mouvement</div>
        <div class="font-serif text-xl font-bold text-ink">${calibre.name}</div>
        <p class="text-xs text-brassDark font-semibold">${calibre.type}</p>
        <p class="text-xs text-muted leading-relaxed mt-1.5">${calibre.text}</p>
        ${sourceList(calibre.sources)}
      </div>`;
  }

  function sourceList(sources = []) {
    const safe = sources.filter((s) => s.url.startsWith('https://'));
    return `
      <details>
        <summary class="text-xs font-semibold text-brassDark py-2">Sources (${safe.length})</summary>
        ${safe.map((s) => `<a href="${s.url}" target="_blank" rel="noopener" class="block text-xs text-muted underline py-2">${s.title}</a>`).join('')}
      </details>`;
  }

  function termItem(t) {
    return `
      <details class="ref-item rounded-2xl bg-paper border border-line px-3">
        <summary class="flex items-center gap-2 py-3">
          <span class="ref-chevron text-brass text-lg leading-none transition-transform">›</span>
          <strong class="text-sm text-ink">${t.term}</strong>
        </summary>
        <div class="pb-2 space-y-1">
          <p class="text-xs text-ink leading-relaxed">${t.definition}</p>
          ${t.buyer_tip ? `<p class="text-xs text-muted leading-relaxed"><strong>À l’achat :</strong> ${t.buyer_tip}</p>` : ''}
          ${sourceList(t.sources)}
        </div>
      </details>`;
  }

  function ficheTerms(b) {
    const text = [b.summary, b.checkpoints, ...(b.history || []), ...(b.watches || []).map((w) => w.name)].join(' ');
    const found = termsIn(text, state.terms);
    if (!found.length) return '';
    return `
      <div class="space-y-2">
        <div class="text-xs font-semibold uppercase tracking-wider text-brassDark">Vocabulaire de cette fiche</div>
        ${found.map(termItem).join('')}
      </div>`;
  }

  function renderLearn() {
    document.querySelectorAll('.learn-mode').forEach((btn) => {
      const active = btn.dataset.learn === state.learnMode;
      btn.className = `learn-mode py-2.5 rounded-xl border text-xs font-semibold ${active ? 'bg-ink text-paper border-ink' : 'bg-paper text-ink border-line'}`;
    });
    const q = state.learnSearch.trim().toLowerCase();
    const feed = document.getElementById('learnFeed');
    const empty = '<div class="rounded-2xl bg-paper border border-line p-6 text-center text-xs text-muted">Aucun résultat.</div>';

    if (state.learnMode === 'terms') {
      const list = state.terms
        .filter((t) => !q || [t.term, t.definition, ...t.aliases].join(' ').toLowerCase().includes(q))
        .sort((x, y) => x.term.localeCompare(y.term, 'fr'));
      feed.innerHTML = list.map(termItem).join('') || empty;
      return;
    }

    const list = state.calibres
      .filter((c) => !q || [c.name, c.type, c.text].join(' ').toLowerCase().includes(q))
      .sort((x, y) => x.name.localeCompare(y.name, 'fr', { numeric: true }));
    feed.innerHTML = list.map((c) => {
      const brands = shownBrands().filter((b) => (b.watches || []).some((w) => c.match.includes(w.calibre)));
      return `
        <details class="ref-item rounded-2xl bg-paper border border-line px-3">
          <summary class="flex items-center gap-2 py-3">
            <span class="ref-chevron text-brass text-lg leading-none transition-transform">›</span>
            <span class="flex-1 min-w-0">
              <strong class="block text-sm text-ink">${c.name}</strong>
              <span class="block text-xs text-muted">${c.type}</span>
            </span>
          </summary>
          <div class="pb-2 space-y-2">
            <p class="text-xs text-ink leading-relaxed">${c.text}</p>
            <div class="flex flex-wrap gap-2">
              ${brands.map((b) => `<button data-open="${b.id}" class="open-learn px-3 py-2 rounded-xl bg-parchment border border-line text-xs font-medium text-ink">${b.name} →</button>`).join('')}
            </div>
            ${sourceList(c.sources)}
          </div>
        </details>`;
    }).join('') || empty;
    feed.querySelectorAll('.open-learn').forEach((el) => el.addEventListener('click', () => openDetail(el.dataset.open)));
  }

  // Contenu venu de sites tiers : toujours échappé avant affichage.
  function newsCard() {
    const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const items = (state.news || []).filter((x) => x.url?.startsWith('https://'));
    const lead = items.find((x) => x.image) || items[0];
    if (!lead) return '';
    const meta = (x) => `${esc(x.source)} · ${new Date(x.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
    const link = (x, classes, body) => `<a href="${esc(x.url)}" target="_blank" rel="noopener" class="${classes}">${body}</a>`;
    return `
      <div class="h-80 rounded-3xl overflow-hidden bg-shell text-paper shadow-lg flex flex-col">
        ${link(lead, 'relative block flex-1 min-h-0', `
          ${lead.image ? `<img src="${esc(lead.image)}" alt="" onerror="this.remove()" class="absolute inset-0 w-full h-full object-cover" />` : ''}
          <span class="absolute inset-0 bg-gradient-to-t from-shell via-shell/40 to-transparent"></span>
          <span class="absolute inset-x-0 bottom-0 block px-4 pb-2">
            <span class="block text-[10px] font-mono uppercase tracking-wider text-white/75">${meta(lead)}</span>
            <span class="block font-serif text-2xl font-bold leading-tight line-clamp-2">${esc(lead.title)}</span>
          </span>`)}
        ${items.filter((x) => x !== lead).slice(0, 2).map((x) => link(x, 'block px-4 py-2.5 border-t border-white/15', `
          <span class="block text-xs font-semibold leading-snug line-clamp-2">${esc(x.title)}</span>
          <span class="block text-[10px] text-brass mt-0.5">${meta(x)} ↗</span>`)).join('')}
      </div>`;
  }

  function renderHome() {
    const home = document.getElementById('viewAccueil');
    const today = new Date();
    const star = dailyPick(shownBrands().filter((b) => b.history), today);
    if (!star) {
      home.innerHTML = '<div class="rounded-2xl bg-paper border border-line p-6 text-center text-xs text-muted">Chargement des fiches…</div>';
      return;
    }
    const fallback = NO_PHOTO.replace(/'/g, '%27');
    const unread = getNewBrands().length;
    const term = dailyPick(state.terms, today);
    const radar = state.brands.filter((b) => state.radar.includes(b.id));
    const universes = [...new Set(shownBrands().map((b) => b.category))];
    const title = (text) => `<h2 class="text-xs font-semibold uppercase tracking-wider text-brassDark mb-2">${text}</h2>`;
    const heading = (text, hint) => `
      <div class="flex items-end justify-between gap-2 mb-2">
        <h1 class="font-serif text-2xl font-bold text-ink leading-tight">${text}</h1>
        ${hint ? `<span class="text-[11px] font-semibold text-brassDark pb-0.5">${hint}</span>` : ''}
      </div>`;
    const news = newsCard();
    const scrolled = home.querySelector('.home-carousel')?.scrollLeft;

    home.innerHTML = `
      <div>
        <p class="text-xs text-muted first-letter:uppercase mb-1">${today.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <div class="home-carousel flex items-start gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar">
          ${news ? `
            <div class="w-full shrink-0 snap-start">
              ${heading('L’actu horlogère', 'Maison du jour →')}
              ${news}
            </div>` : ''}
          <div class="w-full shrink-0 snap-start">
            ${heading('La maison du jour', news ? '← Actus' : '')}
            <button data-open="${star.id}" class="home-open relative block w-full h-80 rounded-3xl overflow-hidden bg-shell text-left shadow-lg active:scale-[0.99] transition">
              <img loading="lazy" decoding="async" src="${star.photo}" alt="${star.name}" onerror="this.onerror=null;this.src='${fallback}'" class="absolute inset-0 w-full h-full object-cover" />
              <span class="absolute inset-0 bg-gradient-to-t from-shell via-shell/55 to-transparent"></span>
              <span class="absolute inset-x-0 bottom-0 block p-4 text-paper">
                <span class="block text-[10px] font-mono uppercase tracking-wider text-white/75">${star.category} · ${star.decade || 'Vintage'}</span>
                <span class="block font-serif text-4xl font-bold leading-none mt-1">${star.name}</span>
                <span class="block text-xs text-white/85 leading-relaxed mt-2 line-clamp-2">${star.summary}</span>
                <span class="inline-block mt-3 px-3.5 py-2 rounded-xl bg-brass text-xs font-semibold">Lire son histoire →</span>
              </span>
            </button>
            ${star.photoCredit ? `<p class="text-[10px] text-muted mt-1">${star.photoCredit}</p>` : ''}
          </div>
        </div>
      </div>
      ${unread ? `
        <button data-go="nouveautes" class="home-go w-full flex items-center justify-between p-4 rounded-2xl bg-ink text-paper text-left">
          <span><strong class="block text-sm">${nText(unread)}</strong><span class="text-xs text-white/65">À classer : Radar ou archives</span></span>
          <span class="text-brass text-xl">→</span>
        </button>` : ''}
      <div>
        ${title('Mon Radar')}
        ${radar.length ? `
          <div class="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4">
            ${radar.map((b) => `
              <button data-open="${b.id}" class="home-open w-32 shrink-0 rounded-2xl bg-paper border border-line overflow-hidden text-left">
                <img loading="lazy" decoding="async" src="${b.photo}" alt="${b.name}" onerror="this.onerror=null;this.src='${fallback}'" class="w-full h-24 object-cover bg-shell" />
                <span class="block px-2.5 py-2 font-serif text-base font-bold text-ink truncate">${b.name}</span>
              </button>`).join('')}
          </div>` : '<p class="text-xs text-muted">Touchez ★ sur une maison pour la suivre ici.</p>'}
      </div>
      ${term ? `
        <div>
          ${title('Le mot du jour')}${termItem(term)}
          <div class="flex justify-between">
            <button data-library="terms" class="home-library pt-2 text-xs font-semibold text-brassDark">Tout le glossaire →</button>
            <button data-library="calibres" class="home-library pt-2 text-xs font-semibold text-brassDark">Tous les calibres →</button>
          </div>
        </div>` : ''}
      <div>
        ${title('Explorer par univers')}
        <div class="grid grid-cols-2 gap-2">
          ${universes.map((c) => `
            <button data-universe="${c}" class="home-universe p-3 rounded-2xl bg-paper border border-line text-left">
              <strong class="block font-serif text-lg text-ink leading-tight">${c}</strong>
              <span class="text-xs text-muted">${shownBrands().filter((b) => b.category === c).length} maisons →</span>
            </button>`).join('')}
        </div>
      </div>
    `;

    home.querySelectorAll('.home-open').forEach((el) => el.addEventListener('click', () => openDetail(el.dataset.open)));
    home.querySelectorAll('.home-go').forEach((el) => el.addEventListener('click', () => switchTab(el.dataset.go)));
    home.querySelectorAll('.home-library').forEach((el) => el.addEventListener('click', () => {
      state.learnMode = el.dataset.library;
      state.learnSearch = '';
      document.getElementById('learnSearch').value = '';
      renderLearn();
      switchTab('apprendre');
    }));
    home.querySelectorAll('.home-universe').forEach((el) => el.addEventListener('click', () => {
      state.category = el.dataset.universe;
      state.search = '';
      document.getElementById('archiveSearch').value = '';
      renderChips();
      renderArchives();
      switchTab('archives');
    }));
  }

  async function loadKnowledge() {
    try {
      const [{ calibres }, { terms }] = await Promise.all(['data/calibres.json', 'data/glossaire.json'].map(async (url) => {
        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok) throw new Error(response.status);
        return response.json();
      }));
      state.calibres = calibres;
      state.terms = terms;
      renderLearn();
      renderHome();
    } catch {}
  }

  async function loadNews() {
    try {
      const response = await fetch('data/actus.json', { cache: 'no-cache' });
      if (!response.ok) return;
      const news = await response.json();
      if (JSON.stringify(news) === JSON.stringify(state.news)) return;
      state.news = news;
      renderHome();
    } catch {}
  }

  async function loadPepites() {
    try {
      const response = await fetch('data/pepites.json', { cache: 'no-cache' });
      if (!response.ok) return;
      state.pepites = await response.json();
      renderBuyList();
    } catch {}
  }

  function historySection(b) {
    if (!b.history?.length) return '';
    return `
      <div class="space-y-2">
        <div class="text-xs font-semibold uppercase tracking-wider text-brassDark">Histoire</div>
        ${b.history.map((p) => `<p class="text-sm text-ink leading-relaxed">${p}</p>`).join('')}
        ${sourceList(b.sources)}
      </div>`;
  }

  function linkGroup(title, links, style) {
    return `
      <div>
        <div class="text-xs font-semibold text-muted mb-1.5">${title}</div>
        <div class="flex flex-wrap gap-2">
          ${links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl border text-xs font-medium ${style}">${l.label} ↗</a>`).join('')}
        </div>
      </div>`;
  }

  function addCustomBrand(event) {
    event.preventDefault();
    const form = event.target;
    const brand = customBrand(Object.fromEntries(new FormData(form)));
    if (!brand) return toast('Indiquez le nom de la marque');
    const existing = state.brands.find((b) => nameKey(b.name) === nameKey(brand.name));
    if (!existing) {
      state.brands.push({ ...brand, photo: NO_PHOTO });
      state.seen.push(brand.id);
      state.radar.push(brand.id);
      persist();
      renderAll();
    }
    const restored = existing && state.hidden.includes(existing.id);
    if (restored) restoreBrand(existing.id);
    form.reset();
    document.getElementById('addBrandPanel').open = false;
    document.activeElement?.blur();
    toast(restored ? `${existing.name} rétablie` : existing ? 'Marque déjà référencée' : `${brand.name} ajoutée au Radar ★`);
    if (existing) openDetail(existing.id);
  }

  function removeCustomBrand(b) {
    if (!confirm(`Supprimer ${b.name} de l’application ?`)) return;
    const others = (id) => id !== b.id;
    state.brands = state.brands.filter((x) => others(x.id));
    state.seen = state.seen.filter(others);
    state.radar = state.radar.filter(others);
    state.buy = state.buy.filter((x) => others(x.id));
    persist();
    renderAll();
    document.getElementById('detailSheet').classList.add('hidden');
    toast('Marque supprimée');
  }

  function switchTab(tab) {
    state.tab = tab;
    window.scrollTo(0, 0);
    document.getElementById('appViewport').scrollTop = 0;
    document.getElementById('viewAccueil').classList.toggle('hidden', tab !== 'accueil');
    document.getElementById('viewNouveautes').classList.toggle('hidden', tab !== 'nouveautes');
    document.getElementById('viewArchives').classList.toggle('hidden', tab !== 'archives');
    document.getElementById('viewRadar').classList.toggle('hidden', tab !== 'radar');
    document.getElementById('viewApprendre').classList.toggle('hidden', tab !== 'apprendre');
    document.querySelectorAll('.app-nav').forEach((btn) => {
      const active = btn.dataset.tab === (tab === 'apprendre' ? 'accueil' : tab);
      btn.className = `app-nav flex flex-col items-center py-1.5 rounded-xl transition ${active ? 'text-ink bg-parchment font-semibold' : 'text-muted font-medium'}`;
    });
  }

  function renderAll() {
    updateBadges();
    renderHome();
    renderDeck();
    renderChips();
    renderArchives();
    renderRadar();
    renderLearn();
  }

  async function syncProposals() {
    try {
      const response = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!response.ok) throw new Error(response.status);
      const firstLaunch = !state.brands.length;
      const { brands, added, replaced } = mergeBrands(state.brands, await response.json());
      const changed = JSON.stringify(brands) !== JSON.stringify(state.brands);
      if (!changed) return;
      state.brands = brands;
      state.radar = state.radar.map((id) => replaced[id] || id);
      state.seen = state.seen.map((id) => replaced[id] || id);
      state.buy = state.buy.map((x) => ({ ...x, id: replaced[x.id] || x.id }));
      state.hidden = state.hidden.map((id) => replaced[id] || id);
      persist();
      renderAll();
      if (added && !firstLaunch) toast(`${added} nouvelle(s) proposition(s)`);
    } catch {
      if (!state.brands.length) toast('Connexion requise au premier lancement');
    }
  }

  // Events
  document.querySelectorAll('.app-nav').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  document.getElementById('archiveSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderArchives();
  });
  document.querySelectorAll('.learn-mode').forEach((btn) => btn.addEventListener('click', () => {
    state.learnMode = btn.dataset.learn;
    renderLearn();
  }));
  document.getElementById('addBrandForm').addEventListener('submit', addCustomBrand);
  document.getElementById('shareBuyBtn').addEventListener('click', shareBuyList);
  document.getElementById('learnBackBtn').addEventListener('click', () => switchTab('accueil'));
  document.getElementById('learnSearch').addEventListener('input', (e) => {
    state.learnSearch = e.target.value;
    renderLearn();
  });
  document.getElementById('markAllSeenBtn').addEventListener('click', () => {
    state.seen = state.brands.map((b) => b.id);
    persist();
    renderAll();
    toast('Toutes les propositions archivées');
  });
  document.getElementById('closeSheetBtn').addEventListener('click', () => document.getElementById('detailSheet').classList.add('hidden'));
  document.getElementById('installGuideBtn').addEventListener('click', () => document.getElementById('installSheet').classList.remove('hidden'));
  document.getElementById('closeInstallBtn').addEventListener('click', () => document.getElementById('installSheet').classList.add('hidden'));

  document.getElementById('backupBtn').addEventListener('click', async () => {
    const file = new File([JSON.stringify(buildBackup(state))], 'watchmeup-sauvegarde.json', { type: 'application/json' });
    // Sur iPhone, le téléchargement direct est peu fiable en mode installé : on passe par la feuille de partage.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {}
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
    toast('Sauvegarde téléchargée');
  });

  const restoreInput = document.getElementById('restoreInput');
  document.getElementById('restoreBtn').addEventListener('click', () => restoreInput.click());
  restoreInput.addEventListener('change', async () => {
    const file = restoreInput.files[0];
    if (!file) return;
    let restored = null;
    try {
      restored = restoreBackup(state.brands, JSON.parse(await file.text()));
    } catch {}
    restoreInput.value = '';
    if (!restored) return toast('Fichier non reconnu');
    if (!confirm('Remplacer votre Radar et vos listes par cette sauvegarde ?')) return;
    Object.assign(state, restored);
    persist();
    renderAll();
    toast('Sauvegarde restaurée');
  });

  // L'iPhone garde l'application en mémoire : on rafraîchit la maison du jour et les données au retour.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      renderHome();
      syncProposals();
      loadNews();
    }
  });

  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
    document.getElementById('installGuideBtn').classList.add('hidden');
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  navigator.storage?.persist?.();

  if (state.brands.length) renderAll();
  syncProposals();
  loadKnowledge();
  loadPepites();
  loadNews();
})();
