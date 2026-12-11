"""Kit de calibración del miércoles: CAL-0 (velocidad de corte y marcado), CAL-1 (kerf, escala,
ranuras, marcado de baldosas y grabado de códigos) en SVG y .xcs.

Parámetros de partida del xTool S1 40 W: los oficiales para contrachapado de tilo de 3 mm que trae
el tutorial del S1 (corte 100 % · 15 mm/s; marcado 50 % · 100 mm/s; grabado de relleno 20 % · 250 mm/s).
El MDF es más denso, por eso CAL-0 prueba de 6 a 15 mm/s.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from laser import Lamina, png, ROJO, NARANJA, AMARILLO, VERDE, CIAN, AZUL, MORADO, NEGRO

# Rutas relativas a esta carpeta: funcionan igual en el PC (fabricacion\\generadores) y en el espacio de Claude.
AQUI = os.path.dirname(os.path.abspath(__file__))
PLANT = os.path.join(AQUI, "..", "_referencia", "plantilla_xcs_s1.json")
OUT = os.path.join(AQUI, "..", "calibracion")

SEGURO = dict(power=100, speed=6, repeat=2)          # contorno exterior de CAL-0: siempre debe caer
CORTE = dict(power=100, speed=9, repeat=1)           # provisional: se cambia por el resultado de CAL-0
MARCA = dict(power=50, speed=100, repeat=1)          # oficial S1 40 W (tilo 3 mm)
MARCA30 = dict(power=30, speed=100, repeat=1)
GRABA = dict(power=20, speed=250, repeat=1, density=100)  # oficial S1 40 W (tilo 3 mm)


def cal0():
    L = Lamina("CAL-0 velocidad", 100, 46)
    L.rect(0, 0, 100, 46, ROJO, "corte", SEGURO, "contorno seguro")
    for i, (v, col) in enumerate([(6, NARANJA), (9, AMARILLO), (12, VERDE), (15, CIAN)]):
        x = 8 + i * 22
        L.rect(x, 13, 10, 10, col, "corte", dict(power=100, speed=v, repeat=1), f"{v} mm/s")
        L.texto(str(v), x + 5, 4, 5, NEGRO, GRABA, ancla="centro")
    L.linea(8, 31, 38, 31, AZUL, "marca", MARCA, "marca 50 %")
    L.texto("50", 23, 34.5, 4, NEGRO, GRABA, ancla="centro")
    L.linea(52, 31, 82, 31, MORADO, "marca", MARCA30, "marca 30 %")
    L.texto("30", 67, 34.5, 4, NEGRO, GRABA, ancla="centro")
    L.texto("CAL-0", 86, 40, 3, NEGRO, GRABA)
    return L


def cal1(version):
    L = Lamina(f"CAL-1 {version}", 132, 134)
    # 1) Placa de ranuras: 8 mortajas de 15 mm, ancho dibujado 2,5 … 3,2 mm
    L.rect(0, 0, 132, 34, ROJO, "corte", CORTE, "placa de ranuras")
    for i in range(8):
        w = 2.5 + 0.1 * i
        cx = 10 + i * 16
        L.rect(cx - w / 2, 14, w, 15, ROJO, "corte", CORTE, f"ranura {w:.1f}")
        L.texto(f"{w:.1f}".replace(".", ","), cx, 4, 4, NEGRO, GRABA, ancla="centro")
    # 2) Cuadro de referencia: hueco de 40 × 40 en un marco de 56 × 56
    L.rect(0, 40, 56, 56, ROJO, "corte", CORTE, "marco")
    L.rect(8, 48, 40, 40, ROJO, "corte", CORTE, "cuadro 40 mm")
    L.texto("40,00 mm", 28, 42, 3.5, NEGRO, GRABA, ancla="centro")
    L.texto(f"CAL-1 {version}", 28, 90, 3.5, NEGRO, GRABA, ancla="centro")
    # 3) Baldosas: rejilla marcada de 5 mm en 32 × 32 y código de pieza grabado
    L.rect(62, 40, 40, 46, ROJO, "corte", CORTE, "placa de baldosas")
    for k in range(7):
        a = 66 + k * 5.333
        L.linea(a, 44, a, 76, AZUL, "marca", MARCA)
        b = 44 + k * 5.333
        L.linea(66, b, 98, b, AZUL, "marca", MARCA)
    L.texto("T-03", 82, 79, 4.5, NEGRO, GRABA, ancla="centro")
    # 4) Lengüeta para probar las ranuras: entra DE CANTO por su lado de 12 mm (las ranuras miden 15 de largo).
    #    Corregido el 10 dic: medía 20 × 40 y no cabía en ninguna ranura.
    L.rect(114, 42, 12, 40, ROJO, "corte", CORTE, "lengüeta")
    L.texto("L", 120, 58, 6, NEGRO, GRABA, ancla="centro")
    # 5) Peine de kerf: 10 barras de 10 × 30 mm separadas 3 mm
    for i in range(10):
        L.rect(i * 13, 102, 10, 30, ROJO, "corte", CORTE, f"barra {i + 1}")
    return L


def generar(cuales=("CAL-0_velocidad", "CAL-1_SVG", "CAL-1_XCS")):
    """La versión SVG de CAL-1 no lleva .xcs (es la vía A); CAL-0 va en ambos formatos."""
    os.makedirs(OUT, exist_ok=True)
    todas = {"CAL-0_velocidad": cal0, "CAL-1_SVG": lambda: cal1("SVG"), "CAL-1_XCS": lambda: cal1("XCS")}
    for base in cuales:
        L = todas[base]()
        svgp = os.path.join(OUT, f"{base}.svg")
        open(svgp, "w", encoding="utf-8").write(L.svg())
        png(svgp, os.path.join(OUT, f"{base}.png"), px_por_mm=6)
        if base != "CAL-1_SVG":
            open(os.path.join(OUT, f"{base}.xcs"), "w", encoding="utf-8").write(
                L.xcs(PLANT, dx=20, dy=20, png_cover=os.path.join(OUT, f"{base}.png")))


if __name__ == "__main__":
    # Importar este módulo (por ejemplo desde cal2_uniones.py) ya no regenera nada.
    generar(sys.argv[1:] or ("CAL-0_velocidad", "CAL-1_SVG", "CAL-1_XCS"))
    print(sorted(os.listdir(OUT)))
