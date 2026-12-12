"""Generate the Stedio logo kit (PM-857, Guy approved 12 Dec 2026).

Run from a full checkout: `pip install fonttools cairosvg && python3 brand/logo/source/generate.py`.
Writes the kit to /tmp/stedio-logo-kit (or $OUT); copy svg/, png/, pdf/ and email-signature/ back to brand/logo/.
mark_src.svgfrag is the website mark (option B). The wordmark is Heebo Bold, outlined.
"""
import os, re, json, shutil
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
import cairosvg

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("OUT", "/tmp/stedio-logo-kit")
FONT = os.path.join(HERE, "..", "..", "..", "apps", "mobile", "assets", "fonts", "Heebo-Bold.ttf")

INK, ACC, BAND, PAPER, NIGHT_INK = "#1D1B16", "#0B7A75", "#9CCFC9", "#FFFFFF", "#F5F1E8"
src = open(os.path.join(HERE, "mark_src.svgfrag")).read()
TRACE = re.search(r'<path d="(M50\.0 19\.9[^"]+)"', src).group(1)

# ---------- mark (viewBox 8 8 84 84) ----------
def mark_colour():
    return (f'<circle cx="50" cy="50" r="40" fill="{PAPER}"/>'
            f'<circle cx="50" cy="50" r="27.5" fill="none" stroke="{BAND}" stroke-width="8" stroke-opacity="0.9"/>'
            f'<path d="{TRACE}" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>'
            f'<line x1="77.7" y1="34.0" x2="83.8" y2="30.5" stroke="{ACC}" stroke-width="1.8"/>'
            f'<circle cx="83.8" cy="30.5" r="3.2" fill="{ACC}"/>'
            f'<circle cx="50" cy="50" r="17" fill="{ACC}"/>'
            '<rect x="44.44" y="44.12" width="3.27" height="5.56" rx="1.63" fill="#FFFFFF"/>'
            '<rect x="52.29" y="44.12" width="3.27" height="5.56" rx="1.63" fill="#FFFFFF"/>'
            '<path transform="translate(45.26 52.62) scale(0.2360)" d="M1 3 C11 21 29 21 39 3" fill="none" '
            'stroke="#FFFFFF" stroke-width="4.16" stroke-linecap="round"/>')

import math
def _bez(t,p):
    (x0,y0),(x1,y1),(x2,y2),(x3,y3)=p; u=1-t
    return (u**3*x0+3*u*u*t*x1+3*u*t*t*x2+t**3*x3, u**3*y0+3*u*u*t*y1+3*u*t*t*y2+t**3*y3)
def _smile_outline():
    # Outline of the stroked smile (round caps) in mark coordinates, so it can be cut out with evenodd.
    P=[(1,3),(11,21),(29,21),(39,3)]; k=0.2360; ox,oy=45.26,52.62; r=4.16/2*k
    pts=[_bez(i/40,P) for i in range(41)]; pts=[(ox+x*k,oy+y*k) for x,y in pts]
    def nrm(i):
        a=pts[max(i-1,0)]; b=pts[min(i+1,40)]; dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy); return (-dy/L,dx/L)
    up=[(x+nrm(i)[0]*r,y+nrm(i)[1]*r) for i,(x,y) in enumerate(pts)]
    dn=[(x-nrm(i)[0]*r,y-nrm(i)[1]*r) for i,(x,y) in enumerate(pts)]
    def cap(c,n,sign):
        a0=math.atan2(n[1],n[0]); return [(c[0]+r*math.cos(a0+sign*math.pi*j/8),c[1]+r*math.sin(a0+sign*math.pi*j/8)) for j in range(1,8)]
    n0=nrm(0); nE=nrm(40)
    ring=up+cap(pts[40],nE,-1)+dn[::-1]+cap(pts[0],(-n0[0],-n0[1]),-1)
    return "M"+" L".join(f"{x:.3f} {y:.3f}" for x,y in ring)+" Z"
def _rrect(x,y,w,h):
    r=w/2
    return (f"M{x+r:.3f} {y:.3f} A{r:.3f} {r:.3f} 0 0 1 {x+w:.3f} {y+r:.3f} L{x+w:.3f} {y+h-r:.3f} "
            f"A{r:.3f} {r:.3f} 0 0 1 {x:.3f} {y+h-r:.3f} L{x:.3f} {y+r:.3f} A{r:.3f} {r:.3f} 0 0 1 {x+r:.3f} {y:.3f} Z")
FACE_CUT = ("M33 50 A17 17 0 1 0 67 50 A17 17 0 1 0 33 50 Z "
            + _rrect(44.44,44.12,3.27,5.56)+" "+_rrect(52.29,44.12,3.27,5.56)+" "+_smile_outline())

def mark_mono(c, mid=None):
    # One colour only: dial trace, now hand and face disc; eyes and smile are cut out (transparent).
    return (f'<path d="{TRACE}" fill="none" stroke="{c}" stroke-width="2.6" stroke-linejoin="round"/>'
            f'<line x1="77.7" y1="34.0" x2="83.8" y2="30.5" stroke="{c}" stroke-width="1.8"/>'
            f'<circle cx="83.8" cy="30.5" r="3.2" fill="{c}"/>'
            f'<path d="{FACE_CUT}" fill="{c}" fill-rule="evenodd"/>')

# ---------- wordmark (Heebo Bold, outlined) ----------
font = TTFont(FONT)
gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font["hmtx"]
UPM = font["head"].unitsPerEm
CAP = font["OS/2"].sCapHeight

def word_path(text, size):
    """Return (svg path d, width, cap height) in px, baseline at y=0 (y down)."""
    k = size / UPM
    pen = SVGPathPen(gs)
    x = 0
    for ch in text:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (k, 0, 0, -k, x, 0))
        gs[g].draw(tp)
        x += hmtx[g][0] * k
    bp = BoundsPen(gs); x2 = 0
    for ch in text:
        g = cmap[ord(ch)]
        gs[g].draw(TransformPen(bp, (k, 0, 0, -k, x2, 0))); x2 += hmtx[g][0] * k
    return pen.getCommands(), bp.bounds, CAP * k

# Site proportions: mark 32 px, Heebo Bold 22 px, gap 10 px. Scale x4 for a clean master.
MARK_PX, FONT_PX, GAP_PX = 128, 88, 40
wd, wb, cap = word_path("Stedio", FONT_PX)
wx0, wy0, wx1, wy1 = wb  # bounds in y-down coords (ymin = top of 'd', ymax = bottom)

def wordmark_svg(c):
    pad = 0
    w, h = wx1 - wx0, wy1 - wy0
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{wx0:.2f} {wy0:.2f} {w:.2f} {h:.2f}" '
            f'width="{w:.0f}" height="{h:.0f}" role="img" aria-label="Stedio"><title>Stedio</title>'
            f'<path d="{wd}" fill="{c}"/></svg>')

def mark_svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 8 84 84" width="{MARK_PX}" height="{MARK_PX}" '
            f'role="img" aria-label="Stedio"><title>Stedio</title>{body}</svg>')

def horizontal_svg(body, c):
    # mark box 0..MARK_PX, text vertically centred on the cap height (as on the website).
    s = MARK_PX / 84
    tx = MARK_PX + GAP_PX - wx0
    base = MARK_PX / 2 + cap / 2
    top = min(0, base + wy0); bot = max(MARK_PX, base + wy1)
    W = MARK_PX + GAP_PX + (wx1 - wx0)
    H = bot - top
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {top:.2f} {W:.2f} {H:.2f}" '
            f'width="{W:.0f}" height="{H:.0f}" role="img" aria-label="Stedio"><title>Stedio</title>'
            f'<g transform="scale({s:.6f}) translate(-8 -8)">{body}</g>'
            f'<path transform="translate({tx:.2f} {base:.2f})" d="{wd}" fill="{c}"/></svg>')

VARIANTS = {
    "colour-light": (mark_colour(), INK),
    "colour-dark": (mark_colour(), NIGHT_INK),
    "white": (None, "#FFFFFF"),
    "black": (None, "#000000"),
}
PNG_BASE = {"horizontal": 120, "mark": 256, "wordmark": 72}  # 1x height in px

shutil.rmtree(OUT, ignore_errors=True)
for d in ("svg", "png", "pdf", "email-signature"):
    os.makedirs(os.path.join(OUT, d))

made = []
for v, (body, c) in VARIANTS.items():
    mb = body if body else mark_mono(c, f"face-{v}")
    files = {
        "horizontal": horizontal_svg(mb, c),
        "mark": mark_svg(mb),
        "wordmark": wordmark_svg(c),
    }
    if v == "colour-dark":
        files.pop("mark")  # the colour mark is the same on light and dark (white disc)
    for kind, svg in files.items():
        name = f"stedio-{kind}-{v}" if kind != "mark" or v not in ("colour-light",) else "stedio-mark-colour"
        svgp = os.path.join(OUT, "svg", name + ".svg")
        open(svgp, "w").write(svg)
        cairosvg.svg2pdf(bytestring=svg.encode(), write_to=os.path.join(OUT, "pdf", name + ".pdf"))
        for sc in (1, 2, 4):
            suffix = "" if sc == 1 else f"@{sc}x"
            cairosvg.svg2png(bytestring=svg.encode(), output_height=PNG_BASE[kind] * sc,
                             write_to=os.path.join(OUT, "png", f"{name}{suffix}.png"))
        made.append(name)

# Email signature: colour-on-light horizontal, shown 40 px tall; ship 1x and 2x (+3x for retina phones).
sig = horizontal_svg(mark_colour(), INK)
for sc in (1, 2, 3):
    suffix = "" if sc == 1 else f"@{sc}x"
    cairosvg.svg2png(bytestring=sig.encode(), output_height=40 * sc,
                     write_to=os.path.join(OUT, "email-signature", f"stedio-email-signature{suffix}.png"))
print(json.dumps(made, indent=1))
