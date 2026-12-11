"""Generador de láminas para el xTool S1 40 W: SVG por capas de color y .xcs nativo.

La estructura del .xcs se copia de la plantilla extraída del tutorial oficial del S1
(fabricacion/_referencia/plantilla_xcs_s1.json). Convenciones verificadas en ese archivo
y en la extensión S1 de xTool Studio:
  - Unidades en mm, origen arriba a la izquierda del área de 498 × 319 mm.
  - PATH: posición = offset + dPath × scale; x, y = esquina de la caja; width/height = caja × scale.
  - materialType distinto de "official" → se usan los parámetros de parameter.customize.
  - VECTOR_CUTTING corta primero los contornos interiores (planningMode InsideFirst).
  - Colores de capa: paleta de xTool (#fe0002 rojo, #2366ff azul, #000000 negro, ...).
"""
import copy, json, uuid, base64, subprocess, time
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
from matplotlib.path import Path as MPath
from svgelements import Path as SPath, Matrix

PALETA = {"#fe0002": "{Red}", "#ff7f56": "{Orange}", "#e1c000": "{Yellow}", "#00c715": "{Green}",
          "#00befe": "{Cyan}", "#2366ff": "{Blue}", "#a958ff": "{Purple}", "#000000": "{Black}"}
ROJO, NARANJA, AMARILLO, VERDE, CIAN, AZUL, MORADO, NEGRO = PALETA.keys()

FONT = FontProperties(family="DejaVu Sans", weight="bold")


def f(v):
    return f"{v:.3f}".rstrip("0").rstrip(".")


class Lamina:
    """Elementos en mm. proc: 'corte' | 'marca' | 'grabado'; params: dict(power, speed, repeat)."""

    def __init__(self, nombre, ancho, alto):
        self.nombre, self.W, self.H, self.els = nombre, ancho, alto, []

    def rect(self, x, y, w, h, color, proc, params, etiqueta=""):
        self.els.append(dict(t="RECT", x=x, y=y, w=w, h=h, color=color, proc=proc, params=params, et=etiqueta))

    def linea(self, x1, y1, x2, y2, color, proc, params, etiqueta=""):
        self.els.append(dict(t="PATH", d=f"M{f(x1)} {f(y1)}L{f(x2)} {f(y2)}", cerrado=False, color=color, proc=proc, params=params, et=etiqueta))

    def poligono(self, pts, color, proc, params, etiqueta=""):
        """Contorno cerrado por una lista de puntos (x, y) en mm."""
        d = "M" + "L".join(f"{f(x)} {f(y)}" for x, y in pts) + "Z"
        self.els.append(dict(t="PATH", d=d, cerrado=True, color=color, proc=proc, params=params, et=etiqueta))

    def circulo(self, cx, cy, diam, color, proc, params, etiqueta=""):
        """Círculo como 4 curvas de Bézier cúbicas (error radial < 0,03 %); xTool lee bien M/C/Z."""
        r = diam / 2
        k = 0.5522847498 * r
        d = (f"M{f(cx + r)} {f(cy)}"
             f"C{f(cx + r)} {f(cy + k)} {f(cx + k)} {f(cy + r)} {f(cx)} {f(cy + r)}"
             f"C{f(cx - k)} {f(cy + r)} {f(cx - r)} {f(cy + k)} {f(cx - r)} {f(cy)}"
             f"C{f(cx - r)} {f(cy - k)} {f(cx - k)} {f(cy - r)} {f(cx)} {f(cy - r)}"
             f"C{f(cx + k)} {f(cy - r)} {f(cx + r)} {f(cy - k)} {f(cx + r)} {f(cy)}Z")
        self.els.append(dict(t="PATH", d=d, cerrado=True, color=color, proc=proc, params=params, et=etiqueta))

    def texto(self, s, x, y, alto, color, params, ancla="izq"):
        """Texto en contornos (relleno grabado). (x, y) = esquina superior izquierda (o centro si ancla='centro')."""
        tp = TextPath((0, 0), s, size=1, prop=FONT)
        ext = tp.get_extents()
        k = alto / max(ext.height, 1e-6)
        w = ext.width * k
        x0 = x - w / 2 if ancla == "centro" else x
        ox, oy = x0 - ext.x0 * k, y + ext.y1 * k  # voltear y: la fuente crece hacia arriba
        d, verts, codes = [], tp.vertices, tp.codes
        i = 0
        P = lambda v: f"{f(ox + v[0] * k)} {f(oy - v[1] * k)}"
        while i < len(codes):
            c = codes[i]
            if c == MPath.MOVETO: d.append("M" + P(verts[i])); i += 1
            elif c == MPath.LINETO: d.append("L" + P(verts[i])); i += 1
            elif c == MPath.CURVE3: d.append("Q" + P(verts[i]) + " " + P(verts[i + 1])); i += 2
            elif c == MPath.CURVE4: d.append("C" + P(verts[i]) + " " + P(verts[i + 1]) + " " + P(verts[i + 2])); i += 3
            elif c == MPath.CLOSEPOLY: d.append("Z"); i += 1
            else: i += 1
        self.els.append(dict(t="PATH", d="".join(d), cerrado=True, relleno=True, color=color, proc="grabado", params=params, et=s))

    # ---------- SVG ----------
    def svg(self):
        out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{f(self.W)}mm" height="{f(self.H)}mm" viewBox="0 0 {f(self.W)} {f(self.H)}">',
               f'<title>{self.nombre}</title>']
        for e in self.els:
            if e["t"] == "RECT":
                out.append(f'<rect x="{f(e["x"])}" y="{f(e["y"])}" width="{f(e["w"])}" height="{f(e["h"])}" fill="none" stroke="{e["color"]}" stroke-width="0.1"/>')
            elif e.get("relleno"):
                out.append(f'<path d="{e["d"]}" fill="{e["color"]}" fill-rule="nonzero" stroke="none"/>')
            else:
                out.append(f'<path d="{e["d"]}" fill="none" stroke="{e["color"]}" stroke-width="0.1"/>')
        out.append("</svg>")
        return "\n".join(out)

    # ---------- XCS ----------
    def xcs(self, plantilla, dx=10, dy=10, png_cover=None):
        T = json.load(open(plantilla))
        d = copy.deepcopy(T)
        c = d["canvas"][0]
        tmpl = {x["type"]: x for x in c["displays"]}
        v = d["device"]["data"]["value"][0][1]
        tproc = {p[1]["type"]: p[1] for p in v["displays"]["value"]}
        cid = str(uuid.uuid4())
        d["canvasId"] = cid
        c["id"] = cid
        c["title"] = self.nombre
        c["groupData"] = {}
        d["device"]["data"]["value"][0][0] = cid
        d["device"]["power"] = 40
        usados = []
        disp, procs = [], []
        for z, e in enumerate(self.els, start=1):
            if e["color"] not in usados: usados.append(e["color"])
            eid = str(uuid.uuid4())
            if e["t"] == "RECT":
                o = copy.deepcopy(tmpl["RECT"])
                x, y = e["x"] + dx, e["y"] + dy
                o.update(x=x, y=y, offsetX=x, offsetY=y, width=e["w"], height=e["h"], radius=0, maxRadius=min(e["w"], e["h"]) / 2, isFill=False)
            else:
                o = copy.deepcopy(tmpl["PATH"])
                # dPath en coordenadas absolutas del lienzo, escala 1, sin offset
                p2 = SPath(e["d"]) * Matrix.translate(dx, dy)
                p2.reify()
                dpath = p2.d()
                bb = p2.bbox()
                o.update(x=bb[0], y=bb[1], width=max(bb[2] - bb[0], 0.001), height=max(bb[3] - bb[1], 0.001), offsetX=0, offsetY=0,
                         graphicX=0, graphicY=0, scale={"x": 1, "y": 1}, dPath=dpath, isClosePath=bool(e["cerrado"]),
                         isFill=bool(e.get("relleno")), isCompoundPath=dpath.count("M") > 1, fillRule="nonzero", points=[])
            o.update(id=eid, name=e.get("et") or None, zOrder=z, sourceId=str(uuid.uuid4()), groupTag=str(uuid.uuid4()),
                     layerTag=e["color"], layerColor=e["color"], originColor=e["color"])
            disp.append(o)
            pr = copy.deepcopy(tproc[o["type"]] if o["type"] in tproc else tproc["PATH"])
            tipo = {"corte": "VECTOR_CUTTING", "marca": "VECTOR_ENGRAVING", "grabado": "FILL_VECTOR_ENGRAVING"}[e["proc"]]
            pr["type"], pr["isFill"], pr["processingType"] = o["type"], o["isFill"], tipo
            blk = pr["data"][tipo]
            blk["materialType"] = "customize"
            blk["planType"] = "customize"
            for k in ("customize", "official"):
                if k in blk["parameter"]:
                    blk["parameter"][k].update({kk: vv for kk, vv in e["params"].items()})
                    if "enableKerf" in blk["parameter"][k]: blk["parameter"][k]["enableKerf"] = False
            procs.append([eid, pr])
        c["displays"] = disp
        v["displays"]["value"] = procs
        c["layerData"] = {col: {"name": PALETA[col], "order": i + 1, "visible": True} for i, col in enumerate(usados)}
        ahora = int(time.time() * 1000)
        d["created"] = d["modify"] = ahora
        d["meta"] = []
        if png_cover:
            d["cover"] = "data:image/png;base64," + base64.b64encode(open(png_cover, "rb").read()).decode()
        return json.dumps(d, ensure_ascii=False)


def png(svg_path, png_path, px_por_mm=6):
    subprocess.run(["rsvg-convert", "-z", str(px_por_mm / 3.7795), "-b", "white", "-o", png_path, svg_path], check=True)
