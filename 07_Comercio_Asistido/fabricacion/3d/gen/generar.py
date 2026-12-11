"""Genera todas las piezas, los plates de Bambu Studio (un color por plate: con AMS, mezclar colores purga en cada capa)
y la hoja de revisión. Uso: python generar.py  →  ../out/"""
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.image as mpimg
import matplotlib.pyplot as plt
from build123d import Mesher, Pos

import comun
import funcionales
import props
from params import CAMA, VERSION

SEP = 6.0  # mm entre piezas en el plate


def acomodar(piezas):
    """Empaque por filas simple dentro de la cama (256 × 256), con 10 mm de margen."""
    x = y = 10.0
    fila = 0.0
    out = []
    for nombre, p in piezas:
        bb = p.bounding_box()
        w, d = bb.size.X, bb.size.Y
        if x + w > CAMA - 10:
            x, y, fila = 10.0, y + fila + SEP, 0.0
        if y + d > CAMA - 10:
            raise RuntimeError(f"no cabe en el plate: {nombre}")
        out.append((nombre, Pos(x - bb.min.X, y - bb.min.Y, -bb.min.Z) * p))
        x += w + SEP
        fila = max(fila, d)
    return out


def plate(nombre, piezas):
    m = Mesher()
    for n, p in acomodar(piezas):
        m.add_shape(p, part_number=n)
    ruta = os.path.join(comun.OUT, f"{nombre}_{VERSION}.3mf")
    m.write(ruta)
    return ruta


def hoja(rutas, salida, titulo):
    n = len(rutas)
    cols = 2
    filas = (n + cols - 1) // cols
    fig = plt.figure(figsize=(18, 4.2 * filas), dpi=80)
    for i, r in enumerate(rutas):
        ax = fig.add_subplot(filas, cols, i + 1)
        ax.imshow(mpimg.imread(r)); ax.axis("off")
    fig.suptitle(titulo, fontsize=16)
    fig.tight_layout()
    fig.savefig(salida)
    plt.close(fig)


if __name__ == "__main__":
    tabla_props = props.generar()
    funcionales.generar()

    f = funcionales
    plate("PLATE_N_negro_funcionales", [
        ("F1_soporte_celda", f.f1_soporte_celda()), ("F2_separador_bandeja", f.f2_separador()),
        ("F3_cuna_rc522", f.f3_cuna_rc522()), ("F5_atril_snzb01p", f.f5_atril_snzb()),
        ("F4_puente_esp32_a", f.f4_puente_esp32()), ("F4_puente_esp32_b", f.f4_puente_esp32()),
        ("F4_puente_esp32_c", f.f4_puente_esp32()),
    ])
    pz = []
    for nombre, forma, (L, A, H), _, _ in props.PROPS:
        pz += [(nombre + "_cuerpo", props.cuerpo(forma, L, A, H)), (nombre + "_tapa", props.tapa(forma, L, A))]
    plate("PLATE_B_blanco_props", pz)

    comun.guardar_registro()
    for g in ("props", "funcionales"):
        d = os.path.join(comun.OUT, g)
        hoja(sorted(os.path.join(d, x) for x in os.listdir(d) if x.endswith(".png")),
             os.path.join(comun.OUT, f"REVISION_{g}_{VERSION}.png"), f"Revisión {g} {VERSION}")

    print("PROPS")
    for t in tabla_props:
        print(t)
    print("REGISTRO")
    for r in comun.REGISTRO:
        print(r["pieza"], r["mm"], r["g_macizo"], r["cerrada"], r["una_pieza"], r["cabe"], r["apoyada"])
