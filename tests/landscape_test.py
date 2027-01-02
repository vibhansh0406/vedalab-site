"""Checks for the original Garhwal landscape layers, paper grain and share print.

Run from the repository root: python tests/landscape_test.py
"""
from itertools import groupby
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
GARHWAL = ROOT / "assets" / "garhwal"
LAYER_NAMES = ("peaks", "foothills", "forest")
LAYERS = [GARHWAL / f"{name}.webp" for name in LAYER_NAMES]
PAPER = GARHWAL / "paper.webp"
SHARE = ROOT / "studio" / "garhwal.jpg"

CANVAS = (2400, 1200)
PROTECTED = (0, 0, 1120, 420)  # upper-left type area from the brief
TYPE_CLEAR = (0, 0, int(CANVAS[0] * 0.46), int(CANVAS[1] * 0.49))
SUN = (int(CANVAS[0] * 0.76), int(CANVAS[1] * 0.28))
INK = (11, 38, 54)
SKY = (246, 241, 230)
SUN_ORANGE = (244, 90, 41)


def decode(path, image_format):
    assert path.is_file(), f"missing artwork: {path.relative_to(ROOT)}"
    with Image.open(path) as opened:
        assert opened.format == image_format, (path.name, opened.format)
        opened.load()
        return opened.copy()


def max_delta(color, target):
    return max(abs(int(a) - int(b)) for a, b in zip(color, target))


def main():
    layers = [decode(path, "WEBP") for path in LAYERS]
    peaks, foothills, forest = layers

    for path, image in zip(LAYERS, layers):
        assert image.mode == "RGBA", (path.name, image.mode)
        assert image.size == CANVAS, (path.name, image.size)
        alpha = image.convert("RGBA").getchannel("A")
        assert alpha.getextrema() == (0, 255), path.name
        assert alpha.crop(PROTECTED).getextrema() == (0, 0), path.name
        assert alpha.crop(TYPE_CLEAR).getextrema() == (0, 0), path.name
        coverage = np.asarray(alpha, dtype=np.float32).mean() / 255
        assert 0.05 < coverage < 0.9, (path.name, coverage)

    # The massif peaks near 72% width and 28-36% height, with open sky where
    # the page draws its round sun at (76%, 28%).
    peak_alpha = np.asarray(peaks.getchannel("A"))
    apex_y = int(np.argmax(peak_alpha.max(axis=1) > 0))
    apex_x = float(np.median(np.flatnonzero(peak_alpha[apex_y] > 0)))
    assert 0.28 * CANVAS[1] <= apex_y <= 0.36 * CANVAS[1], apex_y
    assert 0.68 * CANVAS[0] <= apex_x <= 0.76 * CANVAS[0], apex_x
    sx, sy = SUN
    assert peak_alpha[sy - 20 : sy + 21, sx - 20 : sx + 21].max() == 0
    # Protect the lettering without trimming distant ridges into a flat shelf.
    skyline = np.argmax(peak_alpha[:, :1104] > 95, axis=0)
    longest = max(len(list(run)) for _, run in groupby(skyline))
    assert longest < 28, f"Clipped ridge: {longest} identical pixels"

    # The foreground covers the whole bottom edge in solid ink for project links.
    assert forest.getpixel((1200, 1199))[:3] == INK or max_delta(
        forest.getpixel((1200, 1199)), INK
    ) <= 5
    forest_rgba = np.asarray(forest.convert("RGBA"), dtype=np.int16)
    bottom = forest_rgba[-24:]
    assert (bottom[..., 3] == 255).all()
    assert np.abs(bottom[..., :3] - np.array(INK)).max() <= 5
    assert (np.asarray(foothills.getchannel("A"))[-1] == 255).all()

    # Subtle seamless grey grain tile.
    paper = decode(PAPER, "WEBP")
    assert paper.size == (256, 256), paper.size
    assert paper.mode in ("L", "RGB"), paper.mode
    paper_rgb = np.asarray(paper.convert("RGB"), dtype=np.float32)
    grain = paper_rgb[..., 0]
    assert np.array_equal(grain, paper_rgb[..., 1])
    assert np.array_equal(grain, paper_rgb[..., 2])
    assert 120 <= grain.mean() <= 136, grain.mean()
    assert 1.5 <= grain.std() <= 10, grain.std()
    inner_x = np.abs(grain[:, 1:] - grain[:, :-1]).mean()
    wrap_x = np.abs(grain[:, 0] - grain[:, -1]).mean()
    inner_y = np.abs(grain[1:] - grain[:-1]).mean()
    wrap_y = np.abs(grain[0] - grain[-1]).mean()
    assert wrap_x <= 1.5 * inner_x and wrap_y <= 1.5 * inner_y, (wrap_x, inner_x, wrap_y, inner_y)

    # Flattened 1200x630 share print with sky, sun, mountains and ink foot.
    share = decode(SHARE, "JPEG")
    assert share.size == (1200, 630), share.size
    assert share.mode == "RGB", share.mode
    share_px = np.asarray(share, dtype=np.int16)
    assert max_delta(share_px[24, 24], SKY) <= 18, share_px[24, 24]
    share_sun = (round(1200 * 0.76), round(630 * 0.28))
    patch = share_px[share_sun[1] - 14 : share_sun[1] + 15, share_sun[0] - 14 : share_sun[0] + 15]
    assert max_delta(patch.reshape(-1, 3).mean(axis=0), SUN_ORANGE) <= 22, patch.mean(axis=(0, 1))
    assert np.abs(share_px[-12:] - np.array(INK)).max() <= 10
    luma = share_px[..., 0] * 0.299 + share_px[..., 1] * 0.587 + share_px[..., 2] * 0.114
    assert (luma[200:500] < 185).mean() > 0.2

    layer_bytes = sum(path.stat().st_size for path in LAYERS)
    assert layer_bytes < 750_000, {p.name: p.stat().st_size for p in LAYERS}
    paper_bytes = PAPER.stat().st_size
    share_bytes = SHARE.stat().st_size
    assert paper_bytes < 100_000, paper_bytes
    assert share_bytes < 300_000, share_bytes
    assert layer_bytes + paper_bytes + share_bytes < 1_050_000

    sizes = ", ".join(f"{p.name} {p.stat().st_size // 1000} kB" for p in LAYERS)
    print(
        f"Landscape artwork checks passed ({sizes}; paper {paper_bytes // 1000} kB; "
        f"share {share_bytes // 1000} kB)."
    )


if __name__ == "__main__":
    main()
