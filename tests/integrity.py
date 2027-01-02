"""Validate the actual Pages upload, including metadata and every local destination."""
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1] / "_dist"
SITE = "https://vedalab.pages.dev"
ROUTES = {"/": "WebSite", "/about/": "ProfilePage", "/veda-8b/": "CreativeWork",
          "/campusone/": "SoftwareApplication"}
VERIFICATION = {
    "BingSiteAuth.xml": "fe30f5793cd8828d478466afe5a29607cc8036bba7becfce30744eb973e45fbc",
    "googlef74d89dabeb86ace.html": "f15d05ff6742aa1608fd12f658bc46087c077208a532c7239d8d1c84f4c6863f",
}
GOOGLE = '<meta name="google-site-verification" content="5cGa4ZA29z7egNI9knepchRznS-yiHdEsJXdY0Ie-4E">'
# Files reached by crawlers or cached links, outside the site's navigation.
EXTRA = {"_headers", ".well-known/security.txt", "robots.txt", "sitemap.xml",
         "assets/vendor/Geist-OFL.txt", "studio/cartridge.webp", "studio/phone.webp",
         "studio/terminal.webp", *VERIFICATION}


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.labels = set()
        self.refs = []
        self.verification = []
        self.canonical = []
        self.meta = {}
        self.schemas = []
        self.in_schema = False
        self.feed((ROOT / path).read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        assert len(attrs) == len(attributes), (self.path, "Duplicate attribute", tag)
        assert not any(k == "style" or k.startswith("on") for k in attrs), (self.path, tag)
        if "id" in attrs:
            assert attrs["id"] not in self.ids, (self.path, "Duplicate ID", attrs["id"])
            self.ids.add(attrs["id"])
        for attr in ("for", "aria-controls", "aria-labelledby", "aria-describedby"):
            self.labels.update(attrs.get(attr, "").split())
        if tag == "meta":
            key = attrs.get("name") or attrs.get("property")
            if key and key.lower() == "google-site-verification":
                self.verification.append(self.get_starttag_text())
            if key:
                assert key not in self.meta, (self.path, key)
                self.meta[key] = attrs.get("content")
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonical.append(attrs["href"])
        if tag == "script":
            self.in_schema = attrs.get("type") == "application/ld+json"
            assert self.in_schema or attrs.get("src"), (self.path, "Inline script")
        for key in ("href", "src"):
            if key in attrs:
                ref = attrs[key]
                if tag not in ("a", "use") and attrs.get("rel") != "canonical":
                    assert ref.startswith("/") and not ref.startswith("//"), (self.path, ref)
                self.refs.append(ref)

    def handle_data(self, data):
        if self.in_schema:
            self.schemas.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_schema = False


def metadata(route, page):
    url = SITE + route
    assert page.verification == [GOOGLE], (route, "Google verification changed")
    assert (ROOT / page.path).read_bytes().count(GOOGLE.encode()) == 1
    assert page.canonical == [url] and page.meta["og:url"] == url, route
    assert "noindex" not in page.meta.get("robots", "").lower(), route
    for key in ("description", "og:title", "og:description", "og:image:alt", "twitter:card"):
        assert page.meta[key].strip(), (route, key)
    assert page.meta["og:image"] == SITE + "/studio/garhwal.jpg"
    page.refs.append(page.meta["og:image"])
    assert all(item["@context"] == "https://schema.org" for item in page.schemas)
    primary = [s for s in page.schemas if s["@type"] == ROUTES[route]]
    assert len(primary) == 1 and primary[0]["url"] == url, (route, primary)
    if route != "/":
        crumbs = next(s for s in page.schemas if s["@type"] == "BreadcrumbList")
        assert [i["item"] for i in crumbs["itemListElement"]] == [SITE + "/", url]
    assert "/ga4-consent.js" in page.refs and "ga4-preferences" in page.ids


def main():
    assert ROOT.is_dir() and not ROOT.is_symlink(), "Run python tools/stage.py first"
    for name, digest in VERIFICATION.items():
        assert sha256((ROOT / name).read_bytes()).hexdigest() == digest, name
    files = set()
    for path in ROOT.rglob("*"):
        assert not path.is_symlink(), path
        if path.is_file():
            assert path.stat().st_size > 0, path
            files.add(path.relative_to(ROOT).as_posix())

    pages = {route: Document(route.lstrip("/") + "index.html") for route in ROUTES}
    pages["/404.html"] = Document("404.html")
    targets = EXTRA | {page.path for page in pages.values()}
    for route, page in pages.items():
        if route in ROUTES:
            metadata(route, page)
        else:
            assert page.meta["robots"] == "noindex" and not page.canonical
            assert "/ga4-consent.js" not in page.refs
        assert page.labels <= page.ids, (route, page.labels - page.ids)
        for link in page.refs:
            assert link and link.startswith(("/", "#", "https://", "mailto:")), (route, link)
            assert not link.startswith("//"), (route, link)
            target = urlsplit(urljoin(SITE + route, link))
            if target.scheme == "mailto" or target.netloc != urlsplit(SITE).netloc:
                continue
            if target.path in pages:
                assert not target.fragment or target.fragment in pages[target.path].ids, (route, link)
            else:
                targets.add(target.path.lstrip("/"))

    manifest = json.loads((ROOT / "site.webmanifest").read_text(encoding="utf-8"))
    assert manifest["start_url"] in ROUTES
    targets.update(icon["src"].lstrip("/") for icon in manifest["icons"])
    for sheet in [name for name in targets if name.endswith(".css")]:
        css = (ROOT / sheet).read_text(encoding="utf-8")
        for url in re.findall(r"""url\(['"]?([^'")]+)""", css):
            assert url.startswith("/") and not url.startswith("//"), (sheet, url)
            targets.add(url.lstrip("/"))
    assert targets <= files, ("Missing public files", sorted(targets - files))
    assert files <= targets, ("Unlinked or private files", sorted(files - targets))
    assert not any(Path(f).suffix in {".key", ".map", ".pem", ".py", ".md"} or
                   any(part.startswith((".git", ".env")) for part in Path(f).parts) for f in files)

    sitemap = ElementTree.parse(ROOT / "sitemap.xml")
    locations = [el.text for el in sitemap.findall(".//{*}loc")]
    assert sorted(locations) == sorted(SITE + route for route in ROUTES), locations
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8").splitlines()
    assert f"Sitemap: {SITE}/sitemap.xml" in robots and "Allow: /" in robots
    assert "Disallow: /" not in robots
    headers = (ROOT / "_headers").read_text(encoding="utf-8")
    for rule in ("Strict-Transport-Security:", "Content-Security-Policy: default-src 'none'",
                 "Cross-Origin-Embedder-Policy: require-corp", "Cross-Origin-Opener-Policy: same-origin",
                 "X-Content-Type-Options: nosniff", "script-src-attr 'none'", "style-src-attr 'none'"):
        assert rule in headers, rule
    assert "'unsafe-inline'" not in headers
    print(f"Verified {len(files)} public files, both ownership hashes, {len(ROUTES)} Google tags, "
          "structured data, routes, assets, indexing and headers.")


if __name__ == "__main__":
    main()
