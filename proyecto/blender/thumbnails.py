"""
Miniaturas web de los productos (hito H11: optimización).

Ejecutar desde proyecto/:
    npm run model:thumbnails

Convierte los originales PNG de 640 px (blender/renders/<producto>_miniatura.png,
capturados de la escena web con ?miniaturas, ver
src/components/debug/ThumbnailStudio.jsx) en las copias que usa la web:
public/images/products/<producto>.webp, de 360 px y con transparencia.
La bienvenida y el panel las muestran como máximo a 180 px CSS, es decir 360 px
en pantallas de densidad 2; los PNG originales pesaban ~250 KB cada uno.
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

PRODUCTS = ('laptop', 'phone', 'tablet', 'smartwatch', 'camera', 'headphones')

for name in PRODUCTS:
    master, web = P.thumbnail_paths(HERE, name)
    P.export_thumbnail(master, web)
