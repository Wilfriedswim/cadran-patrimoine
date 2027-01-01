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

  // Les trois places de marché suivies pour la liste d'achat.
  const DEALS = [
    ['Chrono24', (q) => `https://www.chrono24.fr/search/index.htm?query=${q}&dosearch=true`],
    ['eBay', (q) => `https://www.ebay.fr/sch/i.html?_nkw=${q}`],
    ['Vinted', (q) => `https://www.vinted.fr/catalog?search_text=${q}&order=newest_first`]
  ];

  function fullName(brand, model = '') {
    return (model.toLowerCase().includes(brand.toLowerCase()) ? model : `${brand} ${model}`).trim();
  }

  function searchLinks(brand, model = '') {
    const query = encodeURIComponent(fullName(brand, model));
    const build = (list) => list.map(([label, url]) => ({ label, url: url(query) }));
    return { shops: build(SHOPS), sources: build(SOURCES) };
  }

  function dealLinks(brand, model) {
    const query = encodeURIComponent(fullName(brand, model));
    return DEALS.map(([label, url]) => ({ label, url: url(query) }));
  }

  function buyListText(items) {
    const lines = items.map((i) => `- ${fullName(i.brand, i.model)}`);
    return ['Cherche des opportunités pour ces montres :', ...lines].join('\n');
  }

  Object.assign(root, { searchLinks, dealLinks, buyListText, fullName });
  if (typeof module !== 'undefined') module.exports = { searchLinks, dealLinks, buyListText };
})(typeof self !== 'undefined' ? self : globalThis);
