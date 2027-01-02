// Lit les flux RSS horlogers et écrit data/actus.json : titre, lien, source, date et image seulement.
// Lancé par .github/workflows/actus.yml ; à la main : node tools/actus.js
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const FEEDS = [
  { source: 'Les Rhabilleurs', url: 'https://www.lesrhabilleurs.com/feed' },
  { source: 'Passion Horlogère', url: 'https://www.passion-horlogere.com/feed/' },
  { source: 'Montres-de-luxe', url: 'https://www.montres-de-luxe.com/xml/syndication.rss' }
];
const PER_SOURCE = 2;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' };

function decode(text = '') {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/&([a-z]+);/gi, (all, name) => ENTITIES[name] ?? all)
    .trim();
}

function parseFeed(xml, source, now = new Date()) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).flatMap((item) => {
    const tag = (name) => decode(item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]);
    const title = tag('title');
    const url = tag('link');
    const date = new Date(tag('pubDate') || tag('dc:date'));
    if (!title || !url.startsWith('https://') || Number.isNaN(date.getTime()) || date > now) return [];
    const image = tag('photo:imgsrc') ||
      decode(item.match(/(?:<enclosure[^>]+url=|<media:(?:content|thumbnail)[^>]+url=|<img[^>]+src=)["']([^"']+)/)?.[1]);
    return [{ title, url, source, date: date.toISOString(), image: image.startsWith('https://') ? image : '' }];
  });
}

// Les plus récents de chaque source, pour qu'un site très prolifique n'occupe pas tout le pavé.
function pickNews(lists) {
  const newest = (a, b) => b.date.localeCompare(a.date);
  return lists.flatMap((list) => [...list].sort(newest).slice(0, PER_SOURCE)).sort(newest);
}

function main() {
  const target = path.join(__dirname, '..', 'data', 'actus.json');
  const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : [];
  const lists = FEEDS.map(({ source, url }) => {
    try {
      const xml = execFileSync('curl', ['-fsSL', '-m', '30', '-A', 'CadranPatrimoine/1.0', url], { encoding: 'utf8', maxBuffer: 20e6 });
      const items = parseFeed(xml, source);
      if (items.length) return items;
      throw new Error('aucun article lisible');
    } catch (error) {
      console.warn(`${source} : ${error.message}`);
      // Une source en panne garde ses derniers articles.
      return previous.filter((x) => x.source === source);
    }
  });
  const items = pickNews(lists);
  if (!items.length) throw new Error('Aucun article : fichier conservé');
  fs.writeFileSync(target, `${JSON.stringify(items, null, 2)}\n`);
  console.log(`${items.length} articles`);
}

if (require.main === module) main();
module.exports = { parseFeed, pickNews };
