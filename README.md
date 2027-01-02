# Veda Lab

[Veda Lab](https://vedalab.pages.dev/) is Vibhansh Bamnia’s portfolio for AI research and software.
The site runs on Cloudflare Pages as static HTML, CSS and JavaScript.

## Run locally

From the repository root, use Python 3.12 or later:

```sh
python tools/stage.py
python tests/integrity.py
python -m http.server 8000 --bind 127.0.0.1 --directory _dist
```

Visit http://127.0.0.1:8000/. Staging replaces `_dist/` with the public files listed in
`tools/stage.py`. Rerun it after edits. The simple server is for browsing; the browser tests
also serve the site’s security policy and custom 404 response.

## Structure

- `index.html`, `home.css`, `home.mjs`: the Garhwal landscape, project demonstrations and profile summary.
- `veda-8b/`: compare four GGUF builds and copy a matching llama.cpp command. File links work without JavaScript.
- `campusone/`: calculate attendance locally for one subject. Class counts stay on the device.
- `experiments.mjs`: build selection, session restore, command copying and the attendance calculation.
- `about/`, `404.html`: academic profile and navigation for missing pages.
- `site.css`, `pages.css`, `copy.js`: shared layout, secondary pages and contact controls.
- `ga4-consent.js`: optional Google Analytics, off by default. Cloudflare Web Analytics runs separately.
- `_headers`, `.well-known/security.txt`, `robots.txt`, `sitemap.xml`: security and indexing.

## Checks

Install Google Chrome and run these commands in a Python virtual environment after staging:

```sh
python -m pip install playwright==1.66.1
python tests/integrity.py
python tests/mobile_smoke.py
python tests/home_smoke.py
python tests/pages_smoke.py
python tests/ga4_consent_smoke.py
```

Review captures in `_visual-check/`. The tests cover reflow, reduced motion, keyboard controls,
no-script fallbacks, storage and clipboard restrictions, file selection, attendance and analytics
consent. They intercept Google Analytics requests. Keep `googlef74d89dabeb86ace.html`,
`BingSiteAuth.xml` and the Google verification tag on each canonical page intact. The integrity
check validates their exact contents, structured data, links and public inventory.

## Artwork and type

The site includes the original mountain layers in `assets/garhwal/`, a 1200 × 630 share image
in `studio/garhwal.jpg` and hand-authored SVG illustrations. Older images in `studio/` remain
available for cached links. Geist is served locally under the
[SIL Open Font License](assets/vendor/Geist-OFL.txt).

The artwork is checked in. To render it again, use a separate Python 3.12 environment:

```sh
python -m pip install -r tools/landscape-requirements.txt
python tools/landscape.py --seed 117
python tests/landscape_test.py
```

To inspect a new seed without replacing the assets, add `--proofs _visual-check/proofs`
to the render command. See the [design notes](docs/superpowers/specs/2027-01-02-veda-lab-design.md)
for the composition, interaction and accessibility decisions.

## Deployment

GitHub Actions uploads `_dist/` to the existing `vedalab` Cloudflare Pages project.
For a branch preview, run **Deploy Veda Lab to Cloudflare Pages** with the feature branch
selected. Verify the preview URL, both verification responses and the 404 before approval.
The GA4 pull request workflow only runs checks. A push or merge to `main` publishes to
production. Keep the previous production deployment available for rollback.
