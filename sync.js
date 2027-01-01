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

if (typeof module !== 'undefined') module.exports = { mergeBrands, customBrand, nameKey };
