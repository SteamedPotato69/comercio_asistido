"""Piezas funcionales v0: todas paramétricas; las medidas de los equipos salen de params.py.

F1 Soporte fijo de la celda   — extremo fijo de la barra en voladizo, atornillado a la tapa del doble fondo.
F2 Separador de la bandeja    — extremo libre: levanta la bandeja de MDF para que solo toque la celda ahí.
F3 Cuna del RC522             — sostiene el lector justo bajo la ventana de acetato de la caja NFC (paredes en MDF).
F4 Puente del ESP32 (×3)      — apoya la placa por los extremos sin pines; los dupont bajan por un calado de la tapa.
F5 Atril del botón SNZB-01P   — inclinado 15° hacia el público.
Origen de las medidas: ver params.py ([ind] típicas, [med] calibrador, [cal] cupón).
"""
import math

from build123d import *

from comun import exportar
from params import (CELDA, ESP32, H_DESLIZA, M3_CABEZA, M3_LIBRE, M4_CABEZA, M4_LIBRE, MDF, RC522, SNZB01P)

BASE = (Align.CENTER, Align.CENTER, Align.MIN)
PERFIL_CARGA = "0,20 Standard · 4 paredes · relleno 40 % gyroid · sin soportes"
PERFIL_LIVIANO = "0,20 Standard · 2 paredes · relleno 10 % · sin soportes"


def tornillo_avellanado_abajo(x, y, h, libre, cabeza, prof):
    """Agujero pasante con caja para la cabeza desde abajo (la cara de abajo va en la cama: el puente de la caja es corto)."""
    return Pos(x, y, 0) * (Cylinder(libre / 2, h, align=BASE) + Cylinder(cabeza / 2, prof, align=BASE))


def f1_soporte_celda():
    c = CELDA
    largo, ancho, alto = 30.0, 44.0, 15.0     # alto = luz bajo la celda para que flexione sin tocar
    p = Box(largo, ancho, alto, align=BASE)
    p = fillet(p.edges().filter_by(Axis.Z), 3)
    # asiento de la celda: rebaje de 1 mm que la centra (ancho celda + holgura deslizante)
    p -= Pos(0, 0, alto - 1.0) * Box(largo, c["A"] + H_DESLIZA, 1.0, align=BASE)
    # dos M4 a la celda, desde abajo (caja de cabeza de 8 mm de alto → quedan 7 mm de plástico)
    x0 = largo / 2 - c["he"]
    for x in (x0, x0 - c["hc"]):
        p -= tornillo_avellanado_abajo(x, 0, alto, M4_LIBRE, M4_CABEZA, 8.0)
    # dos M3 a la tapa de MDF, por las alas
    for y in (-16.0, 16.0):
        p -= Pos(0, y, 0) * Cylinder(M3_LIBRE / 2, alto, align=BASE)
        p -= Pos(0, y, 4.0) * Cylinder(M3_CABEZA / 2, alto, align=BASE)  # cabeza arriba, asiento a 4 mm
    return p


def f2_separador():
    c = CELDA
    largo, ancho, alto = 25.0, c["A"] + 6.0, 6.0
    p = fillet(Box(largo, ancho, alto, align=BASE).edges().filter_by(Axis.Z), 2)
    x0 = largo / 2 - c["he"]
    for x in (x0, x0 - c["hc"]):
        p -= Pos(x, 0, 0) * Cylinder(M4_LIBRE / 2, alto, align=BASE)
    # guía de 1 mm que abraza la celda por abajo: no gira al apretar
    p -= Box(largo, c["A"] + H_DESLIZA, 1.0, align=BASE)
    return p


def f3_cuna_rc522(alto=9.0):
    r = RC522
    hol = H_DESLIZA / 2
    li, ai = r["L"] + 2 * hol, r["A"] + 2 * hol
    pared = 1.6
    le, ae = li + 2 * pared, ai + 2 * pared
    marco = Box(le, ae, alto, align=BASE) - Box(li, ai, alto, align=BASE)
    # repisa de 2 mm a 1,6 mm (espesor de placa) bajo el borde superior: la placa descansa ahí
    rep = Pos(0, 0, alto - r["e"] - 2.0) * (Box(li, ai, 2.0, align=BASE) - Box(li - 4, ai - 4, 2.0, align=BASE))
    p = marco + rep
    # sin repisa del lado de los pines (la tira está a ~2,5 mm del borde)
    p -= Pos(li / 2 - 2.0, 0, 0) * Box(4.0, ai, alto, align=BASE)
    # dos labios de retención de 0,8 mm sobre los lados largos (la placa entra flexionándolos)
    for sy in (-1, 1):
        p += Pos(0, sy * (ai / 2 + pared / 2 - 0.4), alto) * Box(14, pared + 0.8, 1.0, align=BASE)
    # salida de la tira de pines (lado corto) y de los cables
    p -= Pos(li / 2 + pared / 2, 0, 0) * Box(pared + 1, r["hdr_l"] + 3, alto - r["e"] - 2.0, align=BASE)
    # orejas para fijar a la tapa con M3, en los lados largos (el lado corto de los pines queda abierto abajo)
    for sy in (-1, 1):
        p += Pos(0, sy * (ae / 2 + 4), 0) * (Cylinder(4.5, 3, align=BASE) + Pos(0, -sy * 2.5, 0) * Box(9, 5, 3, align=BASE))
        p -= Pos(0, sy * (ae / 2 + 4), 0) * Cylinder(M3_LIBRE / 2, 3, align=BASE)
    return p


def f4_puente_esp32(alto=18.0):
    """Dos estribos unidos por largueros. La placa apoya en los extremos sin pines (USB y antena)."""
    e = ESP32
    hol = H_DESLIZA / 2
    li, ai = e["L"] + 2 * hol, e["A"] + 2 * hol
    pared = 1.6
    le, ae = li + 2 * pared, ai + 2 * pared
    p = Box(le, ae, alto + 3, align=BASE) - Pos(0, 0, 0) * Box(li - 2 * e["apoyo"], ae, alto + 3, align=BASE)
    # bolsillo para la placa (3 mm de borde alrededor)
    p -= Pos(0, 0, alto) * Box(li, ai, 3, align=BASE)
    # túnel por debajo para los dupont (a lo ancho)
    p -= Box(le, ai - 4, alto - 3, align=BASE)
    # ventana del USB en un extremo
    p -= Pos(le / 2, 0, alto - 1) * Box(pared * 3, 12, 6, align=BASE)
    # largueros laterales bajos (rigidez), con hueco central para los pines
    for sy in (-1, 1):
        p += Pos(0, sy * (ae / 2 - pared / 2), 0) * Box(le, pared, 4, align=BASE)
    # orejas M3 en esquinas opuestas, pegadas a los largueros
    for sx, sy in ((-1, -1), (1, 1)):
        x, y = sx * (le / 2 + 4), sy * (ae / 2 - 3)
        p += Pos(x, y, 0) * (Cylinder(4.5, 3, align=BASE) + Pos(-sx * 3, 0, 0) * Box(6, 9, 3, align=BASE))
        p -= Pos(x, y, 0) * Cylinder(M3_LIBRE / 2, 3, align=BASE)
    return p


def f5_atril_snzb():
    """Cuña con bolsillo inclinado 15°. Sin tornillos: se fija con cinta doble faz (cabe el botón encima)."""
    s = SNZB01P
    a = math.radians(15.0)
    hol = H_DESLIZA / 2
    li, ai = s["L"] + 2 * hol, s["A"] + 2 * hol
    pared, prof, h0 = 2.0, 7.0, 4.0
    le, ae = li + 2 * pared, ai + 2 * pared
    h1 = h0 + le * math.tan(a)
    plano = Plane(origin=(0, 0, (h0 + h1) / 2), z_dir=(-math.sin(a), 0, math.cos(a)))
    cuerpo = Box(le, ae, h1 + prof + 5, align=BASE)
    cuerpo -= plano.offset(prof) * Box(400, 400, 100, align=BASE)
    cuerpo -= plano * Box(li, ai, prof + 1, align=BASE)
    cuerpo -= plano * Pos(-le / 2, 0, 0) * Cylinder(9, 40, align=(Align.CENTER, Align.CENTER, Align.CENTER))
    return cuerpo


def generar():
    ok = []
    ok.append(exportar(f1_soporte_celda(), "F1_soporte_celda", "funcionales", "extremo fijo de la celda (estante)", "negro",
                       PERFIL_CARGA, "4× tornillo: 2 M4 a la celda (desde abajo), 2 M3 a la tapa"))
    ok.append(exportar(f2_separador(), "F2_separador_bandeja", "funcionales", "extremo libre de la celda → bandeja MDF", "negro",
                       PERFIL_CARGA, "2 M4 desde arriba atraviesan bandeja + separador hasta la celda"))
    ok.append(exportar(f3_cuna_rc522(), "F3_cuna_rc522", "funcionales", "lector bajo la ventana de la caja NFC", "negro",
                       PERFIL_LIVIANO, "pestañas de retención; sin tornillos en la placa"))
    ok.append(exportar(f4_puente_esp32(), "F4_puente_esp32", "funcionales", "ESP32 estante, caja y gateway BLE (imprimir 3)", "negro",
                       PERFIL_LIVIANO, "medidas del DevKit V1 típico; el CH340C USB-C se ajusta al medir"))
    ok.append(exportar(f5_atril_snzb(), "F5_atril_snzb01p", "funcionales", "botón de asistencia (almacén)", "negro",
                       PERFIL_LIVIANO, "inclinado 15°, muesca para el dedo; se pega con doble faz"))
    return ok


if __name__ == "__main__":
    for f in generar():
        print(f["pieza"], f["mm"], f["g_macizo"], "g macizo", "cerrada" if f["cerrada"] else "ABIERTA", "cabe" if f["cabe"] else "NO CABE")
