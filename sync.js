// Fusionne les propositions publiées avec celles du téléphone : les nouvelles passent en tête,
// les fiches connues sont actualisées sans changer leur place, les ajouts manuels sont conservés
// jusqu'à ce qu'une fiche publiée du même nom les remplace.
function nameKey(name) {
  return name.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
}

// Les saisies sont réinjectées dans le HTML : on écarte les caractères qui ouvriraient du balisage.
function customBrand({ name = '', category = 'Autre', model = '', note = '' }) {
  const clean = (text) => text.replace(/[<>"`]/g, '').replace(/'/g, '’').trim();
  const brand = clean(name);
  if (!nameKey(brand)) return null;
  return {
    id: `perso-${nameKey(brand)}`,
    custom: true,
    name: brand,
    category,
    summary: clean(note),
    watches: [{ name: clean(model) || brand, ref: '', calibre: '' }]
  };
}

function mergeBrands(local, remote) {
  const published = new Map(remote.filter((b) => b && b.id && b.name).map((b) => [b.id, b]));
  const known = new Set(local.map((b) => b.id));
  const custom = new Map(local.filter((b) => b.custom).map((b) => [nameKey(b.name), b.id]));
  const replaced = {};
  const added = [...published.values()].filter((b) => {
    if (known.has(b.id)) return false;
    const old = custom.get(nameKey(b.name));
    if (old) replaced[old] = b.id;
    return !old;
  });
  return {
    brands: [...added, ...local.map((b) => published.get(replaced[b.id] || b.id) || b)],
    added: added.length,
    replaced
  };
}

// La sauvegarde ne contient que les choix personnels : les fiches publiées reviennent par la mise à jour.
function buildBackup({ brands, seen, radar, buy, hidden }) {
  const custom = brands.filter((b) => b.custom);
  return { app: 'watchmeup', custom, seen, radar, buy, hidden };
}

// Le fichier vient de l'extérieur : identifiants filtrés et ajouts manuels repassés par customBrand.
function restoreBackup(brands, data) {
  if (data?.app !== 'watchmeup') return null;
  const list = (value) => (Array.isArray(value) ? value : []);
  const isId = (id) => typeof id === 'string' && /^[\p{L}\p{N}_-]+$/u.test(id);
  const known = new Map(brands.map((b) => [nameKey(b.name), b.id]));
  const replaced = {};
  const added = [];
  for (const b of list(data.custom)) {
    const clean = customBrand({
      name: String(b?.name || ''),
      category: String(b?.category || 'Autre').replace(/[<>"`]/g, ''),
      model: String(b?.watches?.[0]?.name || ''),
      note: String(b?.summary || '')
    });
    if (!clean) continue;
    const existing = known.get(nameKey(clean.name));
    if (existing) replaced[clean.id] = existing;
    else added.push(clean);
  }
  const ids = (value) => list(value).filter(isId).map((id) => replaced[id] || id);
  return {
    brands: [...added, ...brands],
    seen: ids(data.seen),
    radar: ids(data.radar),
    hidden: ids(data.hidden),
    buy: list(data.buy)
      .filter((x) => isId(x?.id) && typeof x.model === 'string' && !/[<>"`]/.test(x.model))
      .map((x) => ({ id: replaced[x.id] || x.id, model: x.model }))
  };
}

if (typeof module !== 'undefined') module.exports = { mergeBrands, customBrand, nameKey, buildBackup, restoreBackup };
