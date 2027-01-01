# Veda Lab (`vedalab.pages.dev`)

Official source repository for **[vedalab.pages.dev](https://vedalab.pages.dev/)** — built by **Vibhansh Bamnia**.

## Structure

- `index.html` — Lightweight editorial homepage with links to the GGUF picker, attendance planner and research portfolio
- `veda-8b/` — `Veda-8B` open-weight reasoning model notes & build command generator
- `campusone/` — `CampusOne` Android app notes & live attendance calculator
- `about/` — Founder profile
- `editorial.css` — Responsive dark editorial design (no runtime WebGL, external fonts or animation)
- `experiments.mjs`, `copy.js` — Lightweight interactive tools; legacy experimental graphics sources retained but not loaded
- `googlef74d89dabeb86ace.html`, `BingSiteAuth.xml`, `robots.txt`, `sitemap.xml` — Search engine verification & indexing
- `_headers` — Cloudflare Pages security & CSP headers

## Cloudflare Pages Deployment

Connect this repository (`vibhansh0406/vedalab-site`) in Cloudflare Dashboard → **Workers & Pages**:

- **Production branch:** `main`
- **Framework preset:** `None`
- **Build command:** *(leave empty)*
- **Build output directory:** `/` *(or leave blank / root)*
