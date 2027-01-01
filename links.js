// Liens de recherche préremplis : aucun compte, aucune API, les sites affichent leurs annonces du moment.
(function (root) {
  const SHOPS = [
    ['Chrono24', (q) => `https://www.chrono24.fr/search/index.htm?query=${q}&dosearch=true`],
    ['eBay', (q) => `https://www.ebay.fr/sch/i.html?_nkw=${q}`],
    ['Catawiki', (q) => `https://www.catawiki.com/fr/s?q=${q}`],
    ['Leboncoin', (q) => `https://www.leboncoin.fr/recherche?text=${q}`],
    ['Vinted', (q) => `https://www.vinted.fr/catalog?search_text=${q}`]
  ];
  const SOURCES = [
    ['Google', (q) => `https://www.google.com/search?q=${q}+montre+histoire`],
    ['Fratello', (q) => `https://www.fratellowatches.com/?s=${q}`],
    ['Worn & Wound', (q) => `https://wornandwound.com/?s=${q}`]
  ];

  function searchLinks(brand, model = '') {
    const full = model.toLowerCase().includes(brand.toLowerCase()) ? model : `${brand} ${model}`;
    const query = encodeURIComponent(full.trim());
    const build = (list) => list.map(([label, url]) => ({ label, url: url(query) }));
    return { shops: build(SHOPS), sources: build(SOURCES) };
  }

  root.searchLinks = searchLinks;
  if (typeof module !== 'undefined') module.exports = { searchLinks };
})(typeof self !== 'undefined' ? self : globalThis);
