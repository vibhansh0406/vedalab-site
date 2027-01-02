"""Build the direct-upload directory from public files only. No bundler required."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "_dist"
PUBLIC = (
    "index.html", "about/index.html", "campusone/index.html", "veda-8b/index.html", "404.html",
    "BingSiteAuth.xml", "googlef74d89dabeb86ace.html", "robots.txt", "sitemap.xml",
    "_headers", ".well-known/security.txt",
    "site.css", "home.css", "pages.css", "home.mjs", "experiments.mjs", "copy.js", "ga4-consent.js",
    "favicon.ico", "favicon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png",
    "site.webmanifest", "assets/vendor/geist.woff2", "assets/vendor/Geist-OFL.txt",
    "assets/garhwal/peaks.webp", "assets/garhwal/foothills.webp", "assets/garhwal/forest.webp",
    "assets/garhwal/paper.webp", "studio/garhwal.jpg",
    # Older social posts can still point directly to these images.
    "studio/cartridge.webp", "studio/phone.webp", "studio/terminal.webp",
)


def main():
    if OUTPUT.is_symlink() or OUTPUT.resolve() != OUTPUT:
        raise ValueError("Refusing to replace a linked _dist directory")
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    for name in PUBLIC:
        source = ROOT / name
        if source.resolve() != source or not source.is_file() or not source.is_relative_to(ROOT):
            raise ValueError(f"Missing or linked public file: {name}")
        target = OUTPUT / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    print(f"Staged {len(PUBLIC)} public files in _dist.")


if __name__ == "__main__":
    main()
