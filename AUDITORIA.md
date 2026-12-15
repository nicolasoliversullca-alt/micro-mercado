# Auditoría y reparación (diciembre 2026)

Qué se revisó: base de datos y permisos (RLS, funciones, escritura directa, usuario sin sesión), valores extremos
(0, negativos, enormes, NaN, textos largos, decimales, duplicados, inyección SQL), seguridad de la pantalla (XSS en todos
los módulos), cabeceras de seguridad, subida de imágenes, importación de Excel, instalación repetida y actualización.

Correcciones: validación de números (NaN y valores enormes), identificadores obligatorios, límites de largo de texto,
validación de datos de la empresa (colores, direcciones, largos), límites del bucket de imágenes (5 MB; JPG/PNG/WEBP),
cabeceras de seguridad en netlify.toml, importación de Excel más estricta (.xlsx/.csv, máx. 5000 filas), fondo de pantalla protegido.

Pendiente conocido: la librería xlsx 0.18.5 tiene avisos de seguridad sin parche en npm; el riesgo es bajo
porque solo la usa el administrador, con archivos propios y de máximo 5 MB.
