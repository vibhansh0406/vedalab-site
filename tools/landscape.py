"""Original Garhwal sunrise landscape for the Veda Lab portfolio.

Everything here is drawn procedurally from one integer seed: fractal ridgelines,
hill-shaded relief, layered haze, conifer silhouettes and print grain. No stock
imagery, text or image service is involved.

Rebuild the published assets (winning seed, chosen from the offline sweep):

    python tools/landscape.py --seed 117

Explore other compositions without touching the published files:

    python tools/landscape.py --sweep DIR --start 100 --count 20
    python tools/landscape.py --seed 117 --proofs DIR
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
ART_DIR = ROOT / "assets" / "garhwal"
SHARE_PATH = ROOT / "studio" / "garhwal.jpg"

W, H = 2400, 1200
SKY = "#f6f1e6"
SUN = "#f45a29"
INK = "#0b2636"
SELECTED_SEED = 117

F32 = np.float32


def rgb(value: str) -> np.ndarray:
    value = value.lstrip("#")
    return np.array([int(value[i : i + 2], 16) for i in (0, 2, 4)], dtype=F32)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    if np.ndim(t) == 2:
        t = t[..., None]
    return a + (b - a) * t


def ramp(t, stops):
    positions = np.array([p for p, _ in stops], dtype=F32)
    colors = np.stack([rgb(c) for _, c in stops])
    flat = np.clip(t, 0.0, 1.0).ravel()
    out = np.empty(flat.shape + (3,), dtype=F32)
    for channel in range(3):
        out[:, channel] = np.interp(flat, positions, colors[:, channel])
    return out.reshape(t.shape + (3,))


class Noise:
    """Seeded 2D gradient noise with a 256-period permutation lattice."""

    def __init__(self, seed):
        rng = np.random.default_rng(seed)
        perm = rng.permutation(256).astype(np.int32)
        self.perm = np.concatenate([perm, perm])
        angles = rng.uniform(0.0, 2.0 * np.pi, 256).astype(F32)
        self.gx = np.cos(angles).astype(F32)
        self.gy = np.sin(angles).astype(F32)

    def _dot(self, ix, iy, dx, dy):
        h = self.perm[(self.perm[ix & 255] + iy) & 255]
        return self.gx[h] * dx + self.gy[h] * dy

    def noise(self, x, y):
        x = np.asarray(x, dtype=F32)
        y = np.asarray(y, dtype=F32)
        xi = np.floor(x)
        yi = np.floor(y)
        xf = (x - xi).astype(F32)
        yf = (y - yi).astype(F32)
        ix = xi.astype(np.int32)
        iy = yi.astype(np.int32)
        u = xf * xf * xf * (xf * (xf * 6.0 - 15.0) + 10.0)
        v = yf * yf * yf * (yf * (yf * 6.0 - 15.0) + 10.0)
        n00 = self._dot(ix, iy, xf, yf)
        n10 = self._dot(ix + 1, iy, xf - 1.0, yf)
        n01 = self._dot(ix, iy + 1, xf, yf - 1.0)
        n11 = self._dot(ix + 1, iy + 1, xf - 1.0, yf - 1.0)
        nx0 = n00 + u * (n10 - n00)
        nx1 = n01 + u * (n11 - n01)
        return ((nx0 + v * (nx1 - nx0)) * 1.45).astype(F32)


def fbm(noise, x, y, octaves=4, gain=0.5, lacunarity=2.0):
    total = np.zeros(np.broadcast(x, y).shape, dtype=F32)
    amp, norm, freq = 1.0, 0.0, 1.0
    for octave in range(octaves):
        total += amp * noise.noise(
            np.asarray(x) * freq + 19.3 * octave, np.asarray(y) * freq - 7.1 * octave
        )
        norm += amp
        amp *= gain
        freq *= lacunarity
    return (total / norm).astype(F32)


def ridged(noise, x, y, octaves=5, gain=0.52, lacunarity=2.03, sharp=1.0):
    """Ridged multifractal in [0, 1]; sharp crests along noise zero-crossings."""
    x = np.asarray(x, dtype=F32)
    y = np.asarray(y, dtype=F32)
    total = np.zeros(x.shape, dtype=F32)
    weight = np.ones(x.shape, dtype=F32)
    amp, norm, freq = 1.0, 0.0, 1.0
    for octave in range(octaves):
        n = noise.noise(x * freq + 23.7 * octave, y * freq + 11.9 * octave)
        r = np.clip(1.0 - np.abs(n) * 1.6, 0.0, 1.0) ** sharp
        total += amp * r * weight
        weight = np.clip(0.35 + 0.9 * r, 0.0, 1.0)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return (total / norm).astype(F32)


def ridgeline(noise, x, octaves=5, gain=0.55, lacunarity=2.02, sharp=1.0):
    """One-dimensional cusped noise in [0, 1] for serrated crests."""
    total = np.zeros(x.shape, dtype=F32)
    weight = np.ones(x.shape, dtype=F32)
    amp, norm, freq = 1.0, 0.0, 1.0
    for octave in range(octaves):
        n = noise.noise(x * freq + 17.3 * octave, 3.7 + 0.61 * octave)
        r = np.clip(1.0 - np.abs(n) * 1.7, 0.0, 1.0) ** sharp
        total += amp * r * weight
        weight = np.clip(0.4 + 0.85 * r, 0.0, 1.0)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return (total / norm).astype(F32)


# ---------------------------------------------------------------------------
# Peaks: the snow-and-rock massif and the pale ranges behind it
# ---------------------------------------------------------------------------

SNOW_RAMP = [
    (0.00, "#2f567c"),
    (0.18, "#547fa6"),
    (0.38, "#8fb1cd"),
    (0.55, "#bfd2dd"),
    (0.68, "#e6e3dd"),
    (0.80, "#f7ead7"),
    (0.90, "#ffdcb9"),
    (1.00, "#ffc99e"),
]
ROCK_RAMP = [
    (0.00, "#0c2034"),
    (0.22, "#153149"),
    (0.45, "#24445f"),
    (0.64, "#3d5d79"),
    (0.78, "#677486"),
    (0.88, "#9a7d76"),
    (1.00, "#cf9273"),
]
HAZE = rgb("#d9ddd2")


def massif_profile(seed):
    """Art-directed skyline control points for the main right-hand massif."""
    rng = np.random.default_rng([seed, 11])
    cx = 1728.0 + rng.uniform(-10.0, 10.0)
    apex = 376.0 + rng.uniform(-5.0, 7.0)
    run = rng.uniform(1.04, 1.21)
    # name, dx, dy, jitter_x, jitter_y; walks left foot -> summit -> right foot.
    points = [
        ("foot_l", -800, 410, 0, 0),
        (None, -684, 327, 15, 12),
        (None, -615, 278, 15, 16),
        (None, -565, 293, 14, 18),
        (None, -502, 269, 14, 18),
        (None, -465, 227, 14, 18),
        (None, -410, 251, 12, 16),
        (None, -350, 205, 10, 14),
        (None, -316, 212, 10, 14),
        (None, -284, 174, 8, 12),
        ("shoulder_l", -266, 150, 8, 14),
        (None, -241, 177, 7, 10),
        (None, -226, 171, 7, 10),
        (None, -205, 139, 6, 10),
        (None, -176, 118, 6, 10),
        ("spire", -146, 83, 7, 14),
        (None, -132, 112, 6, 10),
        (None, -111, 117, 5, 8),
        (None, -96, 98, 5, 7),
        (None, -72, 62, 4, 6),
        (None, -46, 28, 4, 5),
        (None, -22, 8, 3, 4),
        ("summit", 0, 0, 0, 0),
        (None, 20, 22, 3, 4),
        (None, 38, 50, 4, 5),
        (None, 56, 60, 5, 7),
        (None, 76, 98, 5, 7),
        (None, 100, 88, 5, 7),
        ("shoulder_r", 128, 62, 6, 10),
        (None, 158, 82, 6, 8),
        (None, 184, 114, 6, 8),
        (None, 212, 122, 7, 10),
        (None, 244, 160, 8, 10),
        (None, 282, 182, 8, 12),
        (None, 326, 142, 10, 14),
        (None, 378, 186, 12, 16),
        (None, 438, 203, 14, 18),
        (None, 506, 176, 16, 20),
        (None, 582, 251, 18, 20),
        (None, 662, 216, 18, 22),
        ("foot_r", 750, 325, 0, 0),
    ]
    xs, ys, names = [], [], {}
    for index, (name, dx, dy, jx, jy) in enumerate(points):
        xs.append(cx + dx * run + rng.uniform(-jx, jx))
        ys.append(apex + dy + rng.uniform(-jy, jy))
        if name:
            names[name] = index
    order = np.argsort(xs)
    xs = np.array([xs[i] for i in order], dtype=F32)
    ys = np.array([ys[i] for i in order], dtype=F32)
    rank = {int(original): new for new, original in enumerate(order)}
    for i in range(1, len(xs)):
        xs[i] = max(xs[i], xs[i - 1] + 1.5)
    features = {name: (float(xs[rank[i]]), float(ys[rank[i]])) for name, i in names.items()}
    return xs, ys, features


def render_peaks(seed, scale=1.0):
    # Only the band between sky and forest needs the expensive relief pass.
    top, bottom = round(300 * scale), round(880 * scale)
    w, h = round(W * scale), bottom - top
    x = ((np.arange(w, dtype=F32) + 0.5) / scale).astype(F32)
    y = ((np.arange(top, bottom, dtype=F32) + 0.5) / scale).astype(F32)
    X, Y = np.meshgrid(x, y)

    rng = np.random.default_rng([seed, 21])
    n_env = Noise([seed, 31])
    n_r1 = Noise([seed, 32])
    n_r2 = Noise([seed, 33])
    n_r3 = Noise([seed, 34])
    n_big = Noise([seed, 35])
    n_band = Noise([seed, 36])
    n_fine = Noise([seed, 37])
    n_warp = Noise([seed, 38])
    n_far = Noise([seed, 39])

    # --- main massif silhouette -------------------------------------------
    px, py, features = massif_profile(seed)
    sky_raw = PchipInterpolator(px, py)(np.clip(x, px[0], px[-1])).astype(F32)
    sky_env = np.where((x >= px[0]) & (x <= px[-1]), sky_raw, 1.0e6)
    cx, apex = features["summit"]
    sx = features["spire"][0]
    rx_ = features["shoulder_r"][0]
    lx_ = features["shoulder_l"][0]
    # Teeth get larger around the summit and its shoulders.
    teeth_env = (
        36.0
        - 14.0 * np.exp(-(((x - cx) / 160.0) ** 2))
        + 14.0 * np.exp(-(((x - sx) / 68.0) ** 2))
        + 11.0 * np.exp(-(((x - rx_) / 84.0) ** 2))
        + 7.0 * np.exp(-(((x - lx_) / 70.0) ** 2))
    )
    teeth_env *= smoothstep(1050.0, 1250.0, x)
    teeth = ridgeline(n_env, (x - 1100.0) / 76.0, octaves=6, gain=0.56, sharp=1.15)
    teeth_hi = ridgeline(n_env, (x - 700.0) / 25.0 + 5.0, octaves=4, gain=0.5, sharp=1.45)
    sky_main = sky_env - teeth_env * ((teeth - 0.36) * 1.8 + (teeth_hi - 0.35) * 0.80)
    sky_main = np.maximum(sky_main, 601.0 - 260.0 * smoothstep(1104.0, 1500.0, x))

    # --- pale distant ridges to the left ----------------------------------
    fx = np.array([-60, 80, 230, 390, 560, 730, 900, 1080, 1260, 1450, 1660, 1900], dtype=F32)
    far_shift = rng.uniform(-18.0, 18.0)
    fy_base = np.array([705, 662, 632, 690, 716, 652, 706, 674, 726, 690, 738, 748], dtype=F32)
    fy = fy_base + far_shift + rng.uniform(-12.0, 12.0, fx.shape)
    for index in (0, 2, 5):
        fy[index] = max(fy[index], 634.0)
    far_env = PchipInterpolator(fx, fy)(np.clip(x, fx[0], fx[-1])).astype(F32)
    far_teeth = ridgeline(n_far, x / 58.0 + 3.0, octaves=5, gain=0.56, sharp=1.2)
    far_fine = ridgeline(n_far, x / 19.0 + 9.0, octaves=3, gain=0.5, sharp=1.35)
    sky_far = far_env - 34 * (far_teeth - 0.36) - 12 * (far_fine - 0.36)
    sky_far = np.maximum(sky_far, 601.0)

    # Faintest back range, barely dusted with blue.
    gxk = np.array([-60, 150, 330, 520, 720, 920, 1120, 1340, 1560, 1800], dtype=F32)
    gyb = np.array([672, 640, 613, 645, 672, 624, 612, 541, 485, 696], dtype=F32)
    gyk = gyb + 0.6 * far_shift + rng.uniform(-7.0, 7.0, gxk.shape)
    ghost_env = PchipInterpolator(gxk, gyk)(np.clip(x, gxk[0], gxk[-1])).astype(F32)
    ghost_teeth = ridgeline(n_far, x / 66.0 + 11.0, octaves=4, gain=0.52, sharp=1.15)
    ghost_fine = ridgeline(n_far, x / 24.0 + 17.0, octaves=3, gain=0.5, sharp=1.3)
    sky_ghost = ghost_env - 37.0 * (ghost_teeth - 0.36) - 14.0 * (ghost_fine - 0.36)
    # Compress the last few metres of relief near the title boundary.
    limit = 598.0 - 220.0 * smoothstep(1104.0, 1500.0, x)
    sky_ghost = limit + 12.0 * np.logaddexp(0, (sky_ghost - limit) / 12.0)

    aa = 1.15 / scale

    # --- ghost range --------------------------------------------------------
    ghost_depth = Y - sky_ghost[None, :]
    ghost_cov = smoothstep(-aa, aa, ghost_depth)
    ghost_shade = np.clip(
        0.48 + 0.46 * fbm(n_far, X / 130.0 - 4.0, Y / 82.0, octaves=2), 0.0, 1.0
    )
    ghost_col = ramp(ghost_shade, [(0.0, "#c0cdd2"), (0.55, "#d4dad5"), (1.0, "#e8e3d5")])
    ghost_alpha = ghost_cov * (1.0 - smoothstep(4.0, 105.0, ghost_depth)) * 0.92
    ghost_alpha *= 1.0 - smoothstep(1360.0, 1680.0, X)

    # --- distant range colouring ------------------------------------------
    far_depth = Y - sky_far[None, :]
    far_cov = smoothstep(-aa, aa, far_depth)
    far_relief = ridged(n_far, X / 85.0, Y / 58.0 + 4.0, octaves=4, gain=0.5, sharp=1.1)
    far_relief2 = fbm(n_far, X / 150.0 + 8.0, Y / 95.0, octaves=3)
    far_shade = np.clip(0.50 + 0.42 * (far_relief - 0.38) + 0.16 * far_relief2, 0.0, 1.0)
    far_col = ramp(far_shade, [(0.0, "#89a4b3"), (0.45, "#b3c3c7"), (0.78, "#d3d6cd"), (1.0, "#eee5d2")])
    far_haze = smoothstep(0.0, 150.0, far_depth)
    far_col = mix(far_col, rgb("#e7e4d8"), far_haze * 0.72)
    far_alpha = far_cov * (1.0 - 0.88 * smoothstep(6.0, 135.0, far_depth))
    far_alpha *= 1.0 - smoothstep(1180.0, 1500.0, X)

    # --- main massif interior relief --------------------------------------
    depth = Y - sky_main[None, :]
    inside = smoothstep(-aa, aa, depth)

    depth_c = np.maximum(depth, 0.0)
    # Fan the striations outward, then break their edges with shorter cuts.
    warp_x = 28.0 * fbm(n_warp, X / 160.0, Y / 140.0, octaves=5, gain=0.63)
    warp_x -= (Y - apex) * np.tanh((X - cx) / (104 + np.abs(Y - apex)))
    warp_y = 18.0 * fbm(n_warp, X / 90.0 + 7.3, Y / 96.0 - 2.9, octaves=4)

    # Macro forms: broad domes at the summit, spire and shoulders.
    Z = np.zeros((h, w), dtype=F32)
    relief_peaks = [
        (features["summit"], 470.0, 270.0, 445.0),
        (features["spire"], 250.0, 152.0, 238.0),
        (features["shoulder_r"], 285.0, 188.0, 268.0),
        (features["shoulder_l"], 140.0, 168.0, 188.0),
    ]
    for (pkx, pky), height, rdx, rdy in relief_peaks:
        dx = X - pkx
        dy = Y - (pky + 28.0)
        rr = np.sqrt((dx / rdx) ** 2 + (dy / rdy) ** 2)
        Z += height * np.exp(-np.power(rr, 1.6))

    # Broad downhill-stretched relief gives the planes; finer ribs are kept
    # for engraving and snow couloirs instead of noisy shading.
    butt = ridged(
        n_r1,
        (X + 0.70 * warp_x) / 125.0,
        (Y + 0.50 * warp_y + 0.30 * depth_c) / 330.0,
        octaves=2,
        gain=0.45,
        sharp=1.0,
    )
    spur = ridged(
        n_r2,
        (X + 0.85 * warp_x) / 46.0,
        (Y + 0.70 * warp_y + 0.36 * depth_c) / 158.0,
        octaves=2,
        gain=0.44,
        sharp=1.05,
    )
    chute = ridged(
        n_r3,
        (X + 1.05 * warp_x) / 34.0,
        (Y + 0.95 * warp_y + 0.40 * depth_c) / 138.0,
        octaves=2,
        gain=0.5,
        sharp=1.0,
    )
    density = 0.55 + 0.45 * (fbm(n_band, X / 250.0 + 3.0, Y / 290.0 - 5.0, octaves=2) * 0.5 + 0.5)
    Z += 95.0 * density * butt + 28.0 * density * spur
    Z += 10.0 * fbm(n_big, X / 210.0, Y / 260.0, octaves=2)
    cut = fbm(n_fine, (X + warp_x) / 10.0, (Y + warp_y) / 21, octaves=3, gain=0.58)
    Z += 5 * cut

    gy, gx = np.gradient(Z, 1.0 / scale)
    gmag = np.sqrt(gx * gx + gy * gy)
    norm = np.sqrt(gmag * gmag + 1.0)

    light = np.array([0.64, -0.28, 0.71], dtype=F32)
    light /= np.linalg.norm(light)
    ndl = (-gx * light[0] - gy * light[1] + light[2]) / norm
    ndl = gaussian_filter(ndl, sigma=0.54 * scale)
    lo, hi = np.percentile(ndl[inside > 0.5], [2.5, 97.5])
    tone = np.clip((ndl - lo) / (hi - lo), 0.0, 1.0)

    # Crisp posterisation for a printed, ink-on-paper feel.
    bands = 5.0
    scaled = tone * bands
    base = np.floor(scaled)
    tone = (base + smoothstep(0.40, 0.60, scaled - base)) / bands

    # Rock versus snow: exposed buttresses, broad bands and the lower faces
    # stay rock; crests, couloirs and high benches hold snow.
    elev = np.clip((1120.0 - Y) / 760.0, 0.0, 1.0)
    band = fbm(n_band, X / 230.0 + 4.0, Y / 320.0, octaves=2) * 0.5 + 0.5
    chute_snow = smoothstep(0.80, 0.93, chute)
    rock_score = (
        0.50 * smoothstep(0.85, 1.90, gmag)
        + 0.34 * smoothstep(0.68, 0.86, spur)
        + 0.80 * (band - 0.5)
        + 0.62 * (1.0 - elev)
        - 0.22 * chute_snow
        + 0.42 * cut
        - 0.61
    )
    rock = smoothstep(0.0, 0.03, rock_score)
    # The lower apron is predominantly dark rock, cut by pale snow couloirs.
    low_rock = smoothstep(0.40, 0.78, 1.0 - elev) * (1.0 - 0.85 * chute_snow)
    rock = np.maximum(rock, low_rock)
    rock = gaussian_filter(rock, sigma=0.45 * scale)
    crest = 1.0 - smoothstep(0.0, 20.0, depth_c)
    rock *= 1.0 - 0.5 * crest * smoothstep(0.42, 0.72, tone)

    snow_col = ramp(tone, SNOW_RAMP)
    rock_col = ramp(tone, ROCK_RAMP)
    color = mix(snow_col, rock_col, rock)

    # Engraved linework: fine ribs catch dark ink in rock and pale snow light
    # along sunlit crests.
    ink_line = smoothstep(0.68, 0.88, chute) * (0.30 + 0.70 * rock)
    ink_line *= 0.20 + 0.60 * smoothstep(0.15, 0.55, 1.0 - tone)
    color = mix(color, rgb("#0b2636"), ink_line * 0.46)
    snow_line = smoothstep(0.68, 0.88, chute) * (1.0 - rock) * smoothstep(0.58, 0.92, tone)
    color = mix(color, rgb("#fff3e2"), snow_line * 0.32)

    # Warm alpenglow on high sun-facing snow and rim.
    warm = crest * smoothstep(0.45, 0.95, tone) * (1.0 - rock) * 0.5
    color = mix(color, rgb("#ffe2c2"), warm)

    # Atmosphere: the base of the massif dissolves into valley haze.
    haze = 0.65 * smoothstep(525.0, 760.0, Y + warp_y)
    distance = 0.8 * smoothstep(215.0, 680.0, np.abs(X - cx))
    color = mix(color, HAZE, 1 - (1 - haze) * (1 - distance))

    # Grain.
    grain = rng.normal(0.0, 2.0, (h, w, 1)).astype(F32)
    color = np.clip(color + grain, 0.0, 255.0)

    # Composite the ghost range, the pale range and the massif in order
    # (premultiplied, then straightened).
    back_a = far_alpha + ghost_alpha * (1.0 - far_alpha)
    back_rgb = far_col * far_alpha[..., None] + ghost_col * (
        ghost_alpha * (1.0 - far_alpha)
    )[..., None]
    back_rgb = np.where(
        back_a[..., None] > 1e-4, back_rgb / np.maximum(back_a, 1e-6)[..., None], 0.0
    )
    out_a = inside + back_a * (1.0 - inside)
    out_rgb = color * inside[..., None] + back_rgb * (back_a * (1.0 - inside))[..., None]
    denom = np.maximum(out_a, 1e-6)[..., None]
    out_rgb = np.where(out_a[..., None] > 1e-4, out_rgb / denom, 0.0)
    rgba = np.zeros((h, w, 4), dtype=F32)
    rgba[..., :3] = np.clip(out_rgb, 0.0, 255.0)
    rgba[..., 3] = np.clip(out_a, 0.0, 1.0) * 255.0
    rgba[rgba[..., 3] <= 0.01] = 0.0
    return np.pad(rgba, ((top, round(H * scale) - bottom), (0, 0), (0, 0)))


# ---------------------------------------------------------------------------
# Foothills: layered blue ridges, valley mist and small conifer fringes
# ---------------------------------------------------------------------------

LIGHT = np.array([0.64, -0.28, 0.71], dtype=F32)
LIGHT /= np.linalg.norm(LIGHT)

FOOTHILL_BANDS = [
    dict(
        name="far",
        points=[(-80, 702), (200, 686), (420, 708), (650, 698), (840, 724), (1000, 740),
                (1180, 722), (1400, 708), (1600, 710), (1760, 730), (1920, 736),
                (2080, 712), (2240, 682), (2480, 696)],
        jitter=(12, 9), teeth=(6.5, 1.8), phase=11.0,
        stops=[(0.0, "#9fb5c0"), (0.45, "#b5c6c9"), (0.78, "#cbd4cf"), (1.0, "#dde0d6")],
        hue_top=0.36, deep="#9db3bd",
        trees=None,
    ),
    dict(
        name="mid_far",
        points=[(-80, 748), (160, 716), (360, 752), (560, 738), (780, 790), (980, 838),
                (1180, 824), (1400, 768), (1600, 738), (1820, 752), (2020, 706),
                (2240, 734), (2480, 718)],
        jitter=(14, 10), teeth=(8.0, 2.2), phase=23.0,
        stops=[(0.0, "#5f859c"), (0.42, "#7b9fb1"), (0.72, "#9db9bf"), (1.0, "#bfcec8")],
        hue_top=0.32, deep="#587f97",
        trees=dict(color="#5b8298", spacing=7.0, heights=(4.0, 10.0), density=0.55, seed=301),
    ),
    dict(
        name="mid",
        points=[(-80, 806), (150, 774), (340, 808), (520, 790), (700, 852), (880, 900),
                (1060, 936), (1240, 910), (1420, 856), (1600, 814), (1780, 838),
                (1960, 790), (2140, 764), (2320, 792), (2480, 774)],
        jitter=(15, 12), teeth=(9.5, 2.6), phase=37.0,
        stops=[(0.0, "#37617e"), (0.42, "#4c7892"), (0.72, "#6d97a9"), (1.0, "#97b5ba")],
        hue_top=0.30, deep="#2e5875",
        trees=dict(color="#2c5672", spacing=7.5, heights=(8.0, 20.0), density=0.62, seed=302),
    ),
    dict(
        name="near_mid",
        points=[(-80, 874), (140, 838), (320, 874), (500, 852), (680, 918), (860, 968),
                (1040, 1006), (1220, 978), (1400, 922), (1560, 884), (1720, 904),
                (1880, 856), (2060, 828), (2240, 860), (2480, 836)],
        jitter=(16, 13), teeth=(11.0, 3.0), phase=53.0,
        stops=[(0.0, "#1b405e"), (0.42, "#2b5573"), (0.72, "#42728c"), (1.0, "#6691a2")],
        hue_top=0.27, deep="#163c59",
        trees=dict(color="#153955", spacing=8.0, heights=(14.0, 34.0), density=0.66, seed=303),
    ),
    dict(
        name="near",
        points=[(-80, 968), (160, 936), (360, 974), (560, 956), (740, 1024), (920, 1064),
                (1100, 1086), (1280, 1062), (1460, 1010), (1620, 976), (1800, 996),
                (1960, 944), (2140, 918), (2320, 948), (2480, 926)],
        jitter=(17, 13), teeth=(12.0, 3.2), phase=71.0,
        stops=[(0.0, "#102f49"), (0.42, "#1a405d"), (0.72, "#285976"), (1.0, "#3e718a")],
        hue_top=0.24, deep="#0c2a42",
        trees=dict(color="#0d2a42", spacing=8.5, heights=(20.0, 46.0), density=0.70, seed=304),
    ),
]

MIST_VEILS = [
    dict(thick=26.0, strength=0.44, color="#f0ebdf", offset=-4.0, valley=1040.0, width=520.0),
    dict(thick=30.0, strength=0.50, color="#ebe8dd", offset=-4.0, valley=1040.0, width=480.0),
    dict(thick=34.0, strength=0.46, color="#e4e5dc", offset=-4.0, valley=1030.0, width=460.0),
    dict(thick=38.0, strength=0.40, color="#dde1da", offset=-4.0, valley=1020.0, width=440.0),
]


class Canvas:
    """Premultiplied painter's accumulator for back-to-front layers."""

    def __init__(self, h, w):
        self.h, self.w = h, w
        self.rgb = np.zeros((h, w, 3), dtype=F32)
        self.a = np.zeros((h, w), dtype=F32)

    def paint(self, color, alpha):
        a = np.clip(alpha, 0.0, 1.0)[..., None]
        self.rgb = color * a + self.rgb * (1.0 - a)
        self.a = alpha + self.a * (1.0 - alpha)

    def rgba(self):
        straight = self.rgb / np.maximum(self.a, 1e-6)[..., None]
        out = np.zeros((self.h, self.w, 4), dtype=F32)
        out[..., :3] = np.clip(straight, 0.0, 255.0)
        out[..., 3] = np.clip(self.a, 0.0, 1.0) * 255.0
        out[out[..., 3] <= 0.01] = 0.0
        return out


def _envelope(points, rng, jitter):
    """PCHIP envelope through jittered control points, clamped at the frame."""
    jx, jy = jitter
    xs, ys = [], []
    for index, (px, py) in enumerate(points):
        edge = index == 0 or index == len(points) - 1
        xs.append(px + (0.0 if edge else rng.uniform(-jx, jx)))
        ys.append(py + (0.0 if edge else rng.uniform(-jy, jy)))
    xs = np.array(xs, dtype=F32)
    ys = np.array(ys, dtype=F32)
    curve = PchipInterpolator(xs, ys)

    def env(x):
        return curve(np.clip(x, xs[0], xs[-1])).astype(F32)

    return env


def _fringe_trees(seed, scale, env, spacing, heights, density, ss=2):
    w, h = round(W * scale), round(H * scale)
    img = Image.new("L", (w * ss, h * ss), 0)
    draw = ImageDraw.Draw(img)
    parts = list(seed) if isinstance(seed, (list, tuple)) else [seed]
    rng = np.random.default_rng(parts + [71])
    cluster_noise = Noise(parts + [72])
    unit = scale * ss
    for gx in np.arange(-spacing, W + spacing, spacing):
        jx = gx + rng.uniform(-spacing * 0.45, spacing * 0.45)
        if not 0.0 <= jx <= W:
            continue
        cluster = float(cluster_noise.noise(jx / 95.0, 2.7)) * 0.5 + 0.5
        if rng.random() > density * (0.35 + 0.95 * cluster):
            continue
        base_y = float(env(np.array([jx], dtype=F32))[0]) + rng.uniform(1.5, 6.0)
        height = rng.uniform(*heights) * (0.62 + 0.55 * rng.random())
        half = height * rng.uniform(0.17, 0.25)
        draw_small_conifer(draw, jx, base_y, height, half, rng, unit)
    img = img.resize((w, h), Image.LANCZOS)
    return np.asarray(img, dtype=F32) / 255.0


def draw_small_conifer(draw, x, base_y, height, half_width, rng, unit, fill=255):
    lean = rng.uniform(-0.06, 0.06) * height
    tiers = int(np.clip(round(height / 2.8), 4, 16))
    trunk_w = max(1, int(round(max(0.6, half_width * 0.11) * unit)))
    draw.line(
        [(x * unit, base_y * unit), ((x + lean) * unit, (base_y - height) * unit)],
        fill=fill, width=trunk_w,
    )
    for tier in range(tiers):
        frac = (tier + 0.5) / tiers
        y = base_y - height * (0.06 + 0.90 * frac)
        env_w = half_width * ((1.0 - frac) ** 0.82) * (0.82 + 0.32 * rng.random())
        if env_w < 0.55:
            continue
        tier_h = height / tiers * rng.uniform(1.25, 1.95)
        droop = tier_h * rng.uniform(0.45, 0.85)
        cx = x + lean * (1.0 - frac)
        left = env_w * rng.uniform(0.72, 1.08)
        right = env_w * rng.uniform(0.72, 1.08)
        poly = [
            (cx, y - tier_h * 0.55),
            (cx + right, y + droop),
            (cx + right * 0.45, y + droop * 0.45),
            (cx + right * 0.28, y + droop * 0.95),
            (cx, y + tier_h * 0.28),
            (cx - left * 0.28, y + droop * 0.95),
            (cx - left * 0.45, y + droop * 0.45),
            (cx - left, y + droop),
        ]
        draw.polygon([(px * unit, py * unit) for px, py in poly], fill=fill)


def render_foothills(seed, scale=1.0):
    w, h = round(W * scale), round(H * scale)
    xs = ((np.arange(w, dtype=F32) + 0.5) / scale).astype(F32)
    ys = ((np.arange(h, dtype=F32) + 0.5) / scale).astype(F32)
    X, Y = np.meshgrid(xs, ys)
    aa = 1.1 / scale
    canvas = Canvas(h, w)
    rng_master = np.random.default_rng([seed, 51])

    # Resolve every skyline first so valley mist can follow the next ridge.
    prepared = []
    for index, band in enumerate(FOOTHILL_BANDS):
        rng = np.random.default_rng([seed, 60 + index])
        env = _envelope(band["points"], rng, band["jitter"])
        sky_env = env(xs)
        noise = Noise([seed, 80 + index])
        teeth_amp, hi_amp = band["teeth"]
        phase = band["phase"]
        r1 = ridgeline(noise, (xs + phase * 13.0) / 74.0, octaves=5, gain=0.55, sharp=1.15)
        r2 = ridgeline(noise, (xs + phase * 7.0) / 21.0, octaves=3, gain=0.5, sharp=1.35)
        sky = sky_env - teeth_amp * (r1 - 0.36) * 1.5 - hi_amp * (r2 - 0.35)
        prepared.append((env, sky_env, sky))

    for index, band in enumerate(FOOTHILL_BANDS):
        env, sky_env, sky = prepared[index]
        phase = band["phase"]
        depth = Y - sky[None, :]
        coverage = smoothstep(-aa, aa, depth)
        depth_c = np.maximum(depth, 0.0)

        # Broad, calm hillshade: rolling spur shoulders lit from the sun side.
        n_a = Noise([seed, 90 + index])
        n_b = Noise([seed, 100 + index])
        spurs = ridged(
            n_a,
            (X + 10.0 * phase) / (96.0 + 10.0 * index),
            (Y + 0.35 * depth_c) / (150.0 + 16.0 * index),
            octaves=2,
            gain=0.42,
            sharp=1.0,
        )
        Zb = -0.62 * sky_env[None, :] - 0.50 * Y + (22.0 + 2.0 * index) * spurs
        Zb += 6.0 * fbm(n_b, X / 190.0 + phase, Y / 210.0, octaves=2)
        gy, gx = np.gradient(Zb, 1.0 / scale)
        gm = np.sqrt(gx * gx + gy * gy)
        ndl = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) / np.sqrt(gm * gm + 1.0)
        ndl = gaussian_filter(ndl, sigma=(3.2 + 0.6 * index) * scale)
        lo, hi = np.percentile(ndl[coverage > 0.5], [4.0, 96.0])
        tone = np.clip((ndl - lo) / max(hi - lo, 1e-3), 0.0, 1.0)
        # Gentle plateaus so the tones read as printed planes, not camouflage.
        steps = 4.0
        scaled = tone * steps
        base = np.floor(scaled)
        soft = (base + smoothstep(0.30, 0.70, scaled - base)) / steps
        tone = 0.72 * tone + 0.28 * soft
        # Tone stays in the upper-middle so the ramp never hits both extremes.
        tone = 0.31 + 0.36 * tone
        color = ramp(tone, band["stops"])

        # Subtle gully striations give the slopes fine grain at print size.
        gully = ridged(
            n_b,
            (X + 0.6 * depth_c) / (15.0 + 2.5 * index),
            (Y + 0.9 * depth_c) / (64.0 + 9.0 * index),
            octaves=2,
            gain=0.45,
            sharp=1.1,
        )
        color *= (1.0 - (0.035 + 0.012 * index) * (gully - 0.4))[..., None]

        # Deepen toward the valley floor: the body of each ridge is richer
        # than its crest, which catches the sunrise haze.
        deep_mix = smoothstep(24.0, 168.0, depth) * 0.64
        color = mix(color, rgb(band["deep"]), deep_mix)
        crest = 1.0 - smoothstep(0.0, 6.0, depth)
        color = mix(color, rgb("#f6ead2"), crest * band["hue_top"])
        canvas.paint(np.clip(color, 0, 255), coverage)

        if band["trees"]:
            spec = band["trees"]
            tree_alpha = _fringe_trees(
                [seed, spec["seed"]], scale, env, spec["spacing"], spec["heights"],
                spec["density"],
            )
            canvas.paint(np.broadcast_to(rgb(spec["color"]), (h, w, 3)), tree_alpha * 0.96)

        if index < len(MIST_VEILS):
            veil = MIST_VEILS[index]
            n_m = Noise([seed, 150 + index])
            center = prepared[index + 1][2] + veil["offset"]
            u = (Y - center[None, :]) / veil["thick"]
            vertical = np.exp(-(u * 1.25) ** 2)
            wisps = fbm(n_m, X / 250.0 + 3.0 * index, Y / 38.0 + 2.0, octaves=2) * 0.5 + 0.5
            pool = 0.16 + 0.84 * np.exp(-(((X - veil["valley"]) / veil["width"]) ** 2))
            mist_a = veil["strength"] * vertical * pool * (0.42 + 0.58 * wisps)
            mist_a *= smoothstep(600.0, 680.0, Y)
            canvas.paint(np.broadcast_to(rgb(veil["color"]), (h, w, 3)), mist_a)

    # Fine grain.
    rgba = canvas.rgba()
    grain = rng_master.normal(0.0, 1.8, (h, w, 1)).astype(F32)
    mask = rgba[..., 3] > 2.0
    rgba[..., :3] = np.where(mask[..., None], np.clip(rgba[..., :3] + grain, 0.0, 255.0), rgba[..., :3])
    return rgba


# ---------------------------------------------------------------------------
# Forest: framing deodar pines, misty valley glow and solid ink foreground
# ---------------------------------------------------------------------------

def draw_pine(draw, x, base_y, height, rng, unit, fill=255, spread=1.0, min_top=None):
    """One hand-built deodar silhouette: tapered trunk and drooping tiers."""
    if min_top is not None:
        height = min(height, base_y - min_top)
    if height < 14.0:
        return
    lean = rng.uniform(-0.045, 0.045) * height
    crown_base = base_y - height * rng.uniform(0.07, 0.13)
    top_y = base_y - height
    crown_h = crown_base - top_y
    half = height * rng.uniform(0.20, 0.265) * spread

    def cx_at(frac):
        return x + lean * frac ** 1.15

    tw0 = max(1.7, half * 0.085)
    tw1 = max(0.55, half * 0.02)
    trunk = [
        (x - tw0, base_y), (x + tw0, base_y),
        (cx_at(0.97) + tw1, top_y + crown_h * 0.04),
        (cx_at(1.0), top_y),
        (cx_at(0.97) - tw1, top_y + crown_h * 0.04),
    ]
    draw.polygon([(px * unit, py * unit) for px, py in trunk], fill=fill)

    n_tiers = int(np.clip(round(height / rng.uniform(9.5, 12.5)), 6, 24))
    for i in range(n_tiers):
        frac = (i + 0.62) / n_tiers
        y = crown_base - crown_h * (frac ** 0.92)
        taper = (1.0 - frac) ** 0.80
        w = half * taper * rng.uniform(0.80, 1.18)
        if w < 0.7:
            continue
        tier_h = crown_h / n_tiers * rng.uniform(1.35, 2.15)
        drop = tier_h * rng.uniform(0.55, 0.95)
        c = cx_at(frac * 0.90 + 0.08)
        wl = w * rng.uniform(0.70, 1.12)
        wr = w * rng.uniform(0.70, 1.12)
        pts = [(c, y - tier_h * 0.62)]
        pts += [
            (c + wr * 0.42, y - tier_h * 0.20),
            (c + wr, y + drop * 0.52),
            (c + wr * 0.68, y + drop * 0.42),
            (c + wr * 0.82, y + drop * 0.96),
            (c + wr * 0.46, y + drop * 0.66),
            (c + wr * 0.34, y + tier_h * 0.30),
        ]
        pts += [
            (c - wl * 0.34, y + tier_h * 0.30),
            (c - wl * 0.48, y + drop * 0.68),
            (c - wl * 0.84, y + drop * 0.98),
            (c - wl * 0.70, y + drop * 0.42),
            (c - wl * 1.0, y + drop * 0.50),
            (c - wl * 0.40, y - tier_h * 0.18),
        ]
        draw.polygon([(px * unit, py * unit) for px, py in pts], fill=fill)

    tip_w = max(0.5, tw1 * 1.4)
    tip = [
        (cx_at(1.0), top_y - height * 0.018),
        (cx_at(0.99) + tip_w, top_y + crown_h * 0.055),
        (cx_at(0.99) - tip_w, top_y + crown_h * 0.055),
    ]
    draw.polygon([(px * unit, py * unit) for px, py in tip], fill=fill)


def _plant_spacing(rng, cluster_noise, x, density, scale_x=95.0, y=2.7):
    cluster = float(cluster_noise.noise(x / scale_x, y)) * 0.5 + 0.5
    return rng.random() < density * (0.30 + 1.05 * cluster)


def _render_pines(seed, scale, plan, ss=2):
    """plan: list of (x, base_y, height, spread, min_top). Returns alpha mask."""
    w, h = round(W * scale), round(H * scale)
    img = Image.new("L", (w * ss, h * ss), 0)
    draw = ImageDraw.Draw(img)
    parts = list(seed) if isinstance(seed, (list, tuple)) else [seed]
    rng = np.random.default_rng(parts + [13])
    unit = scale * ss
    for x, base_y, height, spread, min_top in plan:
        draw_pine(draw, x, base_y, height, rng, unit, 255, spread, min_top)
    img = img.resize((w, h), Image.LANCZOS)
    return np.asarray(img, dtype=F32) / 255.0


def _ridge_line(points, rng, jitter, xs):
    env = _envelope(points, rng, jitter)
    return env(xs)


def render_forest(seed, scale=1.0):
    w, h = round(W * scale), round(H * scale)
    xs = ((np.arange(w, dtype=F32) + 0.5) / scale).astype(F32)
    ys = ((np.arange(h, dtype=F32) + 0.5) / scale).astype(F32)
    X, Y = np.meshgrid(xs, ys)
    aa = 1.1 / scale
    canvas = Canvas(h, w)
    n_m = Noise([seed, 202])

    def colour_field(top_hex, bottom_hex, y0, y1, texture=0.0, tseed=0):
        t = smoothstep(y0, y1, Y)[..., None]
        col = rgb(top_hex)[None, None, :] * (1.0 - t) + rgb(bottom_hex)[None, None, :] * t
        col = np.broadcast_to(col, (h, w, 3)).copy()
        if texture:
            tex = fbm(Noise([seed, tseed]), X / 11.0, Y / 17.0, octaves=2)
            col *= (1.0 + texture * tex)[..., None]
        return col

    # --- 1. warm mist pooled in the valley behind the forest ----------------
    glow_x, glow_y = 1020.0, 1002.0
    glow = np.exp(-(((X - glow_x) / 420.0) ** 2 + ((Y - glow_y) / 46.0) ** 2))
    wisps = fbm(n_m, X / 260.0 + 2.0, Y / 44.0 + 1.0, octaves=3) * 0.5 + 0.5
    glow_a = np.clip(glow * (0.42 + 0.46 * wisps), 0.0, 0.78)
    glow_a *= smoothstep(900.0, 960.0, Y)
    canvas.paint(np.broadcast_to(rgb("#efe9db"), (h, w, 3)), glow_a)

    # --- 2. back ridge: a continuous dark tree line --------------------------
    ridge = _ridge_line(
        [(-80, 980), (120, 958), (300, 984), (470, 1000), (640, 1018), (800, 1004),
         (960, 1034), (1120, 1060), (1280, 1050), (1440, 1024), (1620, 1010),
         (1800, 1002), (1960, 974), (2140, 954), (2320, 936), (2480, 950)],
        np.random.default_rng([seed, 211]), (12, 9), xs,
    )
    rng = np.random.default_rng([seed, 212])
    cn = Noise([seed, 213])
    plan = []
    for gx in np.arange(-20.0, W + 20.0, 7.6):
        x = gx + rng.uniform(-3.6, 3.6)
        if not -10.0 <= x <= W + 10.0:
            continue
        if not _plant_spacing(rng, cn, x, 0.88, 130.0, 1.9):
            continue
        base = float(np.interp(x, xs, ridge)) + rng.uniform(8.0, 18.0)
        height = rng.uniform(44.0, 92.0)
        if rng.random() < 0.05:
            height = rng.uniform(112.0, 164.0)
        plan.append((x, base, height, rng.uniform(0.9, 1.08), None))
    trees_back = _render_pines([seed, 214], scale, plan)
    body_back = smoothstep(-aa, aa, Y - (ridge + 14.0)[None, :])
    canvas.paint(
        colour_field("#2c5d7a", "#183f5b", 930.0, 1110.0, texture=0.03, tseed=215),
        np.maximum(body_back, trees_back),
    )

    # --- 3. low mist sliding between back ridge and flanking spurs -----------
    mist2 = np.exp(-(((Y - (glow_y + 74.0)) / 34.0) ** 2))
    pool2 = 0.15 + 0.85 * np.exp(-(((X - 1020.0) / 360.0) ** 2))
    mist2_a = 0.42 * mist2 * pool2 * (0.45 + 0.55 * wisps)
    mist2_a *= smoothstep(960.0, 1020.0, Y)
    canvas.paint(np.broadcast_to(rgb("#dbe0d9"), (h, w, 3)), mist2_a)

    # --- 4. flanking spurs with taller pines ---------------------------------
    spurs = [
        dict(
            seed=221,
            base=[(-80, 868), (80, 884), (240, 918), (400, 962), (560, 1014),
                  (700, 1068), (820, 1120), (920, 1260), (2480, 1340)],
            jitter=(10, 7),
            x_range=(-34.0, 884.0), spacing=10.4, density=0.95,
            heights=(98.0, 214.0), emergent=0.12, emergent_h=(226.0, 292.0),
            min_top=614.0,
            top="#1b4663", bottom="#102f49",
        ),
        dict(
            seed=231,
            base=[(1600, 1340), (1770, 1126), (1900, 1070), (2060, 1014),
                  (2220, 962), (2360, 918), (2480, 898)],
            jitter=(10, 7),
            x_range=(1780.0, 2440.0), spacing=10.4, density=0.95,
            heights=(98.0, 212.0), emergent=0.12, emergent_h=(224.0, 278.0),
            min_top=646.0,
            top="#18405d", bottom="#0f2e48",
        ),
    ]
    for index, spur in enumerate(spurs):
        sseed = [seed, spur["seed"]]
        base = _ridge_line(spur["base"], np.random.default_rng(sseed + [1]), spur["jitter"], xs)
        x0, x1 = spur["x_range"]
        visible = ((xs >= x0) & (xs <= x1)).astype(F32)
        body = smoothstep(-aa, aa, Y - (base + 24.0)[None, :]) * visible[None, :]
        rng = np.random.default_rng(sseed + [2])
        cn = Noise(sseed + [3])
        plan = []
        for gx in np.arange(x0, x1, spur["spacing"]):
            x = gx + rng.uniform(-spur["spacing"] * 0.5, spur["spacing"] * 0.5)
            if not x0 <= x <= x1:
                continue
            if not _plant_spacing(rng, cn, x, spur["density"], 150.0, 4.1 + index):
                continue
            base_y = float(np.interp(x, xs, base)) + rng.uniform(26.0, 38.0)
            height = rng.uniform(*spur["heights"])
            if rng.random() < spur["emergent"]:
                height = rng.uniform(*spur["emergent_h"])
            plan.append((x, base_y, height, rng.uniform(0.88, 1.06), spur["min_top"]))
        trees = _render_pines(sseed + [4], scale, plan)
        canvas.paint(
            colour_field(spur["top"], spur["bottom"], 900.0, 1130.0, texture=0.035, tseed=spur["seed"] + 5),
            np.maximum(body, trees),
        )

    # --- 5. foreground ridge, hero pines and the solid ink foot --------------
    ground = _ridge_line(
        [(-80, 1076), (140, 1064), (330, 1092), (520, 1108), (700, 1082),
         (900, 1100), (1090, 1114), (1260, 1094), (1440, 1108), (1640, 1114),
         (1830, 1088), (2020, 1104), (2210, 1080), (2380, 1100), (2480, 1092)],
        np.random.default_rng([seed, 241]), (12, 6), xs,
    )
    ground = np.minimum(ground, 1112.0)
    fg_alpha = smoothstep(-aa, aa, Y - ground[None, :])
    # small understory pines in irregular clusters along the foreground lip
    rng = np.random.default_rng([seed, 242])
    cn = Noise([seed, 243])
    plan = []
    x = -8.0
    while x < W + 8.0:
        cluster = float(cn.noise(x / 120.0, 6.3)) * 0.5 + 0.5
        step = rng.uniform(5.0, 20.0) + 16.0 * (1.0 - cluster) ** 2
        if cluster > 0.40 and rng.random() < 0.55 + 0.45 * cluster:
            base_y = float(np.interp(x, xs, ground)) + rng.uniform(6.0, 16.0)
            height = rng.uniform(26.0, 70.0)
            if cluster > 0.60 and rng.random() < 0.35:
                height = rng.uniform(88.0, 136.0)
            elif rng.random() < 0.16:
                height = rng.uniform(66.0, 96.0)
            plan.append((x, base_y, height, rng.uniform(0.82, 1.06), None))
        x += step
    # hero pines framing the print on both outer edges (kept clear of type)
    heroes = [
        (78, 486, 1.05), (196, 404, 1.0), (296, 300, 0.95), (18, 372, 1.0),
        (2324, 438, 1.05), (2222, 344, 0.98), (2406, 386, 1.02), (2140, 246, 0.95),
    ]
    for x, height, spread in heroes:
        base_y = float(np.interp(x, xs, ground)) + 10.0
        plan.append((x, base_y, height, spread, 612.0))
    fg_trees = _render_pines([seed, 244], scale, plan)
    ink = np.broadcast_to(rgb(INK), (h, w, 3))
    canvas.paint(ink, np.maximum(fg_alpha, fg_trees))

    # Guarantee an unbroken solid ink foot for the page's project links.
    foot = smoothstep(1116.0 - 0.8, 1116.0 + 0.8, Y)
    canvas.rgb = canvas.rgb * (1.0 - foot)[..., None] + ink * foot[..., None]
    canvas.a = np.maximum(canvas.a, foot)

    rgba = canvas.rgba()
    rng_g = np.random.default_rng([seed, 251])
    grain = rng_g.normal(0.0, 1.7, (h, w, 1)).astype(F32)
    mask = (rgba[..., 3] > 2.0) & (Y < 1115.0)
    rgba[..., :3] = np.where(mask[..., None], np.clip(rgba[..., :3] + grain, 0.0, 255.0), rgba[..., :3])
    # Keep the bottom ink band exact after rounding.
    rgba[ys >= 1117.0, :, :3] = rgb(INK)
    rgba[ys >= 1117.0, :, 3] = 255.0
    return rgba


def to_image(rgba):
    return Image.fromarray(np.clip(np.rint(rgba), 0, 255).astype(np.uint8))


def sky_gradient(scale=1.0):
    w, h = round(W * scale), round(H * scale)
    ys = ((np.arange(h, dtype=F32) + 0.5) / scale / H)[:, None, None]
    top = rgb(SKY)[None, None, :]
    bottom = rgb("#efe6d4")[None, None, :]
    sky = top + (bottom - top) * ys
    return np.broadcast_to(sky, (h, w, 3)).astype(F32).copy()


def preview_on_sky(layers, scale=1.0):
    """Composite back-to-front over paper and a circular sun."""
    base = sky_gradient(scale)
    h, w = base.shape[:2]
    sx, sy, sr = 0.76 * W, 0.28 * H, 0.09 * W
    xs = ((np.arange(w, dtype=F32) + 0.5) / scale)[None, :]
    ys = ((np.arange(h, dtype=F32) + 0.5) / scale)[:, None]
    dist = np.sqrt((xs - sx) ** 2 + (ys - sy) ** 2)
    disc = smoothstep(sr + 1.2 / scale, sr - 1.2 / scale, dist)
    base = mix(base, rgb(SUN), disc)
    for layer in layers:
        base = mix(base, layer[..., :3], layer[..., 3] / 255.0)
    return to_image(base)


def draw_layers(seed, scale):
    return {"peaks": render_peaks(seed, scale),
            "foothills": render_foothills(seed, scale),
            "forest": render_forest(seed, scale)}


def sweep(directory, start, count):
    directory.mkdir(parents=True, exist_ok=True)
    scale = 1 / 6
    sheet = Image.new("RGB", (4 * 410, ((count + 3) // 4) * 210), INK)
    for i in range(count):
        seed = start + i
        proof = preview_on_sky(draw_layers(seed, scale).values(), scale)
        ImageDraw.Draw(proof).text((12, 12), str(seed), fill=INK, font_size=20)
        sheet.paste(proof, ((i % 4) * 410, (i // 4) * 210))
    sheet.save(directory / "contact-sheet.jpg", quality=95)


def export(seed, layers):
    ART_DIR.mkdir(exist_ok=True, parents=True)
    SHARE_PATH.parent.mkdir(exist_ok=True, parents=True)
    for name, pixels in layers.items():
        path = ART_DIR / f"{name}.webp"
        to_image(pixels).save(path, quality=86, method=6)
        print(f"{name}: {path.stat().st_size:,} bytes")

    # White noise is aperiodic at the edges, so it tiles without seams.
    grain = np.random.default_rng([seed, 300]).normal(128, 8, (256, 256))
    to_image(grain).save(ART_DIR / "paper.webp", quality=70, method=6)
    # Extend the sky and ink foot equally to preserve the circle in the share crop.
    share = Image.new("RGB", (1200, 630), SKY)
    share.paste(preview_on_sky(layers.values()).resize((1200, 600), Image.LANCZOS), (0, 15))
    share.paste(INK, (0, 615, 1200, 630))
    share.save(SHARE_PATH, quality=91, optimize=True, subsampling=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=SELECTED_SEED)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--proofs", type=Path, help="write print proofs only to this folder")
    mode.add_argument("--sweep", type=Path, help="compare seeds on a contact sheet")
    parser.add_argument("--start", type=int, default=100)
    parser.add_argument("--count", type=int, default=20)
    args = parser.parse_args()
    if args.sweep:
        sweep(args.sweep, args.start, args.count)
        return
    layers = draw_layers(args.seed, 1.0)
    if args.proofs:
        args.proofs.mkdir(parents=True, exist_ok=True)
        for name, layer in layers.items():
            preview_on_sky([layer]).save(args.proofs / f"{name}-seed-{args.seed}.png")
        print_image = preview_on_sky(layers.values())
        print_image.save(args.proofs / f"composite-seed-{args.seed}.png")
        print_image.crop((1360, 0, 2260, 1200)).save(args.proofs / f"phone-{args.seed}.png")
    else:
        export(args.seed, layers)


if __name__ == "__main__":
    main()
