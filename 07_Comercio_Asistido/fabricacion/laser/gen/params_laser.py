"""Parámetros de las láminas del xTool S1 40 W · comercio asistido. TODO EN mm (min y s aparte).

Cada valor lleva su origen:
  [usuario]  medido o decidido por Johan
  [cal]      se reemplaza con la calibración de esta noche (CAL-0, CAL-1 o CAL-2)
  [CAL-2]    regla de comercio-06-uniones-sashimono.md (chat FINAL_3D), igual que cal2_uniones.py
  [xTool]    hallado en la extensión S1 de xTool Studio (exts.zip) o en su plantilla .xcs
  [Claude]   decisión de diseño, corregible

CONVENCIÓN (la misma de CAL-2): todo se dibuja sobre la LÍNEA CENTRAL del corte, sin compensar el kerf.
Los anchos de ranura que elijas en CAL-2 ya traen el kerf real de tu láser a tu velocidad, así que se usan
tal cual. Las piezas salen ≈ kerf más pequeñas por fuera (≈ 0,15 mm): no importa en una maqueta.
Por eso la compensación de kerf de xTool Studio debe quedar APAGADA, y las láminas se cortan a la MISMA
velocidad que CAL-2.

Cambiar un número aquí y correr `python generar.py` rehace todas las láminas.
"""

VERSION = "v0"

# --- Máquina y lámina --------------------------------------------------------
AREA_S1 = (498.0, 319.0)   # [xTool] área de trabajo del S1 (extensión S1 de xTool Studio)
LAMINA = (490.0, 310.0)    # [usuario, 10 dic] tamaño de las láminas de MDF de 3 mm
ORIGEN = (4.0, 4.0)        # [Claude] la lámina va en (4, 4) del área: deja 4 mm a cada lado
MARGEN = 3.0               # [Claude] nada se corta a menos de 3 mm del borde de la lámina
SEP = 2.5                  # [Claude] separación mínima entre piezas (≥ 1 kerf + calor del MDF)

# --- Material ----------------------------------------------------------------
T = 3.06                   # [usuario, calibrador, 9 dic] espesor real del MDF
KERF = 0.15                # [cal] CAL-1, peine: (100 − largo de las 10 barras) ÷ 10. Solo informativo aquí

# --- Uniones (medidas DIBUJADAS, convención de CAL-2) -------------------------
UNION_MORTAJA = 3.1        # [cal] CAL-2 «M»: ranura deslizante (espiga con cuña y tapas que se levantan)
UNION_AGUJERO_CUNA = 3.1   # [cal] CAL-2 «H»: agujero por el que la cuña pasa a mano
UNION_METIDA = 0.5         # [CAL-2] el agujero empieza 0,5 mm DENTRO del espesor de la placa
UNION_CRUCE = 2.9          # [cal] CAL-2 «C»: media madera a presión de dedos
ESPIGA = 13.0              # [CAL-2] ancho de la espiga con cuña (U2)
H_ALTO = 5.0               # [CAL-2] alto del agujero de la cuña
PUNTA = 4.04               # [CAL-2] material entre el agujero y la punta (≥ 4 mm)
CHAFLAN = 0.6              # [CAL-2] entrada achaflanada de la espiga
LARGO_ESPIGA = (T - UNION_METIDA) + H_ALTO + PUNTA      # 11,6 mm
CUNA = dict(largo=30.0, angosta=3.5, ancha=7.0)         # [CAL-2] pendiente ≈ 1:8,6
LENGUETA = 13.0            # [Claude] lengüeta pasante U1 (≥ 6 mm, regla 1 de comercio-06); misma que la espiga
HOLGURA_LARGO = 0.3        # [Claude] holgura a lo largo de la mortaja (la espiga no roza los extremos)
BOCA_V = (0.4, 0.8)        # [CAL-2] boca en V de los cruces: 0,4 por lado en los primeros 0,8 mm
RESPALDO = 4.0             # [CAL-2] regla 2: material mínimo detrás de ranuras, agujeros y puntas
ANCHO_MIN = 6.0            # [CAL-2] regla 1: ninguna lengüeta de menos de 6 mm

# --- Tornillería ---------------------------------------------------------------
TORNILLO_LIBRE = 3.0       # [Claude] agujero dibujado del separador G-L07; con el kerf queda ≈ 3,15: M3 libre, M2,5 con juego
SEPARADOR_D = 11.0         # [Claude] Ø exterior de G-L07: el catálogo decía Ø 8, pero dejaba un anillo de 2,5 mm (< 4 mm de
                           # respaldo, regla 2) y el MDF se desmorona. Con Ø 11 el anillo mide 4 mm. Revisar contra los pines
                           # del ESP32 cuando lleguen las medidas de sus agujeros.

# --- Procesos del S1 (los mismos de calibracion.py; CORTE se cambia por CAL-0) ---
CORTE = dict(power=100, speed=9, repeat=1)            # [cal] CAL-0: velocidad que cayó sola (provisional 9 mm/s)
MARCA = dict(power=50, speed=100, repeat=1)           # [xTool] oficial tilo 3 mm; CAL-0 elige 50 % o 30 %
GRABA = dict(power=20, speed=250, repeat=1, density=100)  # [xTool] oficial tilo 3 mm
PUENTES = dict(enableBreakPoint=True, breakPointMode="count", breakPointCount=2, breakPointSize=0.5)
# [xTool] «puntos de quiebre» de la extensión S1 (por defecto 2 × 0,5 mm): las piezas pequeñas quedan
# sujetas a la lámina y no se caen ni se voltean bajo el cabezal. Se sueltan con los dedos.
PIEZA_PEQUENA = 15.0       # [Claude] piezas con un lado < 15 mm llevan puentes en el .xcs

# --- Grabados ----------------------------------------------------------------
ALTO_CODIGO = 5.0          # [Claude] código de la pieza
ALTO_ETIQUETA = 3.2        # [Claude] código de destino junto a cada ranura o mortaja

# --- Geometría de la base (doble fondo) -------------------------------------
BASE = (480.0, 400.0)      # [contexto vivo §4b] cada escenario: 480 × 400
ALTO_DF = 30.0             # [contexto vivo §4b] doble fondo de 30 mm
ZONAS_Y = (60.0, 280.0)    # [catálogo §4d] franja técnica 0–60 · escenario 60–280 · franja 1:1 280–400
X_COSTILLAS = (12.0, 160.0, 320.0, 468.0)   # [Claude] L01–L04 de izquierda a derecha (vanos ≤ 160)
Y_TRAVESANOS = (12.0, 388.0)                # [Claude] L05 atrás, L06 adelante (cruces a 9 mm de la punta)
Y_LENGUETAS_COSTILLA = (30.0, 120.0, 220.0, 340.0)  # [Claude] una en L07, dos en L08, una en L09
X_LENGUETAS_TRAVESANO = (86.0, 240.0, 394.0)        # [Claude] entre costillas
MUESCA = (30.0, 10.0)      # [Claude] muesca para cables en el canto de abajo (ancho × alto)
PASACABLES = (30.0, 12.0)  # [Claude] agujero pasacables de la tapa técnica L07

# --- Tarima de la plaza ------------------------------------------------------
TARIMA_ALTO = 150.0        # [contexto vivo §4b] la plaza va sobre una tarima de 150 mm
TARIMA_X_COSTADOS = (10.0, 470.0)  # [Claude] costados cortos G-L03/L04 a 10 mm de las puntas (respaldo 8,4)
TARIMA_Z_ESPIGAS = (37.5, 112.5)   # [Claude] dos espigas con cuña por unión
TRAVESANO_ALTO = 144.0     # [catálogo] G-L05/L06: 6 mm sobre el piso, arriba al ras
CUNAS_EXTRA = 4            # [Claude] repuestos
SEPARADORES = 40           # [catálogo] G-L07, dos por tornillo
