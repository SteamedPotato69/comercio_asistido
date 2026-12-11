"""Exportación y revisión automática de piezas: STEP + STL + 3MF, malla cerrada, cabe en la cama, gramos y vistas."""
import json
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import trimesh
from build123d import Mesher, export_step, export_stl
from mpl_toolkits.mplot3d.art3d import Poly3DCollection

from params import CAMA, PLA_DENS, VERSION

OUT = os.path.join(os.path.dirname(__file__), "..", "out")
REGISTRO = []


def exportar(pieza, nombre, grupo, uso, color, perfil, notas=""):
    """pieza: Part de build123d, apoyada en z = 0 en su orientación de impresión."""
    d = os.path.join(OUT, grupo)
    os.makedirs(d, exist_ok=True)
    base = os.path.join(d, f"{nombre}_{VERSION}")
    export_step(pieza, base + ".step")
    export_stl(pieza, base + ".stl", tolerance=0.02, angular_tolerance=0.2)
    m = Mesher()
    m.add_shape(pieza, part_number=nombre)
    m.write(base + ".3mf")

    malla = trimesh.load(base + ".stl")
    bb = pieza.bounding_box()
    tam = (bb.size.X, bb.size.Y, bb.size.Z)
    vol = pieza.volume / 1000.0
    fila = dict(
        grupo=grupo, pieza=nombre, uso=uso, color=color, perfil=perfil, notas=notas,
        mm=[round(v, 1) for v in tam], vol_cm3=round(vol, 2),
        g_macizo=round(vol * PLA_DENS, 1),
        cerrada=bool(malla.is_watertight), una_pieza=len(pieza.solids()) == 1, cabe=all(v <= CAMA for v in tam),
        apoyada=abs(bb.min.Z) < 1e-6,
    )
    REGISTRO.append(fila)
    vista(malla, base + ".png", f"{nombre} {VERSION} · {tam[0]:.1f} × {tam[1]:.1f} × {tam[2]:.1f} mm")
    return fila


def vista(malla, ruta, titulo):
    fig = plt.figure(figsize=(9, 4.2), dpi=110)
    for i, (el, az, t) in enumerate([(25, -60, "isométrica"), (90, -90, "planta (cama)"), (0, -90, "frente")]):
        ax = fig.add_subplot(1, 3, i + 1, projection="3d")
        tri = malla.vertices[malla.faces]
        n = malla.face_normals
        luz = np.clip(n @ np.array([0.3, -0.5, 0.8]) * 0.5 + 0.55, 0.2, 1)
        col = np.stack([0.18 * luz + 0.1, 0.55 * luz + 0.1, 0.35 * luz + 0.1, np.ones_like(luz)], 1)
        ax.add_collection3d(Poly3DCollection(tri, facecolors=col, edgecolor="none"))
        mn, mx = malla.bounds
        c, r = (mn + mx) / 2, (mx - mn).max() / 2
        ax.set_xlim(c[0] - r, c[0] + r); ax.set_ylim(c[1] - r, c[1] + r); ax.set_zlim(c[2] - r, c[2] + r)
        ax.set_box_aspect((1, 1, 1)); ax.view_init(el, az); ax.set_title(t, fontsize=9)
        ax.tick_params(labelsize=6)
    fig.suptitle(titulo, fontsize=10)
    fig.tight_layout()
    fig.savefig(ruta)
    plt.close(fig)


def guardar_registro():
    with open(os.path.join(OUT, f"registro_{VERSION}.json"), "w", encoding="utf-8") as f:
        json.dump(REGISTRO, f, ensure_ascii=False, indent=1)
