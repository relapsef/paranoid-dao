import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const write = (p, s) => fs.writeFileSync(new URL(p, root), s, 'utf8');
const source = read('index.html');
const origin = 'https://paranoidao.xyz';
const locales = {
  ru: { path: '/', title: 'Paranoid DAO — маркетинговое агентство для крипто-проектов', description: 'Продвижение крипто- и AI-проектов в Telegram, X и YouTube. Подбор каналов, медиапланы, креативы и отчёты.', og: 'ru_RU' },
  en: { path: '/en/', title: 'Paranoid DAO — Crypto Marketing & Ads Agency', description: 'Crypto and AI marketing agency. We plan and run ads in 300+ Telegram, X and YouTube communities, with creatives and reporting.', og: 'en_US' },
  uk: { path: '/uk/', title: 'Paranoid DAO — маркетингове агентство для крипто-проєктів', description: 'Просування крипто- й AI-проєктів у Telegram, X та YouTube. Підбір каналів, медіаплани, креативи та звіти.', og: 'uk_UA' }
};
function dictionary(lang) {
  const match = source.match(new RegExp('const ' + lang + ' = (\\{[\\s\\S]*?^\\s*\\});', 'm'));
  if (!match) throw new Error('Missing translation dictionary ' + lang);
  return vm.runInNewContext('(' + match[1] + ')', Object.create(null));
}
const dictionaries = { en: dictionary('EN'), uk: dictionary('UK') };
const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const voidTags = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr','path','circle','rect','line','polyline','polygon','ellipse','use']);
function translateMarkup(markup, dict) {
  const edits = [];
  const stack = [];
  const tags = /<!--[\s\S]*?-->|<\/?([a-z][\w:-]*)\b[^>]*>/gi;
  let m;
  while ((m = tags.exec(markup))) {
    if (!m[1]) continue;
    const tag = m[1].toLowerCase(), raw = m[0];
    if (raw.startsWith('</')) {
      const i = stack.findLastIndex(x => x.tag === tag);
      if (i < 0) continue;
      const item = stack[i]; stack.length = i;
      if (item.key && Object.hasOwn(dict, item.key)) {
        const inner = markup.slice(item.end, m.index);
        if (item.kind === 'data-i18n' && /<[^>]+>/.test(inner)) throw new Error('Nested markup in text translation: ' + item.key);
        edits.push([item.end, m.index, item.kind === 'data-i18n-html' ? dict[item.key] : escape(dict[item.key])]);
      }
      continue;
    }
    const attr = raw.match(/\b(data-i18n(?:-html|-ph|-aria)?)="([^"]+)"/);
    if (attr && Object.hasOwn(dict, attr[2]) && (attr[1] === 'data-i18n-ph' || attr[1] === 'data-i18n-aria')) {
      const name = attr[1] === 'data-i18n-ph' ? 'placeholder' : 'aria-label';
      const re = new RegExp('\\s' + name + '="[^"]*"');
      const replacement = ' ' + name + '="' + escape(dict[attr[2]]) + '"';
      const updated = re.test(raw) ? raw.replace(re, replacement) : raw.replace(/\s*\/?>$/, end => replacement + end);
      edits.push([m.index, tags.lastIndex, updated]);
    }
    if (!voidTags.has(tag) && !raw.endsWith('/>')) {
      stack.push({ tag, end: tags.lastIndex, kind: attr?.[1], key: attr && ['data-i18n','data-i18n-html'].includes(attr[1]) ? attr[2] : null });
    }
  }
  // Apply edits backwards so offsets stay stable. Nested translations are not used by this template.
  for (const [start, end, value] of edits.sort((a,b) => b[0]-a[0])) markup = markup.slice(0,start) + value + markup.slice(end);
  return markup;
}
function headFor(html, lang) {
  const l = locales[lang];
  html = html.replace(/<html lang="[^"]*"/, '<html lang="' + lang + '"');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escape(l.title) + '</title>');
  const values = { 'og:image:alt': l.description, 'twitter:image:alt': l.description, description: l.description, 'og:locale': l.og, 'og:title': l.title, 'og:description': l.description, 'og:url': origin + l.path, 'twitter:title': l.title, 'twitter:description': l.description };
  html = html.replace(/<meta\b[^>]*>/gi, tag => {
    const key = tag.match(/(?:name|property)="([^"]+)"/)?.[1];
    return key && Object.hasOwn(values,key) ? tag.replace(/content="[^"]*"/, 'content="' + escape(values[key]) + '"') : tag;
  });
  html = html.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="' + origin + l.path + '">');
  html = html.replace(/\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '');
  const links = Object.entries(locales).map(([key, value]) => '  <link rel="alternate" hreflang="' + key + '" href="' + origin + value.path + '">');
  links.push('  <link rel="alternate" hreflang="x-default" href="' + origin + '/">');
  return html.replace('</head>', links.join('\n') + '\n</head>');
}
for (const lang of ['en','uk']) {
  const dict = dictionaries[lang];
  let html = source.split(/(<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>)/gi)
    .map((part, i) => i % 2 ? part : translateMarkup(part, dict)).join('');
  html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (all, body) => {
    const data = JSON.parse(body);
    if (data['@type'] === 'Organization') data.description = locales[lang].description;
    if (data['@type'] === 'FAQPage') data.mainEntity.forEach((q, i) => {
      q.name = dict['faq.q' + (i+1)] || q.name;
      q.acceptedAnswer.text = dict['faq.a' + (i+1)] || q.acceptedAnswer.text;
    });
    return '<script type="application/ld+json">\n' + JSON.stringify(data,null,2).replace(/</g,'\\u003c') + '\n  </script>';
  });
  html = html.replace(/(["'])([\w.-]+\.(?:png|jpg|svg|js|css|html|geojson)(?:\?[^"']*)?)\1/gi, '$1/$2$1')
    .replace(/(["'])communities\/\1/g, '$1/communities/$1');
  html = headFor(html, lang);
  html = html.replace(/(<button class="lang-toggle" id="langToggle" type="button">)RU(<\/button>)/, '$1' + (lang === 'uk' ? 'UA' : 'EN') + '$2');
  fs.mkdirSync(new URL(lang + '/', root), { recursive: true });
  write(lang + '/index.html', html);
}
const urls = Object.values(locales).map(l => '  <url><loc>' + origin + l.path + '</loc></url>');
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');
// Keep the original Russian page as the default URL and include reciprocal language links.
const updatedRoot = headFor(source, 'ru');
if (updatedRoot !== source) write('index.html', updatedRoot);

