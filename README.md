# Paranoid DAO

Marketing agency for crypto and AI projects. Static portfolio site.

Live: https://paranoidao.xyz

## Stack

Plain HTML/CSS/JS. The SEO pages are generated with Node.js, without npm dependencies.

## Structure

- `index.html` — main page (RU/EN/UK, dark/light theme)
- `communities/index.html` — community network page
- `communities.html` — redirect to `/communities/`
- `style.css`, inline JS in `index.html`
- `robots.txt`, `sitemap.xml`, `CNAME`, `_headers`

## Language pages and sitemap

The Russian homepage stays at `/`. English and Ukrainian versions live at `/en/` and `/uk/`. Edit `index.html` and its translation dictionaries, then run `node scripts/build-seo.mjs`. The script regenerates the localized pages, metadata and sitemap. Netlify runs it during deployment. Commit the generated files alongside source changes.

The channels page remains `noindex` and is excluded from the sitemap.

## Visual assets

- `globe.js` renders the dotted globe using `land-110m.geojson` from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain.
- `lunar-quarter.jpg` — [NASA Scientific Visualization Studio, Moon phases](https://svs.gsfc.nasa.gov/5587/), rendered lunar imagery.

## Contacts

Telegram: [@paranoiddao_mirror](https://t.me/paranoiddao_mirror) · [@relapseqq](https://t.me/relapseqq)
X: [@shikigamiWW](https://x.com/shikigamiWW) · mashiros17s@gmail.com

© Paranoid DAO
