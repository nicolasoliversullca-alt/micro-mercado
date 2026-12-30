# Micromercado – Guía paso a paso (lenguaje sencillo)

Necesitas 3 cosas: una cuenta en **Supabase** (la base de datos), una cuenta en **GitHub** y una en **Netlify** (para publicar la página). Las tres tienen plan gratuito.

---------------------------------------------------------------
## PARTE 1 – SUPABASE (la base de datos)
---------------------------------------------------------------
1. Entra a supabase.com → **Start your project** → crea una cuenta.
2. Pulsa **New project**. Escribe un nombre (por ejemplo: micromercado), inventa una contraseña de base de datos y elige la región más cercana (South America – São Paulo). Pulsa **Create new project** y espera 1–2 minutos.
3. Abre el archivo **supabase/setup.sql** con el Bloc de notas.
4. Al principio del archivo busca estas dos líneas y cámbialas por tus datos:
   - `'admin@tuempresa.com'`  → tu correo de administrador
   - `'Admin1'`               → tu contraseña (exactamente 6 caracteres, con letras y números)
5. Selecciona TODO el texto del archivo (Ctrl+A), cópialo (Ctrl+C).
6. En Supabase, menú izquierdo → **SQL Editor** → **New query** → pega (Ctrl+V) → pulsa **Run**.
7. Debe terminar sin error rojo. Es seguro ejecutarlo otra vez si algo falló (no borra datos).
   - **Si ya tenías el sistema funcionando con una sola tienda:** pega y ejecuta este script nuevo igual. Tus productos, stock, clientes y ventas pasan solos a la «Sucursal principal» y no se pierde nada. (Haz antes un respaldo desde Configuración → Respaldo.)
   - Esa contraseña y ese correo solo se usan una vez; después el script los borra de la base.
8. Copia tus dos datos de conexión: menú izquierdo → **Project Settings** → **API** (o "API Keys"):
   - **Project URL** (empieza con https:// y termina en .supabase.co)
   - **Publishable key** o **anon public key** (un texto largo). Esta clave es pública, no es secreta.
   - NO copies la clave "service_role" / "secret".
9. Imágenes: el script ya crea la carpeta **imagenes** (pública). Si al ejecutarlo apareció el aviso "no se pudo crear la carpeta de imágenes", créala a mano: **Storage → New bucket → nombre: imagenes → activa "Public bucket" → Create**.
10. (Para "Olvidé mi contraseña") **Authentication → URL Configuration → Site URL**: pega la dirección de tu página de Netlify cuando la tengas (Parte 2).

---------------------------------------------------------------
## PARTE 2 – NETLIFY (publicar la página)
---------------------------------------------------------------
Opción más fácil, sin instalar nada en tu computadora:

1. Descomprime el ZIP.
2. Abre el archivo **src/config.ts** con el Bloc de notas y pega tus dos datos:
   - `SUPABASE_URL = 'https://xxxx.supabase.co'`
   - `SUPABASE_ANON_KEY = 'tu clave pública'`
   Guarda el archivo.
   (Otra forma: no editar el archivo y crear las dos variables en Netlify, ver paso 7.)
3. Crea una cuenta en github.com → **New repository** (privado) → **uploading an existing file** → arrastra TODO el contenido de la carpeta descomprimida (no la carpeta, sino lo de adentro) → **Commit changes**.
4. Crea una cuenta en netlify.com → **Add new site → Import an existing project → GitHub** → elige tu repositorio.
5. Netlify detecta solo la configuración (ya viene en netlify.toml):
   - Build command: `npm run build`
   - Publish directory: `dist`
6. Pulsa **Deploy**. En 2–3 minutos tendrás una dirección tipo https://algo.netlify.app
7. (Solo si NO editaste config.ts) **Site configuration → Environment variables** → agrega:
   - `VITE_SUPABASE_URL` = tu Project URL
   - `VITE_SUPABASE_ANON_KEY` = tu clave pública
   Luego **Deploys → Trigger deploy**.
8. Abre la dirección e inicia sesión con tu correo y contraseña de administrador.
9. Vuelve a Supabase → Authentication → URL Configuration → Site URL y pega esa dirección.

---------------------------------------------------------------
## PARTE 3 – PRIMEROS PASOS DENTRO DEL SISTEMA
---------------------------------------------------------------
1. **Configuración → Datos de la empresa**: nombre, slogan, logo, colores, fondo.
2. **Configuración → Sucursales**: la sucursal «Sucursal principal» ya existe (cámbiale el nombre con *Elegir*). Crea las demás con *Crear sucursal* (código corto, por ejemplo S02, y nombre).
3. **Configuración → Exportación de Productos**: descarga el formato, llénalo con tus productos y súbelo (se hace una sola vez).
4. **Configuración → Usuarios**: crea a tu equipo (correo + contraseña de 6 caracteres con letras y números + rol + **sucursal donde trabaja**). No necesitas tocar Supabase.
   - Cada persona ve y trabaja **solo en su sucursal**. El Administrador puede cambiar de sucursal desde el encabezado (🏬) y ver los reportes de todas juntas.
   - Para que otro usuario también pueda ver todas las sucursales, márcale el permiso «Ver todas las sucursales» (en Configuración).
5. **Mercadería de cada sucursal**: registra lo que tiene cada una con **Compras** (entrando como esa sucursal) o pasándola desde otra con **Inventario → Traspasos**. En la importación de productos, el «Stock inicial» se carga en la sucursal en la que estás trabajando.
6. Instala la app: en el celular (Chrome) menú ⋮ → "Instalar aplicación"; en la computadora, el ícono de instalar en la barra de direcciones.

---------------------------------------------------------------
## RESUMEN EN LISTA
---------------------------------------------------------------
SUPABASE
 [1] Crear proyecto
 [2] Cambiar en setup.sql el correo y la contraseña del administrador
 [3] SQL Editor → pegar todo → Run
 [4] Copiar Project URL y clave pública (Project Settings → API)
 [5] (Si hizo falta) crear el bucket público "imagenes"

NETLIFY
 [6] Pegar URL y clave en src/config.ts (o crear las 2 variables VITE_…)
 [7] Subir el contenido a GitHub
 [8] Netlify → Import from GitHub → Deploy
 [9] Pegar la dirección de Netlify en Supabase → Authentication → URL Configuration → Site URL

DESPUÉS
 [10] Entrar como administrador → Configuración → Sucursales (crear las demás tiendas)
 [11] Crear usuarios indicando su sucursal, cargar productos y mercadería (Compras o Traspasos)

---------------------------------------------------------------
## CÓMO FUNCIONAN LAS SUCURSALES
- **Común a todas:** catálogo de productos, precios, datos de la empresa.
- **Propio de cada sucursal:** stock y costo promedio, ventas y arqueo de caja, compras, mermas, controles físicos, **clientes y sus créditos**, garantías y anulaciones.
- **Traspasos:** Inventario → Traspasos. El stock sale de tu sucursal y entra en la otra al instante; el costo viaja con la mercadería. Queda un historial con hoja imprimible. Si te equivocas, se corrige con otro traspaso en sentido contrario.
- **Números de recibo:** son una sola serie para todo el negocio, sin repetirse entre sucursales.
- **Un cliente** pertenece a una sola sucursal (el mismo código puede existir en otra sucursal para otra persona).
- **Reportes:** el Administrador puede elegir una sucursal o «Todas las sucursales (total)», y tiene los reportes extra «Existencias por sucursal» y «Ventas por sucursal del mes».

---------------------------------------------------------------
## MÓDULO CAJA (GASTOS QUE NO SON COMPRA DE PRODUCTOS)

Nuevo módulo **Caja** (en el menú, después de Proveedores):
- **Registrar gasto:** elige la categoría (servicios básicos, alquiler, sueldos y adelantos, transporte, mantenimiento, limpieza, impuestos, publicidad u otros), escribe en qué se gastó, el monto y la forma de pago (efectivo, QR o transferencia). Puedes elegir un proveedor y anotar el número de comprobante.
- **Resumen del día:** muestra el total de gastos, cuánto fue en efectivo, QR y transferencia, y el **efectivo neto en caja** = efectivo vendido − gastos pagados en efectivo. Solo los gastos en efectivo reducen el efectivo de la caja.
- **Anular:** un gasto mal registrado no se borra: se anula escribiendo el motivo. Queda tachado y deja de contar en los totales.
- **Imprimir:** los gastos del día desde el módulo, o desde **Reportes → Caja → Gastos de caja** para un rango de fechas (con total por categoría). El **Arqueo de caja** también muestra los gastos en efectivo y el efectivo neto.
- Los gastos son de la sucursal donde trabajas; cada sucursal tiene su propia caja.
- **Permisos:** el Administrador y el Supervisor pueden registrar y anular. A otros usuarios (por ejemplo, un cajero) les puedes dar «Registrar gastos» y/o «Anular gastos» desde Configuración → Usuarios.
- Las compras de mercadería **no** se registran aquí: van en Compras.
Vuelve a pegar el `setup.sql` completo en Supabase (es seguro repetirlo). Las copias de seguridad ahora incluyen los gastos.

## MÓDULO PROVEEDORES

Nuevo módulo **Proveedores** (aparece en el menú junto a Compras):
- Guarda los datos básicos de cada proveedor: nombre, contacto, celular, correo, NIT, dirección, notas y si está activo.
- La lista muestra cuántas compras le hiciste en tu sucursal, el total comprado y la fecha de la última compra.
- Con **Historial** ves cada compra (fecha, producto, cantidad, monto y costo unitario) y puedes imprimirla. También puedes imprimir el directorio completo.
- En **Compras**, al escribir el nombre del proveedor el sistema sugiere los registrados. Si escribes uno nuevo, se crea solo con su nombre y después completas sus datos en Proveedores.
- Si cambias el nombre de un proveedor, cambia también en sus compras anteriores. Si ya no le compras, márcalo **Inactivo**: su historial se conserva.
- El historial es de la sucursal en la que estás trabajando; los datos del proveedor son comunes a todas.
- Permiso: el Administrador, el Supervisor, el Contador y el Promotor lo tienen. En un sistema ya instalado, quien ya podía hacer compras recibe el permiso solo.
Vuelve a pegar el `setup.sql` completo en Supabase (es seguro repetirlo). Los proveedores que ya escribiste en compras anteriores pasan solos al módulo.

## COSTO DE LOS TRASPASOS (ÚLTIMA COMPRA)

Cuando pasas mercadería de una sucursal a otra, el costo que se usa es el **de la última compra** de ese producto en la sucursal que envía (no el promedio). Lo verás:
- al escribir el código en el traspaso ("Costo de la última compra: Bs X c/u"),
- en la lista del traspaso (costo, valor y total al costo),
- en la hoja que se imprime, en "Traspasos realizados" y en el reporte de traspasos.
La sucursal que recibe toma ese costo como su último costo. Si una sucursal nunca compró ese producto, se usa su costo promedio.
Vuelve a pegar el `setup.sql` completo en Supabase (es seguro repetirlo): calcula solo el último costo de lo que ya tienes comprado.

## PROVEEDOR Y COMPARACIÓN DE PRECIOS EN COMPRAS

En **Compras**, al agregar un producto puedes escribir el **proveedor** (el sistema te sugiere los que ya usaste). En la lista de la derecha verás dos columnas nuevas:
- **Proveedor:** quién te vendió ese producto.
- **Vs. últ.:** un punto que compara el costo unitario de esta compra con el de la última compra de ese producto en la sucursal. 🔴 rojo = más caro, 🟢 verde = más barato, ⚪ blanco = mismo precio, gris = primera compra (no hay con qué comparar).
Al presionar el punto se abre una ventana con el costo de esta compra, el de la última (fecha y proveedor) y la diferencia en Bs y en %.
Si ya tienes el sistema instalado, vuelve a pegar el `setup.sql` completo en Supabase (es seguro repetirlo).

## ROLES Y MANUALES

- **Cinco roles:** Administrador, Contador, Supervisor, Promotor y Vendedor de Caja. Al crear un usuario eliges el rol y el sistema marca solos los módulos que le tocan (puedes ajustarlos).
- **Cambio de roles:** los antiguos «Cajero / Vendedor», «Encargado de inventario» y «Comprador» ya no existen. Quien era Cajero / Vendedor pasa a **Vendedor de Caja**; los otros dos quedan como «Personalizado» con los mismos permisos que tenían (puedes cambiarles el rol en Configuración → Usuarios). Para que se aplique, vuelve a pegar el `setup.sql` completo (es seguro repetirlo).
- **Manuales:** en **Configuración** pulsa el botón **📘 Manuales**. Hay cuatro: Manual de funciones, Manual de procedimientos, Manual de la plataforma (según el rol) y Organigrama de procedimientos.
- **Imprimir en PDF:** marca los manuales y los roles que quieras (o pulsa «Todos en conjunto»), pulsa **Imprimir / guardar en PDF** y, en la ventana de impresión, elige «Guardar como PDF» como impresora.

## SIN INTERNET Y SINCRONIZACIÓN AUTOMÁTICA

- Abre el sistema **con internet** una vez en cada equipo y, si puedes, **instálalo** (menú del navegador → Instalar aplicación). Así funciona aunque se vaya el internet.
- Sin internet puedes vender, registrar compras, clientes, abonos, mermas, traspasos, proveedores y gastos. Todo se guarda en el equipo y se envía solo al volver la conexión.
- Arriba hay un indicador de color: 🟢 todo sincronizado · 🟡 enviando · 🔴 sin internet · 🔵 hay cosas por enviar o por revisar · ⚪ el servidor no responde. Tócalo para ver el detalle.
- Si algo queda **Rechazado** o en **Conflicto** (por ejemplo, otra persona cambió el mismo producto), aparece en ese detalle y en Configuración → Respaldo y sin internet, para decidir: Reintentar, Descartar o Aplicar mi cambio.
- Para activarlo en un sistema ya instalado, vuelve a pegar el `setup.sql` completo (es seguro repetirlo).
- Reportes, usuarios, sucursales y datos de la empresa necesitan internet; el sistema lo avisa.
- Más detalle (qué funciona sin internet, seguridad, pruebas y límites): archivo `SIN_INTERNET.md`.

## FONDO Y COLORES DE CADA SUCURSAL

Para que todos vean al instante en qué sucursal están trabajando:
1. Entra a **Configuración → Sucursales** y pulsa **Elegir** en la sucursal (o crea una nueva).
2. En "Imagen y colores de esta sucursal": sube la **imagen de fondo** y marca **Usar colores corporativos propios** para elegir el color principal y el secundario.
3. Pulsa **Guardar cambios**. Si no subes imagen ni eligen colores, la sucursal usa los de la empresa.
4. Al entrar a esa sucursal (o al cambiarla con el selector de arriba), la pantalla cambia de fondo y de colores, y arriba aparece la franja "Trabajando en: nombre de la sucursal".
Si ya tienes el sistema instalado, vuelve a pegar el `setup.sql` completo (es seguro repetirlo) para agregar estos campos.

## CÓMO FUNCIONAN LAS COPIAS DE SEGURIDAD (RESPALDOS)

Están en **Configuración → Respaldo y sin internet**. Solo las ve quien tenga el permiso "Ver todas las sucursales" (porque la copia incluye todo el negocio).

1. Pulsa **Seleccionar carpeta** y elige dónde guardar los respaldos (por ejemplo, una carpeta en un pendrive). El navegador te pedirá permiso: acéptalo. Esto funciona en Chrome o Edge de la computadora. En el celular o en Safari no se puede elegir carpeta: cada respaldo se descarga como archivo.
2. Pulsa **Realizar respaldo ahora**. Verás el avance y al final el mensaje "Respaldo realizado correctamente" con la fecha, la ubicación, el nombre y el tamaño.
3. **Respaldo automático:** si está activado y la carpeta tiene permiso, el sistema hace un respaldo solo, cada 24 horas, al abrirlo (y mientras está abierto). Si el navegador pide de nuevo el permiso, pulsa **Dar permiso a la carpeta**.
4. El archivo se llama así: `Micromercado_Backup_2026-12-08_213000.zip` (año-mes-día_hora). Dentro lleva los datos, la configuración y una ficha con versión, fecha, identificador y firma para comprobar que no esté dañado.
5. Se guardan **los últimos 30 respaldos**. Cuando hay más, se borran los más antiguos, y solo después de comprobar que el nuevo quedó bien. Si un respaldo falla, nunca se borra ninguno anterior.
6. **Ver historial de respaldos:** fecha, archivo, tamaño, tipo (automático o manual), estado, ubicación y el error si lo hubo. El historial se conserva aunque cierres el sistema.
7. **Restaurar copia de seguridad:** elige un archivo ZIP. El sistema revisa que no esté dañado y que sea compatible, te muestra su fecha, tamaño y versión, y te pide confirmar. Antes de restaurar guarda solo un respaldo del estado actual. La restauración es "todo o nada": si algo falla, los datos quedan exactamente como estaban.

Lo que NO se restaura: los usuarios y sus contraseñas (siguen en Supabase).
Tu base de datos ya instalada: vuelve a pegar el `setup.sql` completo en el SQL Editor (es seguro repetirlo) para agregar la función de restauración.

## SI ALGO FALLA
---------------------------------------------------------------
- Pantalla "Falta conectar con Supabase": revisa que pegaste bien la URL y la clave (sin espacios) y vuelve a publicar.
- "Correo o contraseña incorrectos": usa el correo y la contraseña que pusiste en setup.sql.
- Error rojo al ejecutar el SQL: copia el mensaje completo y envíamelo.
- Las contraseñas deben tener exactamente 6 caracteres, con al menos una letra y un número.

## VENDER SIN STOCK Y CAMPANITA DE NOTIFICACIONES

- La caja **ya no se bloquea** si el sistema marca 0 unidades: se vende igual y el stock queda en negativo (por ejemplo −3). En la venta actual aparece el aviso «quedará en negativo».
- Arriba aparece la **campanita 🔔** con el número de productos en negativo de tu sucursal. Tócala para ver la lista y el botón **Registrar compra**.
- **Se corrige solo:** al registrar la compra (o recibir un traspaso) se suma lo que llegó. Ejemplo: −3 + 10 = 7. Si el stock estaba en 0 o negativo, el costo pasa a ser el de esa compra.
- Las ventas hechas **sin internet** ya no se rechazan por falta de stock al sincronizar.
- Para activarlo en un sistema ya instalado, vuelve a pegar el `setup.sql` completo (es seguro repetirlo).

## CADA SUCURSAL CON SUS PRODUCTOS, CARGA DE EXCEL, TAMAÑOS, PRECIO DE COMPRA Y BORRAR

- **Cada sucursal ve solo sus productos.** Un producto aparece en una sucursal cuando se crea ahí, se compra ahí, llega por traspaso o se carga con el Excel. El código y el precio de venta son los mismos en toda la empresa; el **stock** y el **precio de compra** son de cada sucursal. Al instalar esta versión, los productos que no estaban en ninguna sucursal pasan a la sucursal principal.
- Si en Productos escribes un código que ya existe en otra sucursal, aparece el botón **Agregar a esta sucursal** (queda con stock 0).
- **Cargar inventario desde Excel** (Inventario → Existencias y mermas, y también Configuración → Exportación de Productos): sube un Excel con código, descripción, tamaño, precio de venta, precio de compra y **stock**. Reconoce títulos como Stock, Cantidad o Existencia; Tamaño o Presentación; Precio de compra o Costo. Muestra una vista previa antes de cargar. Si hay productos que ya están en la sucursal, pregunta si el stock se **reemplaza** (queda el número del Excel) o se **suma** (se agrega al que hay). Solo cambia la sucursal elegida.
- **Varios tamaños:** cada tamaño es un producto con su propio código, precio y stock (por ejemplo, «Oreo 250 g» y «Oreo 700 g»). En Productos, elige un producto y pulsa **Agregar otro tamaño**. En el Excel, pon cada tamaño en su propia fila.
- **Precio de compra:** la tabla de Inventario muestra el precio de compra, el de venta y la **ganancia por unidad**. «Falta» quiere decir que ese producto aún no tiene precio de compra: cárgalo con el Excel o con una compra, para que la ganancia salga bien.
- **Borrar un producto:** botón 🗑️ Borrar en la tabla de Inventario o **Borrar producto** en Productos. Siempre pregunta «¿Seguro que quieres borrar el producto?» (Sí / No). Solo puede borrar quien tiene el permiso de Productos → Catálogo. Sale solo de la sucursal donde estás; si nadie más lo tiene y nunca se vendió, se borra del todo; si tiene ventas, se oculta y los recibos viejos se conservan.
Vuelve a pegar el `setup.sql` completo en Supabase (es seguro repetirlo).
