"""Props 1:1 huecos para rellenar con arena: el mismo producto pasa por la balanza y por la caja NFC.

Cada prop = cuerpo (se imprime con la boca hacia arriba) + tapa con faldón a presión (se imprime boca abajo).
La calcomanía NTAG215 se pega ADENTRO, sobre el piso, centrada en el anillo guía, antes de echar la arena:
queda protegida y el RC522 la lee a través de 1 mm de PLA. Sin metal: el NFC no lee sobre metal.
Masa objetivo: distinta entre productos (≥ 30 g de separación) y ≥ 50 g (NFR5 del diseño).
"""
import math

from build123d import *

from comun import exportar
from params import ARENA_DENS, FONDO_PROP, H_PRESION, LINEA, NTAG, PARED_PROP, PLA_DENS

FALDON = 5.0        # [Claude] profundidad del faldón de la tapa
PARED_FALDON = 1.2  # [Claude] 3 líneas: el faldón es lo que aprieta
TAPA = 1.2          # [Claude] espesor del techo de la tapa
BASE = (Align.CENTER, Align.CENTER, Align.MIN)

# nombre, forma, medidas exteriores del cuerpo (mm), masa objetivo total (g), color sugerido
PROPS = [
    ("P1_cajita_te", "caja", (45.0, 30.0, 60.0), 90, "blanco + etiqueta de papel"),
    ("P2_frasco", "cil", (50.0, 50.0, 60.0), 130, "blanco + etiqueta de papel"),
    ("P3_jabon", "caja", (60.0, 40.0, 25.0), 60, "blanco + etiqueta de papel"),
]


def anillo_guia(z):
    r = NTAG["d"] / 2 + 0.6
    return Pos(0, 0, z) * (Cylinder(r + LINEA * 2, 0.6, align=BASE) - Cylinder(r, 0.6, align=BASE))


def cuerpo(forma, L, A, H):
    p = PARED_PROP
    if forma == "caja":
        ext = Box(L, A, H, align=BASE)
        ext = fillet(ext.edges().filter_by(Axis.Z), 3.0)
        hueco = Pos(0, 0, FONDO_PROP) * Box(L - 2 * p, A - 2 * p, H, align=BASE)
        hueco = fillet(hueco.edges().filter_by(Axis.Z), 3.0 - p)
    else:
        ext = Cylinder(L / 2, H, align=BASE)
        hueco = Pos(0, 0, FONDO_PROP) * Cylinder(L / 2 - p, H, align=BASE)
    return ext - hueco + anillo_guia(FONDO_PROP)


def tapa(forma, L, A):
    """Se imprime boca abajo: el techo en la cama y el faldón hacia arriba."""
    p, c = PARED_PROP, H_PRESION / 2
    if forma == "caja":
        techo = fillet(Box(L, A, TAPA, align=BASE).edges().filter_by(Axis.Z), 3.0)
        li, ai = L - 2 * p - 2 * c, A - 2 * p - 2 * c
        fal = Box(li, ai, FALDON, align=BASE) - Box(li - 2 * PARED_FALDON, ai - 2 * PARED_FALDON, FALDON, align=BASE)
        fal = Pos(0, 0, TAPA) * fal
        return techo + fal
    # frasco: tapa de «rosca» falsa, 2 mm más ancha y con estrías
    R = L / 2 + 1.0
    techo = Cylinder(R, TAPA + 6.0, align=BASE)
    techo -= Pos(0, 0, TAPA) * Cylinder(L / 2 + 0.25, 6.0, align=BASE)  # el cuello del frasco entra aquí
    for k in range(24):
        a = 2 * math.pi * k / 24
        techo -= Pos(R * math.cos(a), R * math.sin(a), 0) * Cylinder(0.6, TAPA + 6.0, align=BASE)
    ri = L / 2 - p - c
    fal = Pos(0, 0, TAPA) * (Cylinder(ri, FALDON + 6.0, align=BASE) - Cylinder(ri - PARED_FALDON, FALDON + 6.0, align=BASE))
    return techo + fal


def generar():
    tabla = []
    for nombre, forma, (L, A, H), meta, color in PROPS:
        cu = cuerpo(forma, L, A, H)
        ta = tapa(forma, L, A)
        f1 = exportar(cu, nombre + "_cuerpo", "props", "producto 1:1 (balanza + caja NFC)", color,
                      "0,20 Standard · 2 paredes · relleno 0 % · sin soportes", "boca arriba")
        f2 = exportar(ta, nombre + "_tapa", "props", "tapa a presión", color,
                      "0,20 Standard · 3 paredes · sin soportes", "techo en la cama")
        p = PARED_PROP
        if forma == "caja":
            v_int = (L - 2 * p) * (A - 2 * p) * (H - FONDO_PROP - FALDON)
        else:
            v_int = math.pi * (L / 2 - p) ** 2 * (H - FONDO_PROP - FALDON)
        v_int /= 1000
        g_pla = (cu.volume + ta.volume) / 1000 * PLA_DENS
        arena_max = v_int * ARENA_DENS
        arena = meta - g_pla
        tabla.append(dict(prop=nombre, medidas=f"{L:g} × {A:g} × {H:g}", pla_g=round(g_pla, 1),
                          v_util_cm3=round(v_int, 1), arena_max_g=round(arena_max), meta_g=meta,
                          arena_g=round(arena), llenado=f"{arena / arena_max * 100:.0f} %"))
    return tabla


if __name__ == "__main__":
    for t in generar():
        print(t)
