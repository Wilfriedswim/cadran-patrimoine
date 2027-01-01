// Fusionne les propositions publiées avec celles du téléphone : les nouvelles passent en tête,
// les fiches connues sont actualisées sans changer leur place, les ajouts manuels sont conservés.
function mergeBrands(local, remote) {
  const published = new Map(remote.filter((b) => b && b.id && b.name).map((b) => [b.id, b]));
  const known = new Set(local.map((b) => b.id));
  const added = [...published.values()].filter((b) => !known.has(b.id));
  return {
    brands: [...added, ...local.map((b) => published.get(b.id) || b)],
    added: added.length
  };
}

if (typeof module !== 'undefined') module.exports = { mergeBrands };
