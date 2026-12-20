"""Remora-branded [OC] charts from the crawl.

Run:  uv run --with matplotlib python docs/launch/charts/make_charts.py
Numbers are baked in below from the 20 Dec 2026 crawl; re-query before reposting.
"""
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
from matplotlib.patches import FancyBboxPatch, PathPatch
from matplotlib.path import Path as MPath

HERE = Path(__file__).parent
OUT = HERE.parent
F = lambda n: FontProperties(fname=str(HERE / "fonts" / n))
SERIF = F("InstrumentSerifRegular.ttf")
SANS, SANS_MED, SANS_SEMI = F("Schibsted-Regular.ttf"), F("Schibsted-Medium.ttf"), F("Schibsted-Semibold.ttf")
MONO, MONO_SEMI = F("GeistMono-Regular.ttf"), F("GeistMono-Semibold.ttf")

# Site theme (src/app/globals.css), converted from oklch.
CORAL, PAPER_ON_CORAL = "#cf5331", "#fff9f1"
BG, INK, MUTED = "#fffcf9", "#141619", "#6d6059"
TRACK, BAR, CORAL_INK = "#f6eee7", "#d4c8bf", "#c44323"

W, H, DPI = 12.0, 7.5, 200
DATE = "20 Dec 2026"
SOURCE = "Source: public Greenhouse, Lever, Ashby, Workable, Recruitee, SmartRecruiters & Personio job boards, crawled " + DATE + "."


def inch_axes(fig, x, y, w, h):
    """Axes placed in inches whose data units are inches, so shapes keep their proportions."""
    ax = fig.add_axes([x / W, y / H, w / W, h / H])
    ax.set_xlim(0, w); ax.set_ylim(0, h); ax.axis("off")
    return ax


def fit_text(fig, t, max_w_in):
    r = fig.canvas.get_renderer()
    while t.get_window_extent(r).width / DPI > max_w_in and t.get_fontsize() > 14:
        t.set_fontsize(t.get_fontsize() - 0.5)


def header(fig, kicker, title, sub):
    px, py, pw, ph = 0.32, H - 2.3, W - 0.64, 1.98
    ax = inch_axes(fig, px, py, pw, ph)
    panel = FancyBboxPatch((0, 0), pw, ph, boxstyle="round,pad=0,rounding_size=0.26", fc=CORAL, ec="none")
    ax.add_patch(panel)
    # Halftone swell, densest on the right so the type stays clean (the site's sea-chart hero).
    xs, ys, ss = [], [], []
    step = 0.085
    for i in range(int(pw / step) + 1):
        for j in range(int(ph / step) + 1):
            x, y = i * step + (step / 2 if j % 2 else 0), j * step
            u = x / pw
            wave = 0.5 + 0.5 * math.sin(x * 1.7 + y * 2.3) * math.cos(y * 1.1 - x * 0.6)
            v = max(0.0, (u - 0.42) / 0.58) ** 1.4 * (0.35 + 0.65 * wave)
            if v > 0.04:
                xs.append(x); ys.append(y); ss.append((v * step * 0.95 * 72) ** 2)
    dots = ax.scatter(xs, ys, s=ss, c=PAPER_ON_CORAL, alpha=0.26, linewidths=0)
    dots.set_clip_path(panel)
    ax.text(0.36, ph - 0.36, kicker.upper(), fontproperties=MONO, fontsize=10.5, color=PAPER_ON_CORAL, alpha=0.9, va="top")
    t = ax.text(0.34, ph - 0.62, title, fontproperties=SERIF, fontsize=38, color=PAPER_ON_CORAL, va="top")
    fit_text(fig, t, pw - 0.7)
    ax.text(0.36, 0.32, sub, fontproperties=SANS_MED, fontsize=13.5, color=PAPER_ON_CORAL, alpha=0.95, va="bottom")


def logo(fig, x, y, size):
    ax = inch_axes(fig, x, y, size, size)
    s = size / 24
    ax.add_patch(FancyBboxPatch((0, 0), size, size, boxstyle=f"round,pad=0,rounding_size={6 * s}", fc=CORAL, ec="none"))
    pts = [(6, 15.5), (8.5, 11), (12.5, 8.5), (18, 8), (16, 9.6), (14.8, 11.4), (14.4, 13.5),
           (15.7, 13.7), (16.9, 14.2), (18, 15), (13.6, 15.9), (9.6, 16.1), (6, 15.5), (6, 15.5)]
    codes = [MPath.MOVETO] + [MPath.CURVE4] * 12 + [MPath.CLOSEPOLY]
    ax.add_patch(PathPatch(MPath([(px * s, (24 - py) * s) for px, py in pts], codes), fc=PAPER_ON_CORAL, ec="none"))


def footer(fig, note):
    fig.text(0.32 / W, 0.42 / H, SOURCE, fontproperties=MONO, fontsize=8.6, color=MUTED, va="bottom")
    if note:
        fig.text(0.32 / W, 0.24 / H, note.replace("$", r"\$"), fontproperties=MONO, fontsize=8.6, color=MUTED, va="bottom")
    fig.text((W - 0.32) / W, 0.43 / H, "remora.works", fontproperties=SANS_SEMI, fontsize=15, color=INK, va="center", ha="right")
    logo(fig, W - 2.16, 0.27, 0.32)


def chart(fname, kicker, title, sub, rows, fmt, hl, note=None, label_w=3.0, xmax=None, extra_head=None):
    """rows: (label, value) or (label, value, small grey annotation)."""
    fig = plt.figure(figsize=(W, H), dpi=DPI, facecolor=BG)
    header(fig, kicker, title, sub)
    top, bottom = H - 2.6, 0.95
    x0, x1 = 0.32 + label_w, W - 1.75
    n = len(rows)
    row = (top - bottom) / n
    vmax = max(xmax or 0, max(r[1] for r in rows) * (1.32 if isinstance(fmt(rows[0][1]), tuple) else 1.14))
    bar_h = min(0.36, row * 0.58)
    ax = inch_axes(fig, 0, 0, W, H)
    for i, r in enumerate(rows):
        label, v = r[0], r[1]
        extra = r[2] if len(r) > 2 else None
        cy = top - row * (i + 0.5)
        on = hl(label)
        ax.add_patch(FancyBboxPatch((x0, cy - bar_h / 2), x1 - x0, bar_h, boxstyle=f"round,pad=0,rounding_size={bar_h / 2}", fc=TRACK, ec="none"))
        bw = max((x1 - x0) * v / vmax, bar_h * 0.35)
        rs = min(bar_h / 2, bw / 2)
        ax.add_patch(FancyBboxPatch((x0, cy - bar_h / 2), bw, bar_h, boxstyle=f"round,pad=0,rounding_size={rs}", fc=CORAL if on else BAR, ec="none"))
        ax.text(x0 - 0.18, cy, label, fontproperties=SANS_SEMI if on else SANS_MED, fontsize=13.5 if n <= 8 else 12.2,
                color=CORAL_INK if on else INK, ha="right", va="center")
        main, *rest = fmt(v) if isinstance(fmt(v), tuple) else (fmt(v),)
        t = ax.text(x0 + bw + 0.14, cy, main, fontproperties=MONO_SEMI if on else MONO, fontsize=12.5 if n <= 8 else 11.2,
                    color=CORAL_INK if on else INK, ha="left", va="center")
        if rest:
            w_in = t.get_window_extent(fig.canvas.get_renderer()).width / DPI
            ax.text(x0 + bw + 0.14 + w_in + 0.12, cy, rest[0], fontproperties=MONO, fontsize=10.5 if n <= 8 else 10,
                    color=MUTED, ha="left", va="center")
        if extra:
            ax.text(x1 + 0.14, cy, extra, fontproperties=MONO, fontsize=10, color=MUTED, ha="left", va="center")
    if extra_head:
        ax.text(x1 + 0.14, top + 0.06, extra_head, fontproperties=MONO, fontsize=9, color=MUTED, ha="left", va="bottom")
    footer(fig, note)
    fig.savefig(OUT / fname, facecolor=BG)
    plt.close(fig)
    print("wrote", fname)


KICK = "Remora · remote jobs data · " + DATE
TOTAL = 33637

# Remote roles a person living in each country can apply to: worldwide roles plus roles open to their
# country or a region containing it (the same rule as /jobs/country/<country> on the site).
OPEN_TO = [("United States", 20464), ("United Kingdom", 3446), ("Canada", 3072), ("Germany", 2722),
           ("France", 2393), ("Poland", 2191), ("Spain", 2147), ("Mexico", 1660), ("India", 1316),
           ("Brazil", 1226), ("Nigeria", 992), ("Philippines", 863), ("Australia", 850),
           ("Pakistan", 652), ("Bangladesh", 609)]

chart("remote-jobs-open-to-you.png", KICK,
      "Live in the US: 20,464 remote jobs. Live in India: 1,316.",
      f"How many of the same {TOTAL:,} remote roles accept applicants living in each country",
      [(c, v, f"{v / TOTAL * 100:.0f}%") for c, v in OPEN_TO],
      lambda v: f"{v:,}", lambda l: l in ("United States", "India"), label_w=2.05, extra_head="OF ALL",
      note="Open = role is worldwide, or names that country or a region that includes it. 1,921 roles that name no location are left out.")
