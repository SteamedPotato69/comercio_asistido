"""Genera las láminas del xTool S1: acomodo en láminas de 490 × 310, SVG por colores, .xcs nativo,
vista previa PNG, hoja de revisión y registro con la revisión automática.

Uso:  python generar.py        →  ../out/
Las medidas salen de params_laser.py; las piezas, de piezas.py. Base del .xcs: ../../generadores/laser.py
(la misma de CAL-0, CAL-1 y CAL-2) y la plantilla ../../_referencia/plantilla_xcs_s1.json.
"""
import json
import math
import os
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import PathPatch, Polygon as MPoly, Rectangle
from rectpack import newPacker, MaxRectsBssf
from shapely import affinity
from shapely.geometry import box

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "generadores"))
from laser import Lamina, ROJO, NEGRO  # noqa: E402

from params_laser import *  # noqa: E402,F403
from piezas import catalogo_v0  # noqa: E402
from texto import texto_caja, texto_d, texto_path, ancho_texto  # noqa: E402

PLANT = os.path.join(AQUI, "..", "..", "_referencia", "plantilla_xcs_s1.json")
OUT = os.path.join(AQUI, "..", "out")
GRUPOS = [("T", "tienda_estructura"), ("A", "almacen_estructura"), ("M", "plaza_estructura"), ("G", "tarima")]
ESC = 10  # rectpack trabaja en décimas de mm (enteros)


# ---------------- acomodo ----------------
def acomodar(piezas):
    W, H = LAMINA[0] - 2 * MARGEN, LAMINA[1] - 2 * MARGEN
    pk = newPacker(rotation=True, pack_algo=MaxRectsBssf)
    for i, p in enumerate(piezas):
        pk.add_rect(math.ceil((p.w + SEP) * ESC), math.ceil((p.h + SEP) * ESC), rid=i)
    pk.add_bin(int((W + SEP) * ESC), int((H + SEP) * ESC), count=float("inf"))
    pk.pack()
    hojas = {}
    for b, x, y, w, h, rid in pk.rect_list():
        p = piezas[rid]
        girada = abs(w - math.ceil((p.w + SEP) * ESC)) > 0
        hojas.setdefault(b, []).append((p, MARGEN + x / ESC, MARGEN + y / ESC, girada))
    assert sum(len(v) for v in hojas.values()) == len(piezas), "quedaron piezas sin acomodar"
    return [hojas[k] for k in sorted(hojas)]


def colocar(p, x, y, girada):
    """Devuelve (polígono, textos) en coordenadas de la lámina."""
    poly, tx = p.poly, [dict(t) for t in p.textos]
    if girada:  # 90° horario con y hacia abajo: (x, y) → (h − y, x)
        h0 = p.h
        poly = affinity.affine_transform(poly, [0, -1, 1, 0, h0, 0])
        for t in tx:
            t["x"], t["y"], t["ang"] = h0 - t["y"], t["x"], t["ang"] + 90
    poly = affinity.translate(poly, x, y)
    for t in tx:
        t["x"] += x
        t["y"] += y
    return poly, tx


# ---------------- revisión automática ----------------
def revisar_pieza(p):
    poly = p.poly
    r = dict(codigo=p.codigo, medida=[round(p.w, 2), round(p.h, 2)], valida=poly.is_valid, una_pieza=poly.geom_type == "Polygon")
    resp = []
    if r["una_pieza"]:
        ext = poly.exterior
        huecos = list(poly.interiors)
        resp += [ext.distance(hh) for hh in huecos]
        resp += [huecos[i].distance(huecos[j]) for i in range(len(huecos)) for j in range(i + 1, len(huecos))]
    r["respaldo_min"] = round(min(resp), 2) if resp else None
    rr = 1.9  # apertura morfológica: material de menos de 3,8 mm de ancho desaparece
    delgado = poly.difference(poly.buffer(-rr, join_style=2).buffer(rr, join_style=2))
    comps = list(getattr(delgado, "geoms", [delgado])) if not delgado.is_empty else []
    r["zonas_delgadas_mm2"] = [round(c.area, 1) for c in comps if c.area > 2.0]
    malos = [t["s"] for t in p.textos if not texto_caja(t["s"], t["x"], t["y"], t["alto"], t["ang"]).within(poly.buffer(-0.3))]
    r["textos_fuera"] = malos
    r["ok"] = r["valida"] and r["una_pieza"] and (r["respaldo_min"] is None or r["respaldo_min"] >= RESPALDO - 0.05) \
        and not r["zonas_delgadas_mm2"] and not malos
    return r


def largo_corte(poly):
    return poly.exterior.length + sum(i.length for i in poly.interiors)


def seg_grabado(t):
    lineas = t["alto"] / 0.1          # densidad 100 líneas/cm
    return lineas * (ancho_texto(t["s"], t["alto"]) + 4) / GRABA["speed"]


# ---------------- salida ----------------
def exportar(nombre, colocadas):
    L = Lamina(nombre, LAMINA[0], LAMINA[1])
    corte_mm, grab_s, contornos = 0.0, 0.0, 0
    geoms = []
    for p, x, y, g in colocadas:
        poly, tx = colocar(p, x, y, g)
        geoms.append((p, poly, tx))
        par_ext = dict(CORTE, **PUENTES) if (p.pequena or min(p.w, p.h) < PIEZA_PEQUENA) else CORTE
        for k, ring in enumerate([poly.exterior] + list(poly.interiors)):
            pts = list(ring.coords)[:-1]
            L.poligono(pts, ROJO, "corte", par_ext if k == 0 else CORTE, p.codigo if k == 0 else f"{p.codigo} hueco")
            contornos += 1
        corte_mm += largo_corte(poly)
        for t in tx:
            L.els.append(dict(t="PATH", d=texto_d(t["s"], t["x"], t["y"], t["alto"], t["ang"]), cerrado=True, relleno=True,
                              color=NEGRO, proc="grabado", params=GRABA, et=t["s"]))
            grab_s += seg_grabado(t)
    svgp = os.path.join(OUT, f"{nombre}.svg")
    open(svgp, "w", encoding="utf-8").write(L.svg())
    pngp = os.path.join(OUT, f"{nombre}.png")
    vista(nombre, geoms, pngp, corte_mm, grab_s)
    d = json.loads(L.xcs(PLANT, dx=ORIGEN[0], dy=ORIGEN[1], png_cover=pngp))
    d["device"]["data"]["value"][0][1]["data"]["LASER_PLANE"]["thickness"] = T   # enfoque con el espesor real
    xcsp = os.path.join(OUT, f"{nombre}.xcs")
    open(xcsp, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False))
    min_corte = corte_mm / CORTE["speed"] / 60 + contornos * 0.6 / 60
    return geoms, dict(lamina=nombre, piezas=[p.codigo for p, *_ in colocadas], n=len(colocadas), contornos=contornos,
                       corte_m=round(corte_mm / 1000, 2), min_corte=round(min_corte, 1), min_grabado=round(grab_s / 60, 1),
                       min_total=round(min_corte + grab_s / 60, 1), objetos_xcs=len(d["canvas"][0]["displays"]))


def revisar_lamina(geoms):
    W, H = LAMINA
    util = box(MARGEN - 1e-6, MARGEN - 1e-6, W - MARGEN + 1e-6, H - MARGEN + 1e-6)
    fuera = [p.codigo for p, poly, _ in geoms if not poly.within(util)]
    sep = min((geoms[i][1].distance(geoms[j][1]) for i in range(len(geoms)) for j in range(i + 1, len(geoms))), default=None)
    cabe_s1 = ORIGEN[0] + W <= AREA_S1[0] and ORIGEN[1] + H <= AREA_S1[1]
    return dict(fuera_de_margen=fuera, separacion_min=round(sep, 2) if sep is not None else None, cabe_en_s1=cabe_s1,
                ok=not fuera and (sep is None or sep >= SEP - 0.05) and cabe_s1)


def vista(nombre, geoms, ruta, corte_mm, grab_s):
    W, H = LAMINA
    fig, ax = plt.subplots(figsize=(13, 13 * (AREA_S1[1] + 20) / (AREA_S1[0] + 4)), dpi=110)
    ax.add_patch(Rectangle((-ORIGEN[0], -ORIGEN[1]), AREA_S1[0], AREA_S1[1], fill=False, ls="--", lw=0.8, ec="#999"))
    ax.add_patch(Rectangle((0, 0), W, H, fc="#f3ead8", ec="#8a7a5a", lw=1))
    for p, poly, tx in geoms:
        col = "#1f5fd6" if (p.pequena or min(p.w, p.h) < PIEZA_PEQUENA) else "#d81b1b"
        ax.add_patch(MPoly(list(poly.exterior.coords), closed=True, fc="#e2c99a", ec=col, lw=0.7))
        for hole in poly.interiors:
            ax.add_patch(MPoly(list(hole.coords), closed=True, fc="#f3ead8", ec=col, lw=0.6))
        for t in tx:
            ax.add_patch(PathPatch(texto_path(t["s"], t["x"], t["y"], t["alto"], t["ang"]), fc="#222", ec="none"))
    ax.set_xlim(-ORIGEN[0] - 2, AREA_S1[0] - ORIGEN[0] + 2)
    ax.set_ylim(AREA_S1[1] - ORIGEN[1] + 2, -ORIGEN[1] - 14)
    ax.set_aspect("equal")
    ax.axis("off")
    ax.text(0, -6, f"{nombre} · lámina {W:g} × {H:g} mm · {len(geoms)} piezas · corte {corte_mm / 1000:.1f} m a {CORTE['speed']} mm/s "
                   f"≈ {corte_mm / CORTE['speed'] / 60:.0f} min + grabado ≈ {grab_s / 60:.0f} min · rojo = corte, azul = corte con puentes, "
                   f"negro = grabado · línea gris = área del S1", fontsize=8.5)
    fig.tight_layout()
    fig.savefig(ruta)
    plt.close(fig)


def hoja_revision(rutas, salida):
    import matplotlib.image as mpimg
    n = len(rutas)
    fig = plt.figure(figsize=(20, 7 * math.ceil(n / 2)), dpi=80)
    for i, r in enumerate(rutas):
        a = fig.add_subplot(math.ceil(n / 2), 2, i + 1)
        a.imshow(mpimg.imread(r))
        a.axis("off")
    fig.suptitle(f"Revisión láminas láser {VERSION} · MDF {T} mm · uniones provisionales hasta CAL-2", fontsize=16)
    fig.tight_layout()
    fig.savefig(salida)
    plt.close(fig)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    piezas = catalogo_v0()
    reg_piezas = [revisar_pieza(p) for p in piezas]
    laminas, pngs = [], []
    for g, nombre in GRUPOS:
        hojas = acomodar([p for p in piezas if p.grupo == g])
        for k, col in enumerate(hojas, start=1):
            nom = f"LAM-{g}{k}_{nombre}_{VERSION}"
            geoms, info = exportar(nom, col)
            info.update(revisar_lamina(geoms))
            laminas.append(info)
            pngs.append(os.path.join(OUT, f"{nom}.png"))
    hoja_revision(pngs, os.path.join(OUT, f"REVISION_laminas_{VERSION}.png"))
    colocadas = sum(l["n"] for l in laminas)
    reg = dict(version=VERSION, mdf=T, lamina=LAMINA, corte=CORTE, uniones=dict(mortaja=UNION_MORTAJA, agujero_cuna=UNION_AGUJERO_CUNA,
               cruce=UNION_CRUCE, metida=UNION_METIDA), piezas_catalogo=len(piezas), piezas_colocadas=colocadas,
               laminas=laminas, piezas=reg_piezas)
    json.dump(reg, open(os.path.join(OUT, f"registro_{VERSION}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"piezas {len(piezas)} · colocadas {colocadas}")
    for l in laminas:
        print(f"{l['lamina']:38s} {l['n']:3d} pzas  corte {l['corte_m']:5.2f} m  ≈ {l['min_total']:5.1f} min  sep {l['separacion_min']}  "
              f"fuera {l['fuera_de_margen']}  s1 {l['cabe_en_s1']}  xcs {l['objetos_xcs']}  ok {l['ok']}")
    malas = [r for r in reg_piezas if not r["ok"]]
    print("piezas con alerta:", len(malas))
    for r in malas[:20]:
        print("  ", r)
