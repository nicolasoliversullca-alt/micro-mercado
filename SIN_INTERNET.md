# Micromercado sin internet (offline-first) – informe

## 1. Cómo funciona (en simple)
- La primera vez, abre el sistema **con internet** en cada equipo (celular o computadora) y entra con tu usuario. Así el equipo guarda la aplicación y el catálogo de productos y clientes de tu sucursal. Conviene **instalarla** (menú del navegador → «Instalar aplicación»).
- Si se va el internet, sigues trabajando. Todo lo que registras se guarda **en el equipo**, cifrado, y queda en una **cola**.
- Cuando vuelve el internet (o cuando abres la app, o vuelves a la pantalla, o cada 30 segundos) la cola se envía sola, **en orden**, y cada operación se borra del equipo **solo cuando el servidor confirma** que la recibió.
- Si el envío se corta a la mitad, o el servidor falla, nada se pierde: lo que no se confirmó se vuelve a intentar (con pausas cada vez más largas). Si una operación llega dos veces, el servidor la reconoce por su número único y **no la duplica**.

## 2. Indicador de conexión (arriba, en todas las pantallas)
| Color | Qué significa |
|---|---|
| 🟢 Verde | Conectado y todo sincronizado |
| 🟡 Amarillo | Conectado y enviando lo pendiente (muestra el avance, por ejemplo 2/5) |
| 🔴 Rojo | Sin internet (muestra cuántas operaciones esperan) |
| 🔵 Azul | Hay operaciones guardadas que aún no llegaron al servidor, o que necesitan tu revisión |
| ⚪ Gris | Hay red pero el servidor no responde, o se está comprobando |

Al tocarlo se abre el detalle: operaciones pendientes, última sincronización exitosa, progreso, errores y lo que necesita tu decisión. **No se confunde tener Wi-Fi con tener servidor**: el sistema comprueba de verdad si el servidor responde.

## 3. Qué se puede hacer sin internet
**A. Funciona completo sin internet:** vender (efectivo, QR y crédito), registrar garantías, crear y modificar clientes, registrar abonos, crear y modificar productos (sin foto nueva), registrar compras, proveedores, mermas, controles de inventario físico, traspasos entre sucursales y gastos de caja. También: consultar el catálogo, imprimir recibos y hojas, manuales, respaldo local.

**B. Parcial:** consultar historiales y listas que vienen del servidor (traspasos realizados, historial de proveedores, gastos del día de otros equipos); subir fotos de productos; el número de recibo definitivo se asigna al sincronizar.

**C. Solo con internet (el sistema avisa con un mensaje claro):** Reportes, Datos de la empresa, Sucursales, Usuarios, Exportación de Productos, Anulación de recibos, anular gastos, restaurar respaldos, primer ingreso y recuperar contraseña.

## 4. Estados de cada operación
**Pendiente de sincronización** → **Enviando** → **Recibida por el servidor** (se quita de la cola y queda en el registro).
Si el servidor la analiza y no la acepta: **Rechazada** (por ejemplo, stock insuficiente) o **Conflicto**. En esos casos queda guardada, el indicador pasa a azul con «por revisar», y alguien con permiso decide: *Reintentar*, *Descartar* o *Aplicar mi cambio*. **Nunca se muestra como confirmada una operación que no lo está.**

## 5. Conflictos
- Los datos que se editan (productos, clientes y proveedores) tienen un **número de versión**. Al guardar, el sistema compara la versión que viste con la actual. Si otra persona lo cambió mientras tanto → **CONFLICTO**: no se sobrescribe nada en silencio.
- El conflicto queda a la vista para el Administrador o Supervisor: puede **mantener lo que está en el servidor** o **aplicar su cambio** (decisión explícita). Cada modificación queda en un **historial** (antes y después, quién y cuándo).
- No se decide por la fecha: se decide por la versión y por las reglas del negocio.
- Ventas, compras, abonos, mermas, traspasos y gastos son operaciones que **se suman** (no se pisan entre sí); el servidor las valida (stock, crédito disponible, permisos) y puede rechazarlas.
- **Sincronizar no es aprobar:** el servidor aplica siempre sus propias reglas y permisos.

## 6. Seguridad
- Lo guardado en el equipo (cola, catálogo, perfil) está **cifrado (AES-256-GCM)** con una llave que no se puede sacar del equipo. Al cerrar sesión se borra la copia del catálogo y del perfil.
- Cada operación guarda **quién** la hizo y **desde qué equipo**. **Una operación solo la envía su dueño**: si otra persona entra al mismo equipo, no se manda con su nombre.
- Los permisos se validan **siempre en el servidor**: tener datos en el equipo no da permisos.
- No se guardan contraseñas en el equipo. Las comunicaciones usan HTTPS.
- **Auditoría en el servidor:** cada operación recibida queda en un registro (usuario, equipo, hora en que se hizo y en que llegó, resultado). Se ve en Configuración → Respaldo y sin internet.
- El equipo **no es el respaldo definitivo**: los respaldos del servidor siguen siendo la copia segura.

## 7. Tecnologías
Aplicación web instalable (PWA) con Service Worker (guarda la app para abrirla sin internet), IndexedDB (almacenamiento del equipo), cifrado WebCrypto, Supabase (base de datos, usuarios y permisos) con funciones que reciben cada operación con un número único (idempotencia).

## 8. Pruebas realizadas (en navegador Chromium con servidor simulado y en PostgreSQL 16)
- Abrir con internet → guardar la app → cortar internet → vender 2 veces y crear un cliente → cerrar la pestaña → reabrir **sin internet** (abre en ~0,1 s con la sesión, el catálogo y las 3 pendientes) → volver el internet → se envían las 3 sin duplicar y todo queda verde. 18 de 18 comprobaciones.
- Error 500 del servidor: nada se pierde ni se descarta; se reintenta. Corte a la mitad: llega la primera, quedan las demás y luego llegan todas. Respuesta perdida (el servidor la recibió pero el equipo no lo supo): se reenvía y el servidor la cuenta **una sola vez**. Rechazo del servidor: queda visible con el motivo. Conflicto de versión: no se sobrescribe; «Aplicar mi cambio» es decisión explícita. Otro usuario en el mismo equipo no envía lo ajeno. 16 de 16.
- Base de datos: las versiones detectan el conflicto, el historial y el registro de auditoría funcionan, un usuario sin permiso no ve esos registros, se puede actualizar un sistema ya instalado y restaurar copias antiguas.
- Pruebas anteriores de la aplicación y de la vista previa repetidas sin fallas.

## 9. Limitaciones y recomendaciones
- **No probado** con tu Supabase real, ni en Netlify, ni en Firefox, Safari o iPhone; solo en Chromium. Haz una prueba real: cortar el Wi-Fi del celular, vender, y volver a conectar.
- El envío automático funciona con la app abierta (al abrirla, al volver a ella, al volver el internet y cada 30 segundos). **No usa «Background Sync»** porque no existe en todos los navegadores: si cierras la app con operaciones pendientes, se envían la próxima vez que la abras.
- En iPhone/Safari el navegador puede borrar los datos del sitio si no se usa por días; instalar la app en la pantalla principal lo evita. Conviene sincronizar cada día.
- Ventas a crédito sin internet usan el saldo que el equipo tenía guardado; si dos equipos venden a crédito al mismo cliente, el servidor puede **rechazar** la segunda al sincronizar (el producto ya se entregó: lo resuelve el Supervisor).
- Si el stock en el servidor ya no alcanza al sincronizar, la venta **se acepta igual**: el stock queda en negativo y aparece en la campanita 🔔 hasta que se registre la compra.
- Si la sesión vence mientras no hay internet, al volver hay que **iniciar sesión de nuevo** para que se envíe lo pendiente (no se pierde).
- El cifrado local protege de quien copie los archivos del navegador, pero no de alguien que use el equipo desbloqueado con tu sesión abierta: usa bloqueo de pantalla.
- Se recomienda abrir el sistema con internet al menos una vez al día en cada equipo, para refrescar el catálogo.
