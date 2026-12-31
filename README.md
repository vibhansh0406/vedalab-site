# Veda AI Labs (`vedalab.pages.dev`)

Official source repository for **[vedalab.pages.dev](https://vedalab.pages.dev/)** — built by **Vibhansh Bamnia**.

## Structure

- `index.html` — Homepage with interactive WebGL 3D workstation, dark `#171f24` drafting-board scroll transition, `Veda-8B` GGUF picker, and `CampusOne` attendance planner
- `veda-8b/` — `Veda-8B` open-weight reasoning model notes & build command generator
- `campusone/` — `CampusOne` Android app notes & live attendance calculator
- `about/` — Founder profile
- `studio.css`, `workbench.css` — Swiss editorial light paper (`#f7f6f1`) & dark blueprint (`#171f24`) styles
- `device.mjs`, `renderer.mjs`, `studio.mjs`, `workbench.mjs`, `experiments.mjs`, `copy.js` — Procedural 3D WebGL device meshes, CAD X-ray loupe, and interactive tools
- `googlef74d89dabeb86ace.html`, `BingSiteAuth.xml`, `robots.txt`, `sitemap.xml` — Search engine verification & indexing
- `_headers` — Cloudflare Pages security & CSP headers

## Cloudflare Pages Deployment

Connect this repository (`vibhansh0406/vedalab-site`) in Cloudflare Dashboard → **Workers & Pages**:

- **Production branch:** `main`
- **Framework preset:** `None`
- **Build command:** *(leave empty)*
- **Build output directory:** `/` *(or leave blank / root)*
