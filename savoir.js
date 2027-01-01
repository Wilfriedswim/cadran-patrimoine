// Rapprochement entre les fiches et la base de savoir (calibres, glossaire).
(function (root) {
  function calibresFor(calibre, calibres) {
    return calibres.filter((c) => c.match.includes(calibre));
  }

  // Mot entier (accents compris), pluriel toléré : « came » ne doit pas matcher « caméra ».
  function termsIn(text, terms) {
    const haystack = text.toLowerCase();
    return terms.filter((t) => t.aliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}s?(?![\\p{L}\\p{N}])`, 'u').test(haystack);
    }));
  }

  // Même choix toute la journée, sur tous les téléphones, quel que soit l'ordre local des fiches.
  function dailyPick(items, date) {
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    return [...items].sort((a, b) => a.id.localeCompare(b.id))[day % items.length];
  }

  const api = { calibresFor, termsIn, dailyPick };
  if (typeof module !== 'undefined') module.exports = api;
  else Object.assign(root, api);
})(this);
