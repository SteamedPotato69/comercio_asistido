"""Piezas de MDF de la v0 del láser, con las uniones de comercio-06 (sashimono adaptado a lámina).

Cada pieza se construye en su propio sistema y se entrega en coordenadas de dibujo (mm, y hacia abajo,
origen en la esquina superior izquierda de su caja). Uniones:
  U1 tōshi hozo  lengüeta pasante + mortaja deslizante (las tapas se levantan para abrir el doble fondo)
  U2 kusabi      espiga con agujero + cuña de MDF (tarima desmontable)
  U3 ai-gaki     cruce a media madera con boca en V
Alzados (costillas, tarima): u a lo largo, v hacia arriba (v = 0 es el canto que apoya en la mesa).
Plantas (tapas): x de izquierda a derecha mirando desde el público, y de atrás hacia adelante.
"""
from dataclasses import dataclass, field

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from params_laser import *

E = 0.01  # solape mínimo para que las uniones booleanas no dejen astillas


@dataclass
class Pieza:
    codigo: str
    desc: str
    destino: str
    poly: Polygon
    textos: list = field(default_factory=list)   # dict(s, x, y, alto, ang)
    grupo: str = ""
    pequena: bool = False
    union: str = ""

    @property
    def w(self):
        b = self.poly.bounds
        return b[2] - b[0]

    @property
    def h(self):
        b = self.poly.bounds
        return b[3] - b[1]


# ---------------- primitivas de unión ----------------
def lengueta(u, v_canto, ancho=LENGUETA, alto=T):
    """U1: lengüeta sobre el canto de arriba (sobresale `alto`, al ras de la tapa)."""
    return box(u - ancho / 2, v_canto - E, u + ancho / 2, v_canto + alto)


def mortaja(cx, cy, a_lo_ancho_x, a_lo_ancho_y):
    return box(cx - a_lo_ancho_x / 2, cy - a_lo_ancho_y / 2, cx + a_lo_ancho_x / 2, cy + a_lo_ancho_y / 2)


def cruce(u, canto, prof, alto_pieza, ancho=UNION_CRUCE):
    """U3: ranura abierta hasta `prof` desde el canto ('abajo' v = 0, 'arriba' v = alto) con boca en V."""
    e, p = BOCA_V
    w = ancho / 2
    pts = [(u - w - e - 1, -1), (u - w - e, 0), (u - w, p), (u - w, prof), (u + w, prof), (u + w, p), (u + w + e, 0), (u + w + e + 1, -1)]
    g = Polygon(pts)
    if canto == "arriba":
        g = affinity.scale(g, 1, -1, origin=(0, 0))
        g = affinity.translate(g, 0, alto_pieza)
    return g


def espiga_cuna(u_hombro, v_c, sentido):
    """U2: espiga de ESPIGA × LARGO_ESPIGA desde el hombro hacia `sentido` (±1) y su agujero de cuña.
    Devuelve (espiga para unir, agujero para restar). Igual que barra_espiga() de cal2_uniones.py."""
    s, L, c, a = sentido, LARGO_ESPIGA, CHAFLAN, ESPIGA / 2
    h = u_hombro - s * 0.5  # se mete 0,5 mm en el cuerpo para unir limpio
    pts = [(h, v_c - a), (u_hombro + s * (L - c), v_c - a), (u_hombro + s * L, v_c - a + c),
           (u_hombro + s * L, v_c + a - c), (u_hombro + s * (L - c), v_c + a), (h, v_c + a)]
    esp = Polygon(pts)
    u0 = u_hombro + s * (T - UNION_METIDA)
    u1 = u0 + s * H_ALTO
    agujero = box(min(u0, u1), v_c - UNION_AGUJERO_CUNA / 2, max(u0, u1), v_c + UNION_AGUJERO_CUNA / 2)
    return esp, agujero


def muesca_abajo(u, ancho=MUESCA[0], alto=MUESCA[1]):
    return box(u - ancho / 2, -1, u + ancho / 2, alto)


def mortaja_lengueta_en_tapa(cx, cy, pieza_corre_en):
    """Mortaja U1 en una tapa para la lengüeta de una pieza vertical.
    pieza_corre_en = 'y' (costilla, corre de atrás hacia adelante) o 'x' (travesaño, corre a lo ancho)."""
    largo = LENGUETA + HOLGURA_LARGO
    if pieza_corre_en == "y":
        return mortaja(cx, cy, UNION_MORTAJA, largo)
    return mortaja(cx, cy, largo, UNION_MORTAJA)


# ---------------- normalización ----------------
def _texto(s, u, v, alto, ang=0):
    return dict(s=s, x=u, y=v, alto=alto, ang=ang)


def de_alzado(codigo, desc, destino, poly, textos, **kw):
    """Alzado (v hacia arriba) → dibujo (y hacia abajo) con origen en la esquina de la caja."""
    minx, miny, maxx, maxy = poly.bounds
    p = affinity.scale(poly, 1, -1, origin=(0, 0))
    p = affinity.translate(p, -minx, maxy)
    tx = [dict(t, x=t["x"] - minx, y=maxy - t["y"]) for t in textos]
    return Pieza(codigo, desc, destino, p, tx, **kw)


def de_planta(codigo, desc, destino, poly, textos, **kw):
    minx, miny, _, _ = poly.bounds
    p = affinity.translate(poly, -minx, -miny)
    tx = [dict(t, x=t["x"] - minx, y=t["y"] - miny) for t in textos]
    return Pieza(codigo, desc, destino, p, tx, **kw)


# ---------------- doble fondo de cada base (●-L01 a L07) ----------------
Y0 = (BASE[1] - 394.0) / 2      # 3 mm: las costillas van de y = 3 a y = 397
X0 = (BASE[0] - 474.0) / 2      # 3 mm: los travesaños van de x = 3 a x = 477


def costilla(z, i):
    """●-L01 a L04: costilla de atrás hacia adelante, 394 × 30, cruzada por L05/L06 (U3, ranura desde abajo)."""
    largo = BASE[1] - 2 * Y0
    p = box(0, 0, largo, ALTO_DF)
    p = unary_union([p] + [lengueta(y - Y0, ALTO_DF) for y in Y_LENGUETAS_COSTILLA])
    for y in Y_TRAVESANOS:
        p = p.difference(cruce(y - Y0, "abajo", ALTO_DF / 2, ALTO_DF))
    for y in (170.0, 310.0):
        p = p.difference(muesca_abajo(y - Y0))
    cod = f"{z}-L0{i + 1}"
    tx = [_texto(cod, 205, 19, ALTO_CODIGO), _texto("ATRÁS", 42, 19, ALTO_ETIQUETA)]
    return de_alzado(cod, f"Costilla {i + 1} del doble fondo (de izquierda a derecha)",
                     f"De pie sobre {z}-B01, a x = {X_COSTILLAS[i]:g} mm; «ATRÁS» hacia la franja técnica", p, tx,
                     grupo=z, union="U1 → L07/L08/L09 · U3 × L05/L06")


def travesano(z, j):
    """●-L05 (atrás) y ●-L06 (adelante): 474 × 30, ranuras desde arriba para las costillas (U3)."""
    largo = BASE[0] - 2 * X0
    p = box(0, 0, largo, ALTO_DF)
    p = unary_union([p] + [lengueta(x - X0, ALTO_DF) for x in X_LENGUETAS_TRAVESANO])
    for x in X_COSTILLAS:
        p = p.difference(cruce(x - X0, "arriba", ALTO_DF / 2, ALTO_DF))
    for x in X_LENGUETAS_TRAVESANO:
        p = p.difference(muesca_abajo(x - X0))
    cod = f"{z}-L0{5 + j}"
    tx = [_texto(cod, 120, 21, ALTO_CODIGO)]
    for k, x in enumerate(X_COSTILLAS):
        du = 13 if k < 3 else -13
        tx.append(_texto(f"L0{k + 1}", x - X0 + du, 22, ALTO_ETIQUETA))
    donde = "atrás" if j == 0 else "adelante"
    return de_alzado(cod, f"Travesaño de {donde} del doble fondo", f"De pie a lo ancho, a y = {Y_TRAVESANOS[j]:g} mm; muescas abajo",
                     p, tx, grupo=z, union=f"U1 → {'L07' if j == 0 else 'L09'} · U3 × L01–L04")


def tapa_tecnica(z):
    """●-L07: tapa de la franja técnica, 480 × 60, con mortajas U1 para las lengüetas y pasacables."""
    y1 = ZONAS_Y[0]
    p = box(0, 0, BASE[0], y1)
    huecos = []
    for x in X_COSTILLAS:
        huecos.append(mortaja_lengueta_en_tapa(x, Y_LENGUETAS_COSTILLA[0], "y"))
    for x in X_LENGUETAS_TRAVESANO:
        huecos.append(mortaja_lengueta_en_tapa(x, Y_TRAVESANOS[0], "x"))
        huecos.append(LineString([(x - (PASACABLES[0] - PASACABLES[1]) / 2, 42), (x + (PASACABLES[0] - PASACABLES[1]) / 2, 42)]).buffer(PASACABLES[1] / 2, quad_segs=8))
    p = p.difference(unary_union(huecos))
    cod = f"{z}-L07"
    tx = [_texto(cod, 165, 54, ALTO_ETIQUETA)]
    for k, x in enumerate(X_COSTILLAS):
        tx.append(_texto(f"L0{k + 1}", x + (11 if k < 3 else -11), Y_LENGUETAS_COSTILLA[0], ALTO_ETIQUETA))
    for x in X_LENGUETAS_TRAVESANO:
        tx.append(_texto("L05", x, 24, ALTO_ETIQUETA))
    return de_planta(cod, "Tapa de la franja técnica (se levanta)", f"Encima de las costillas, atrás (y 0–{y1:g}); el código va arriba", p, tx,
                     grupo=z, union="recibe U1 de L01–L05")


# ---------------- tarima de la plaza (G-L01 a G-L06) ----------------
def tarima_largo(j):
    """G-L01 (atrás) y G-L02 (adelante): 480 × 150 con mortajas para G-L03, G-L04 y G-L05."""
    p = box(0, 0, BASE[0], TARIMA_ALTO)
    huecos = []
    for x in TARIMA_X_COSTADOS + (BASE[0] / 2,):
        for zc in TARIMA_Z_ESPIGAS:
            huecos.append(mortaja(x, zc, UNION_MORTAJA, ESPIGA + HOLGURA_LARGO))
    p = p.difference(unary_union(huecos))
    cod = f"G-L0{1 + j}"
    tx = [_texto(cod, 120, 75, 6), _texto("G-L03", 36, 75, ALTO_ETIQUETA), _texto("G-L04", BASE[0] - 36, 75, ALTO_ETIQUETA),
          _texto("G-L05", BASE[0] / 2, 75, ALTO_ETIQUETA), _texto("PLAZA DE MERCADO · tarima", 360, 135, 4)]
    donde = "atrás" if j == 0 else "adelante"
    return de_alzado(cod, f"Tarima: costado largo de {donde}", "De pie a lo ancho; las cuñas quedan por fuera", p, tx,
                     grupo="G", union="recibe U2 de G-L03, G-L04, G-L05")


def _con_espigas(p, u_a, u_b):
    """Agrega espigas con cuña en los dos extremos (hombros en u_a y u_b)."""
    piezas, huecos = [p], []
    for zc in TARIMA_Z_ESPIGAS:
        for u, s in ((u_a, -1), (u_b, 1)):
            esp, ag = espiga_cuna(u, zc, s)
            piezas.append(esp)
            huecos.append(ag)
    return unary_union(piezas).difference(unary_union(huecos))


def tarima_corto(j):
    """G-L03 (izquierda) y G-L04 (derecha): cuerpo de 393,9 × 150 entre los largos, con 2 espigas U2 por punta."""
    u_a, u_b = T, BASE[1] - T
    p = _con_espigas(box(u_a, 0, u_b, TARIMA_ALTO), u_a, u_b)
    cod = f"G-L0{3 + j}"
    tx = [_texto(cod, 200, 75, 6), _texto("ATRÁS", 40, 75, ALTO_ETIQUETA)]
    lado = "izquierdo" if j == 0 else "derecho"
    return de_alzado(cod, f"Tarima: costado corto {lado}", f"A x = {TARIMA_X_COSTADOS[j]:g} mm, entre G-L01 y G-L02; 2 cuñas por punta", p, tx,
                     grupo="G", union="U2 a G-L01/G-L02")


def tarima_travesano_5():
    """G-L05: de atrás hacia adelante por el centro, 144 de alto (6 mm sobre el piso), cruce U3 desde arriba."""
    u_a, u_b = T, BASE[1] - T
    v0 = TARIMA_ALTO - TRAVESANO_ALTO
    p = _con_espigas(box(u_a, v0, u_b, TARIMA_ALTO), u_a, u_b)
    p = p.difference(cruce(BASE[1] / 2, "arriba", TRAVESANO_ALTO / 2, TARIMA_ALTO))
    tx = [_texto("G-L05", 110, 75, 6), _texto("ARRIBA", 300, 135, ALTO_ETIQUETA), _texto("G-L06", BASE[1] / 2 + 16, 120, ALTO_ETIQUETA)]
    return de_alzado("G-L05", "Tarima: travesaño de atrás hacia adelante", "Centro (x = 240), entre G-L01 y G-L02; 2 cuñas por punta", p, tx,
                     grupo="G", union="U2 a G-L01/G-L02 · U3 × G-L06")


def tarima_travesano_6():
    """G-L06: a lo ancho por el centro, 394 × 144, puntas libres; cruce U3 desde abajo con G-L05."""
    largo = 394.0
    v0 = TARIMA_ALTO - TRAVESANO_ALTO
    p = box(0, v0, largo, TARIMA_ALTO)
    p = p.difference(affinity.translate(cruce(largo / 2, "abajo", TRAVESANO_ALTO / 2, TARIMA_ALTO), 0, v0))  # boca en V en el canto real
    tx = [_texto("G-L06", 100, 75, 6), _texto("ARRIBA", 300, 135, ALTO_ETIQUETA), _texto("G-L05", largo / 2 + 16, 30, ALTO_ETIQUETA)]
    return de_alzado("G-L06", "Tarima: travesaño a lo ancho", "Centro (y = 200), colgado del cruce con G-L05", p, tx,
                     grupo="G", union="U3 × G-L05")


def cuna(n):
    c = CUNA
    m = c["ancha"] / 2
    p = Polygon([(0, m - c["angosta"] / 2), (c["largo"], 0), (c["largo"], c["ancha"]), (0, m + c["angosta"] / 2)])
    return de_planta(f"G-CU{n:02d}", "Cuña de MDF (U2)", "Por el agujero de cada espiga de la tarima, punta angosta primero", p, [],
                     grupo="G", pequena=True, union="U2")


def separador(n, grupo):
    r = SEPARADOR_D / 2
    p = Point(r, r).buffer(r, quad_segs=16).difference(Point(r, r).buffer(TORNILLO_LIBRE / 2, quad_segs=8))
    return de_planta(f"G-L07-{n:02d}", "Separador para tornillo (arandela de MDF)", "Dos por tornillo, entre la placa y el MDF", p, [],
                     grupo=grupo, pequena=True, union="—")


def catalogo_v0():
    """Todas las piezas de la v0, agrupadas por lámina lógica (T, A, M y G)."""
    piezas = []
    for z in "TAM":
        piezas += [costilla(z, i) for i in range(4)]
        piezas += [travesano(z, j) for j in range(2)]
        piezas.append(tapa_tecnica(z))
    piezas += [tarima_largo(0), tarima_largo(1), tarima_corto(0), tarima_corto(1), tarima_travesano_5(), tarima_travesano_6()]
    n_cunas = 2 * 2 * len(TARIMA_Z_ESPIGAS) + 2 * len(TARIMA_Z_ESPIGAS) + CUNAS_EXTRA   # 8 en esquinas + 4 en G-L05 + repuestos
    piezas += [cuna(i + 1) for i in range(n_cunas)]
    reparto = ["T"] * 14 + ["A"] * 13 + ["M"] * 13
    piezas += [separador(i + 1, g) for i, g in enumerate(reparto[:SEPARADORES])]
    return piezas
