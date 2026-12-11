"""CAL-3D: cupón de holgura para la Bambu Lab X1E (cama de 256 mm).
Fila A: agujeros para un pin de Ø 6,00 con holguras diametrales 0,10 … 0,40 mm.
Fila B: ranuras para MDF de 2,9 … 3,4 mm de ancho (el MDF real se mide en la mañana).
Fila C: agujeros M3 de 2,6 … 3,5 mm (rosca en plástico contra paso libre).
Números en bajorrelieve: centésimas (A) o mm (B, C).
Reglas: pared mínima 1,2 mm entre agujeros, cara plana abajo, sin voladizos."""
import os
from build123d import *

OUT = "/home/claude/fab/out/calibracion"
os.makedirs(OUT, exist_ok=True)
L, A, E = 96.0, 44.0, 4.0
PIN = 6.0
HOLG = [0.10, 0.15, 0.20, 0.25, 0.30, 0.40]
RAN = [2.9, 3.0, 3.1, 3.2, 3.3, 3.4]
M3 = [2.6, 2.8, 3.0, 3.3, 3.5]
PROF = 0.6
BASE = (Align.CENTER, Align.CENTER, Align.MIN)


def lab(txt, x, y, size):
    return Pos(x, y, E - PROF) * extrude(Text(txt, font_size=size, font_style=FontStyle.BOLD), amount=PROF + 0.01)


placa = Box(L, A, E, align=(Align.MIN, Align.MIN, Align.MIN))
paso = (L - 12) / (len(HOLG) - 1)
for i, c in enumerate(HOLG):
    x = 6 + i * paso
    placa -= Pos(x, 33, 0) * Cylinder((PIN + c) / 2, E, align=BASE)
    placa -= lab(f"{round(c * 100):02d}", x, 40.2, 3.2)
for i, w in enumerate(RAN):
    x = 6 + i * paso
    placa -= Pos(x, 19.5, 0) * Box(w, 9, E, align=BASE)
    placa -= lab(f"{w:.1f}".replace(".", ","), x, 26.6, 2.6)
paso3 = (L - 30) / (len(M3) - 1)
for i, d in enumerate(M3):
    x = 15 + i * paso3
    placa -= Pos(x, 7, 0) * Cylinder(d / 2, E, align=BASE)
    placa -= lab(f"{d:.1f}".replace(".", ","), x, 1.9, 2.4)

pin = Cylinder(7, 2, align=BASE) + Pos(0, 0, 2) * Cylinder(PIN / 2, 12, align=BASE)
pin = chamfer(pin.edges().group_by(Axis.Z)[-1], 0.4)

pin_pos = Pos(L + 12, 10, 0) * pin
export_step(Compound([placa, pin_pos]), f"{OUT}/CAL-3D_cupon.step")
export_stl(placa, f"{OUT}/CAL-3D_cupon_placa.stl", tolerance=0.02, angular_tolerance=0.2)
export_stl(pin, f"{OUT}/CAL-3D_cupon_pin.stl", tolerance=0.02, angular_tolerance=0.2)
m = Mesher()
m.add_shape(placa, part_number="cupon")
m.add_shape(pin_pos, part_number="pin")
m.write(f"{OUT}/CAL-3D_cupon.3mf")
print("vol placa cm3", round(placa.volume / 1000, 2), "pin", round(pin.volume / 1000, 2))
print("bbox", placa.bounding_box())
