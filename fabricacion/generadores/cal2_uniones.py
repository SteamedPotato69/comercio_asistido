"""CAL-2 · Uniones sin pegante (sashimono adaptado a lámina) en MDF de 3,06 mm, para el xTool S1 40 W.

Decide los números de las uniones de las láminas v1 (ver claude/comercio-06-uniones-sashimono.md):
  M  mortaja (tōshi hozo, espiga pasante) .... ancho de la ranura de las uniones con cuña
  H  agujero de la cuña (kusabi) ............. ancho del agujero por donde pasa la cuña
  C  cruce a media madera (ai-gaki) .......... ancho de las ranuras de los cruces
  K  esquina de dedos (kumi-te) .............. compensación de kerf de los dedos
  P  pasador (komisen) con palito de pincho .. diámetro del agujero

Todo en mm. Las medidas dibujadas van sobre la línea central del corte: el láser quita medio kerf a
cada lado. Por eso se prueban varias medidas: la calibración dice cuál queda bien con TU láser y TU MDF.
Origen de cada regla: [Claude] decisión de diseño; [industria] práctica de corte láser, no del curso.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from laser import Lamina, png, ROJO, NEGRO
from calibracion import CORTE, GRABA, PLANT, OUT

T = 3.06            # [usuario, calibrador, 9 dic] espesor real del MDF
ESPIGA = 13.0       # [Claude] ancho de la espiga: deja ≥ 4,5 mm (≈ 1,5 T) a cada lado del agujero de la cuña
CUERPO = 18.0       # alto del cuerpo de la barra de prueba
METIDA = 0.5        # [Claude] el agujero empieza 0,5 mm DENTRO del espesor de la placa: la cuña aprieta contra su cara
H_ALTO = 5.0        # alto del agujero de la cuña (en la dirección de la espiga)
PUNTA = 4.04        # [Claude] material entre el agujero y la punta: ≥ 4 mm, si no el MDF revienta
CHAFLAN = 0.6       # entrada achaflanada en la punta de la espiga
LARGO_ESPIGA = (T - METIDA) + H_ALTO + PUNTA          # 11,6 mm
CUNA = dict(largo=30.0, angosta=3.5, ancha=7.0)       # [Claude] pendiente ≈ 1:8,6: empujar 8,6 mm cierra 1 mm

M_ANCHOS = [3.0, 3.1, 3.2]          # mortajas (ranura de espiga con cuña: ajuste deslizante)
H_ANCHOS = [3.0, 3.1, 3.2]          # agujeros de cuña (la cuña pasa con su espesor real, 3,06)
C_ANCHOS = [2.8, 2.9, 3.0, 3.1]     # cruces a media madera (ajuste firme)
K_KERF = [0.10, 0.15, 0.20]         # kerf supuesto para los dedos (CAL-1 lo mide con el peine)
P_DIAM = [2.4, 2.6, 2.8, 3.0, 3.2]  # pasadores para palito de pincho (≈ Ø 3 [industria]; medirlo)
DEDO = 6.0                          # [Claude] ancho de dedo ≥ 2 T
ENTRADA = (0.4, 0.8)                # boca en V de los cruces: 0,4 por lado en los primeros 0,8 mm


def coma(v, n=1):
    return f"{v:.{n}f}".replace(".", ",")


def placa_mp(L, x0, y0, version):
    """Placa con las 3 mortajas M y los 5 pasadores P."""
    L.rect(x0, y0, 76, 46, ROJO, "corte", CORTE, "placa de mortajas y pasadores")
    for i, w in enumerate(M_ANCHOS):
        cx = x0 + 14 + 24 * i
        L.rect(cx - ESPIGA / 2, y0 + 6, ESPIGA, w, ROJO, "corte", CORTE, f"mortaja {coma(w)}")
        L.texto("M" + coma(w), cx, y0 + 12, 3.5, NEGRO, GRABA, ancla="centro")
    for i, d in enumerate(P_DIAM):
        cx = x0 + 10 + 14 * i
        L.circulo(cx, y0 + 24, d, ROJO, "corte", CORTE, f"pasador {coma(d)}")
        L.texto(coma(d), cx, y0 + 28.5, 3, NEGRO, GRABA, ancla="centro")
    L.texto(f"CAL-2 {version}", x0 + 38, y0 + 37, 4, NEGRO, GRABA, ancla="centro")


def barra_espiga(L, x0, y0, wh):
    """Barra de 25 mm con espiga de 13 × 11,6 arriba y el agujero de la cuña de ancho wh."""
    a = (25 - ESPIGA) / 2
    hom = y0 + LARGO_ESPIGA              # hombro de la espiga
    c = CHAFLAN
    pts = [(x0, y0 + LARGO_ESPIGA + CUERPO), (x0, hom), (x0 + a, hom), (x0 + a, y0 + c), (x0 + a + c, y0),
           (x0 + a + ESPIGA - c, y0), (x0 + a + ESPIGA, y0 + c), (x0 + a + ESPIGA, hom), (x0 + 25, hom),
           (x0 + 25, y0 + LARGO_ESPIGA + CUERPO)]
    L.poligono(pts, ROJO, "corte", CORTE, f"espiga H{coma(wh)}")
    cerca = hom - (T - METIDA)
    L.rect(x0 + 12.5 - wh / 2, cerca - H_ALTO, wh, H_ALTO, ROJO, "corte", CORTE, f"agujero cuña {coma(wh)}")
    L.texto("H" + coma(wh), x0 + 12.5, hom + 6, 4, NEGRO, GRABA, ancla="centro")


def cuna(L, x0, y0):
    c = CUNA
    m = c["ancha"] / 2
    pts = [(x0, y0 + m - c["angosta"] / 2), (x0 + c["largo"], y0), (x0 + c["largo"], y0 + c["ancha"]),
           (x0, y0 + m + c["angosta"] / 2)]
    L.poligono(pts, ROJO, "corte", CORTE, "cuña")


def peine(L, x0, y0, letra):
    """Tira de 84 × 20 con 4 ranuras abiertas hasta la mitad (10 mm), con boca en V."""
    e, p = ENTRADA
    pts = [(x0, y0 + 20), (x0, y0)]
    for i, w in enumerate(C_ANCHOS):
        cx = x0 + 12 + 20 * i
        pts += [(cx - w / 2 - e, y0), (cx - w / 2, y0 + p), (cx - w / 2, y0 + 10), (cx + w / 2, y0 + 10),
                (cx + w / 2, y0 + p), (cx + w / 2 + e, y0)]
        L.texto(coma(w), cx, y0 + 13, 4, NEGRO, GRABA, ancla="centro")
    pts += [(x0 + 84, y0), (x0 + 84, y0 + 20)]
    L.poligono(pts, ROJO, "corte", CORTE, f"peine {letra}")
    L.texto(letra, x0 + 3.2, y0 + 13, 4, NEGRO, GRABA, ancla="centro")


def dedos(L, x0, y0, k, lado):
    """Pieza de 30 × 24 con dedos de 6 mm y profundidad T en el borde de arriba.
    lado 'a': dedos en los tramos 0, 2, 4; lado 'b': en 1 y 3. Cada dedo crece e por lado."""
    e = k / 2 + 0.0125          # interferencia real ≈ 4e − 2k = 0,05 mm (ajuste a presión suave) [Claude]
    yb = y0 + T                 # fondo de los dedos
    tramos = [0, 6, 12, 18, 24, 30]
    salientes = [0, 2, 4] if lado == "a" else [1, 3]
    pts = [(x0, y0 + 24)]
    for s in range(5):
        xa, xb = tramos[s], tramos[s + 1]
        if s in salientes:
            xa2 = xa if s == 0 else xa - e
            xb2 = xb if s == 4 else xb + e
            pts += [(x0 + xa2, yb), (x0 + xa2, y0), (x0 + xb2, y0), (x0 + xb2, yb)]
        else:
            xa2 = xa if s == 0 else xa + e
            xb2 = xb if s == 4 else xb - e
            pts += [(x0 + xa2, yb), (x0 + xb2, yb)]
    pts += [(x0 + 30, y0 + 24)]
    # quitar puntos repetidos consecutivos
    limpio = [pts[0]]
    for q in pts[1:]:
        if abs(q[0] - limpio[-1][0]) > 1e-9 or abs(q[1] - limpio[-1][1]) > 1e-9:
            limpio.append(q)
    L.poligono(limpio, ROJO, "corte", CORTE, f"dedos k{coma(k, 2)} {lado}")
    L.texto(f"k{coma(k, 2)} {lado}", x0 + 15, y0 + 12, 3.5, NEGRO, GRABA, ancla="centro")


def cal2(version):
    L = Lamina(f"CAL-2 uniones {version}", 200, 104)
    placa_mp(L, 0, 0, version)
    for i, wh in enumerate(H_ANCHOS):
        barra_espiga(L, 82 + 29 * i, 0, wh)
    for i in range(4):
        cuna(L, 82 + 34 * (i % 2), 34 + 9 * (i // 2))
    peine(L, 0, 54, "A")
    peine(L, 90, 54, "B")
    for i, k in enumerate(K_KERF):
        dedos(L, 68 * i, 80, k, "a")
        dedos(L, 68 * i + 34, 80, k, "b")
    return L


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for version in ("SVG", "XCS"):
        L = cal2(version)
        base = f"CAL-2_uniones_{version}"
        svgp = os.path.join(OUT, f"{base}.svg")
        open(svgp, "w", encoding="utf-8").write(L.svg())
        png(svgp, os.path.join(OUT, f"{base}.png"), px_por_mm=6)
        if version == "XCS":
            open(os.path.join(OUT, f"{base}.xcs"), "w", encoding="utf-8").write(
                L.xcs(PLANT, dx=20, dy=20, png_cover=os.path.join(OUT, f"{base}.png")))
    print("largo de la espiga", round(LARGO_ESPIGA, 2), "· pendiente de la cuña 1:", round(CUNA["largo"] / (CUNA["ancha"] - CUNA["angosta"]), 1))
    print(sorted(x for x in os.listdir(OUT) if x.startswith("CAL-2")))
