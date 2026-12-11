"""Texto en contornos para grabado de relleno, centrado en (x, y) y girado `ang` grados (horario, y hacia abajo)."""
import math

from matplotlib.font_manager import FontProperties
from matplotlib.path import Path as MPath
from matplotlib.textpath import TextPath
from shapely.geometry import Polygon
from shapely.ops import unary_union

FONT = FontProperties(family="DejaVu Sans", weight="bold")


def _fmt(v):
    return f"{v:.3f}".rstrip("0").rstrip(".")


def _trans(x, y, alto, ang, ext):
    k = alto / max(ext.height, 1e-6)
    cx, cy = (ext.x0 + ext.x1) / 2, (ext.y0 + ext.y1) / 2
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)

    def T(vx, vy):
        px, py = (vx - cx) * k, -(vy - cy) * k  # centrar, escalar, voltear (la fuente crece hacia arriba)
        return x + px * ca - py * sa, y + px * sa + py * ca
    return T


def texto_d(s, x, y, alto, ang=0):
    """Devuelve el atributo d (M/L/Q/C/Z) del texto en contornos."""
    tp = TextPath((0, 0), s, size=1, prop=FONT)
    T = _trans(x, y, alto, ang, tp.get_extents())
    d, verts, codes, i = [], tp.vertices, tp.codes, 0
    P = lambda v: "{} {}".format(*map(_fmt, T(*v)))
    while i < len(codes):
        c = codes[i]
        if c == MPath.MOVETO: d.append("M" + P(verts[i])); i += 1
        elif c == MPath.LINETO: d.append("L" + P(verts[i])); i += 1
        elif c == MPath.CURVE3: d.append("Q" + P(verts[i]) + " " + P(verts[i + 1])); i += 2
        elif c == MPath.CURVE4: d.append("C" + P(verts[i]) + " " + P(verts[i + 1]) + " " + P(verts[i + 2])); i += 3
        elif c == MPath.CLOSEPOLY: d.append("Z"); i += 1
        else: i += 1
    return "".join(d)


def texto_caja(s, x, y, alto, ang=0):
    """Caja (shapely) que ocupa el texto, para revisar que quepa dentro de su pieza."""
    tp = TextPath((0, 0), s, size=1, prop=FONT)
    ext = tp.get_extents()
    T = _trans(x, y, alto, ang, ext)
    return Polygon([T(ext.x0, ext.y0), T(ext.x1, ext.y0), T(ext.x1, ext.y1), T(ext.x0, ext.y1)])


def texto_path(s, x, y, alto, ang=0):
    """Path de matplotlib ya transformado (para la vista previa: respeta los huecos de 0, 4, 6, 8, 9, A…)."""
    tp = TextPath((0, 0), s, size=1, prop=FONT)
    T = _trans(x, y, alto, ang, tp.get_extents())
    return MPath([T(*v) for v in tp.vertices], tp.codes)


def ancho_texto(s, alto):
    ext = TextPath((0, 0), s, size=1, prop=FONT).get_extents()
    return ext.width * alto / max(ext.height, 1e-6)
