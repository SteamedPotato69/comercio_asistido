"""Parámetros comunes de la impresión 3D del comercio asistido. TODO EN mm (g y min aparte).

Cada valor lleva su origen:
  [cal]  se reemplaza con el cupón CAL-3D (miércoles 9 dic, laboratorio)
  [med]  se reemplaza con «Copiar medidas» (calibrador)
  [ind]  dato típico de la industria, por verificar
  [Claude] decisión de diseño, corregible
Cambiar un número aquí y volver a correr generar.py regenera todas las piezas.
"""

VERSION = "v0"

# --- Impresora: Bambu Lab X1E ---------------------------------------------
CAMA = 256.0            # [ind] volumen 256 × 256 × 256 mm
LINEA = 0.42            # [ind] ancho de línea con boquilla de 0,4 mm (perfil 0,20 Standard)
CAPA = 0.20             # [Claude] perfil 0,20 mm Standard, el mismo del cupón
PLA_DENS = 1.24         # [ind] g/cm³

# --- Holguras (diametrales; por lado = la mitad) --------------------------
H_PRESION = 0.15        # [cal] fila A: «pin queda firme»
H_DESLIZA = 0.30        # [cal] fila A: «pin entra a mano»
M3_ROSCA = 2.8          # [cal] fila C: el M3 se enrosca en el plástico
M3_LIBRE = 3.4          # [cal] fila C: el M3 pasa libre
M4_LIBRE = 4.5          # [ind] paso libre M4 (no está en el cupón)
M4_CABEZA = 8.0         # [ind] cabeza Allen/redonda M4 ≈ 7 mm + holgura
M3_CABEZA = 6.2         # [ind] cabeza M3 ≈ 5,5 mm + holgura

# --- MDF -------------------------------------------------------------------
MDF = 3.0               # [med] espesor real promedio de la lámina
RANURA_MDF = 3.1        # [cal] fila B: ranura impresa que sujeta el MDF

# --- Equipos (provisionales hasta medir) ----------------------------------
CELDA = dict(L=80.0, A=12.7, H=12.7,      # [ind] barra de 1 kg típica
             hd=4.0, hc=15.0, he=5.0)      # [med] Ø agujeros, entre centros, exterior→extremo
RC522 = dict(L=60.0, A=40.0, e=1.6,        # [ind] módulo azul típico (el que compras: 40 × 60)
             hdr_l=21.0, hdr_a=3.0)        # [ind] tira de 8 pines a 2,54 mm
ESP32 = dict(L=51.5, A=28.5, e=1.6,        # [ind] DevKit V1 de 30 pines
             apoyo=4.0, usb=2.0)           # [med] zona sin pines en cada extremo; USB que sobresale
SNZB01P = dict(L=45.0, A=45.0, H=17.7)     # [usuario: la caja] botón SNZB-01P
NTAG = dict(d=25.0, e=0.2)                 # [med] calcomanía NTAG215 Ø 25 mm

# --- Props 1:1 -------------------------------------------------------------
ARENA_DENS = 1.5        # [ind] arena seca suelta ≈ 1,5–1,7 g/cm³; se usa 1,5 (conservador)
PARED_PROP = 2 * LINEA  # [Claude] 2 perímetros: liviano y suficiente para ≤ 250 g de arena
FONDO_PROP = 1.0        # [Claude] 5 capas; aloja la calcomanía en un rebaje de 0,4 mm
