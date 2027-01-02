// Lancer depuis le dossier app : node --test tests/app.test.js
const test = require('node:test');
const assert = require('node:assert');
const { mergeBrands, customBrand, buildBackup, restoreBackup } = require('../sync.js');
const brands = require('../data/brands.json');
const { searchLinks, dealLinks, buyListText } = require('../links.js');
const { termsIn, dailyPick } = require('../savoir.js');
const savoir = { ...require('../data/calibres.json'), ...require('../data/glossaire.json') };
const { parseFeed, pickNews } = require('../tools/actus.js');

test('sauvegarde : les choix reviennent après réinstallation, fichier étranger refusé', () => {
  const mine = customBrand({ name: 'Marque Perso', model: 'M1' });
  const backup = JSON.parse(JSON.stringify(buildBackup({
    brands: [mine, ...brands], seen: ['lemania'], radar: [mine.id], buy: [{ id: mine.id, model: 'M1' }], hidden: ['enicar']
  })));
  const restored = restoreBackup(brands, backup);
  assert.deepStrictEqual(restored.brands, [mine, ...brands]);
  assert.deepStrictEqual([restored.radar, restored.buy, restored.seen, restored.hidden],
    [[mine.id], [{ id: mine.id, model: 'M1' }], ['lemania'], ['enicar']]);

  assert.strictEqual(restoreBackup(brands, [{ id: 'x' }]), null);
  const forged = restoreBackup(brands, { app: 'watchmeup', radar: ['"><img>'], buy: [{ id: 'lemania', model: '<img src=x onerror=alert(1)>' }] });
  assert.deepStrictEqual([forged.radar, forged.buy], [[], []]);
});

test('liens de recherche : requête encodée, marque non répétée', () => {
  const { shops, sources } = searchLinks('Yema', 'Superman & Co');
  assert.ok(shops.every((l) => l.url.includes('Yema%20Superman%20%26%20Co')));
  assert.ok(sources.length);
  assert.ok(!searchLinks('Yema', 'Yema Superman').shops[0].url.includes('Yema%20Yema'));
});

test('liste d’achat : une recherche par site et un texte à envoyer', () => {
  const urls = dealLinks('Certina', 'DS').map((l) => l.url);
  assert.strictEqual(urls.length, 3);
  assert.ok(urls.every((u) => u.includes('Certina%20DS')));
  assert.match(buyListText([{ brand: 'Certina', model: 'DS' }, { brand: 'Doxa', model: '' }]), /- Certina DS\n- Doxa$/);
});

test('toute histoire de marque est sourcée (2 liens https minimum)', () => {
  for (const b of brands.filter((x) => x.history)) {
    assert.ok(b.sources?.length >= 2, b.id);
    assert.ok(b.sources.every((s) => s.title && s.url.startsWith('https://')), b.id);
  }
});

test('base de savoir : termes en mots entiers, calibres et termes sourcés et reliés', () => {
  const terms = [{ aliases: ['came'] }, { aliases: ['lunette tournante'] }];
  assert.deepStrictEqual(termsIn('Une caméra et des lunettes tournantes.', terms), []);
  assert.deepStrictEqual(termsIn('Came, puis lunette tournante.', terms), terms);

  const used = new Set(brands.flatMap((b) => b.watches.map((w) => w.calibre)));
  for (const c of savoir.calibres) assert.ok(c.match.every((m) => used.has(m)) && c.match.length, c.id);
  for (const entry of [...savoir.calibres, ...savoir.terms]) {
    assert.ok(entry.sources.length && entry.sources.every((s) => s.title && s.url.startsWith('https://')), entry.id);
  }
});

test('choix du jour : stable dans la journée, indépendant de l’ordre, change le lendemain', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const pick = (list, day, hour = 12) => dailyPick(list, new Date(2027, 0, day, hour)).id;
  assert.strictEqual(pick(items, 1, 0), pick([...items].reverse(), 1, 23));
  assert.strictEqual(new Set([1, 2, 3].map((day) => pick(items, day))).size, 3);
  assert.strictEqual(dailyPick([], new Date()), undefined);
});

test('les nouveautés passent en tête sans écraser ordre ni ajouts manuels', () => {
  const local = [{ id: 'b', name: 'B' }, { id: 'perso', name: 'Perso' }, { id: 'a', name: 'A' }];
  const remote = [{ id: 'a', name: 'A corrigé' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
  const result = mergeBrands(local, remote);
  assert.deepStrictEqual(result.brands.map((x) => x.name), ['C', 'B', 'Perso', 'A corrigé']);
  assert.strictEqual(result.added, 1);
});

test('marque ajoutée à la main : saisie neutralisée, remplacée par la fiche publiée du même nom', () => {
  assert.strictEqual(customBrand({ name: ' <> ' }), null);
  const mine = customBrand({ name: 'Nivada <img src="x">', note: "L'onde" });
  assert.ok(!/[<>"']/.test(mine.name + mine.summary));

  const local = [{ id: 'a', name: 'A' }, customBrand({ name: 'Doxa Genève' })];
  const remote = [{ id: 'a', name: 'A' }, { id: 'doxa', name: 'DOXA Geneve' }];
  const result = mergeBrands(local, remote);
  assert.deepStrictEqual(result.brands.map((x) => x.id), ['a', 'doxa']);
  assert.deepStrictEqual(result.replaced, { [local[1].id]: 'doxa' });
  assert.strictEqual(result.added, 0);
});

test('annonces repérées : modèle existant, lien https, date et réserves renseignés', () => {
  for (const p of require('../data/pepites.json')) {
    const brand = brands.find((b) => b.id === p.brandId);
    assert.ok(brand?.watches.some((w) => w.name === p.model), `${p.brandId} ${p.model}`);
    assert.match(p.url, /^https:\/\/www\.vinted\.fr\/items\/\d+/);
    assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/);
    for (const key of ['title', 'price', 'total', 'condition', 'why', 'check']) assert.ok(p[key], `${p.brandId}: ${key}`);
  }
});

test('actualités : flux lu, liens https seulement, deux par source, plus récentes en tête', () => {
  const item = (title, link, day, extra = '') => `<item><title>${title}</title><link>${link}</link><pubDate>Fri, ${day} Jan 2027 10:00:00 +0000</pubDate>${extra}</item>`;
  const xml = [
    item('<![CDATA[Nomos &#8217;27 &amp; co]]>', 'https://a.fr/1', '01', '<content:encoded><![CDATA[<img src="https://a.fr/1.jpg">]]></content:encoded>'),
    item('Piège', 'javascript:alert(1)', '01'),
    item('Programmé', 'https://a.fr/futur', '29')
  ].join('');
  const parsed = parseFeed(xml, 'A', new Date('2027-01-02'));
  assert.deepStrictEqual(parsed, [{ title: 'Nomos ’27 & co', url: 'https://a.fr/1', source: 'A', date: '2027-01-01T10:00:00.000Z', image: 'https://a.fr/1.jpg' }]);

  const at = (title, date) => ({ title, date });
  assert.deepStrictEqual(pickNews([[at('a1', '1'), at('a3', '3'), at('a4', '4')], [at('b2', '2')]]).map((x) => x.title), ['a4', 'a3', 'b2']);
});

test('brands.json : identifiants uniques et fiches complètes', () => {
  assert.strictEqual(new Set(brands.map((b) => b.id)).size, brands.length);
  for (const b of brands) {
    for (const key of ['id', 'name', 'category', 'photo', 'summary']) assert.ok(b[key], `${b.id}: ${key}`);
    if (b.website) assert.ok(b.website.url.startsWith('https://') && b.website.note, `${b.id}: website`);
  }
});
