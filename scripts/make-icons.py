"""アプリアイコン（SVG と PNG）を生成する。依存: Pillow。 python3 scripts/make-icons.py

図柄: 夜の藍の地に、木の横棒から下がる三枚ののれん。のれんには「ゆ」（筆の線で描く。フォントに頼らない）。
上に、真鍮色の湯けむりが三すじ。
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "app" / "icons"
BG = (11, 17, 23)
WOOD = (107, 79, 51)
NOREN = (31, 53, 80)
NOREN_DEEP = (22, 38, 58)
INK = (242, 234, 216)
BRASS = (207, 169, 98)


def hexc(c):
    return "#%02x%02x%02x" % c


# 512 四方の座標で描く。(始点, 制御点1, 制御点2, 終点) の三次ベジェの列
GLYPH = [  # 「ゆ」
    [((170, 186), (162, 240), (160, 298), (174, 346))],
    [((168, 272), (204, 218), (300, 200), (334, 250)), ((334, 250), (364, 296), (326, 346), (258, 340))],
    [((262, 178), (270, 252), (272, 326), (238, 382))],
]
STEAM = [
    [((206, 98), (190, 82), (222, 70), (206, 52))],
    [((256, 92), (240, 76), (272, 64), (256, 44))],
    [((306, 98), (290, 82), (322, 70), (306, 52))],
]
BAR = (96, 116, 416, 136)  # 木の横棒
PANELS = [(104, 136, 200.7, 396), (207.7, 136, 304.3, 396), (311.3, 136, 408, 396)]
GAPS = [(200.7, 136, 207.7, 400), (304.3, 136, 311.3, 400)]


def bez(p0, p1, p2, p3, n=48):
    pts = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        x = u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0]
        y = u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]
        pts.append((x, y))
    return pts


def stroke(draw, segs, width, color, k, ox=0, oy=0, scale=1.0):
    """丸い筆先を、線に沿って細かく押していく（つなぎ目のギザギザが出ない）。"""
    pts = []
    for s in segs:
        pts += bez(*s, n=400)
    r = width * scale * k / 2
    for x, y in pts:
        x, y = (x * scale + ox) * k, (y * scale + oy) * k
        draw.ellipse([x - r, y - r, x + r, y + r], fill=color)


def render(size, scale=1.0, rounded=True):
    k = size * 4 / 512  # 4倍で描いて縮小
    s = int(512 * k)
    img = Image.new("RGBA", (s, s), BG + (255,))
    d = ImageDraw.Draw(img)
    ox = oy = 256 * (1 - scale)

    def box(b):
        return [(b[0] * scale + ox) * k, (b[1] * scale + oy) * k, (b[2] * scale + ox) * k, (b[3] * scale + oy) * k]

    for p in PANELS:
        d.rounded_rectangle(box(p), radius=int(6 * scale * k), fill=NOREN)
        b = box(p)
        d.rectangle([b[0], b[3] - (b[3] - b[1]) * 0.18, b[2], b[3] - 6 * scale * k], fill=NOREN_DEEP)
    d.rounded_rectangle(box(BAR), radius=int(6 * scale * k), fill=WOOD)
    for g in GLYPH:
        stroke(d, g, 30, INK, k, ox, oy, scale)
    # のれんの切れ目（「ゆ」も切れ目で分かれる）
    for g in GAPS:
        d.rectangle(box(g), fill=BG)
    for st in STEAM:
        stroke(d, st, 11, BRASS, k, ox, oy, scale)
    img = img.resize((size, size), Image.LANCZOS)
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        return out
    return img


def path_d(segs):
    (p0, *_), = segs[:1]
    d = "M%g %g" % p0
    for _, c1, c2, p3 in segs:
        d += " C%g %g %g %g %g %g" % (c1 + c2 + p3)
    return d


def svg():
    panels = "".join(
        f'<rect x="{x0:g}" y="{y0}" width="{x1 - x0:g}" height="{y1 - y0}" rx="6" fill="{hexc(NOREN)}"/>'
        f'<rect x="{x0:g}" y="{y1 - (y1 - y0) * 0.18:g}" width="{x1 - x0:g}" height="{(y1 - y0) * 0.18 - 6:g}" fill="{hexc(NOREN_DEEP)}"/>'
        for x0, y0, x1, y1 in PANELS
    )
    glyph = "".join(f'<path d="{path_d(g)}"/>' for g in GLYPH)
    steam = "".join(f'<path d="{path_d(g)}"/>' for g in STEAM)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="{hexc(BG)}"/>
  {panels}
  <rect x="{BAR[0]}" y="{BAR[1]}" width="{BAR[2] - BAR[0]}" height="{BAR[3] - BAR[1]}" rx="6" fill="{hexc(WOOD)}"/>
  <g fill="none" stroke="{hexc(INK)}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round">{glyph}</g>
  {"".join(f'<rect x="{x0:g}" y="{y0}" width="{x1 - x0:g}" height="{y1 - y0}" fill="{hexc(BG)}"/>' for x0, y0, x1, y1 in GAPS)}
  <g fill="none" stroke="{hexc(BRASS)}" stroke-width="11" stroke-linecap="round">{steam}</g>
</svg>
"""


OUT.mkdir(parents=True, exist_ok=True)
(OUT / "icon.svg").write_text(svg(), encoding="utf-8")
render(192).save(OUT / "icon-192.png")
render(512).save(OUT / "icon-512.png")
render(180, rounded=False).convert("RGB").save(OUT / "apple-touch-icon.png")
render(512, scale=0.74, rounded=False).convert("RGB").save(OUT / "maskable-512.png")
print("ok")
