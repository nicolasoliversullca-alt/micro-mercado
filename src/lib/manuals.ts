import { ROLES, MODS } from './perms';
import { esc, fmtD, hoy } from './format';
import { printCtx, stamp } from './print';

export const MAN: any = {
"Punto de venta":{f:["Sirve para vender, cobrar y registrar las garantías de los clientes. Tiene dos pestañas: Ventas y Garantía.",[
"Entra a Punto de venta y abre la pestaña Ventas. El cursor queda en el buscador.",
"Agrega los productos: escribe o escanea el código del producto (o el código de barras de su envoltorio) y presiona Enter, o toca Agregar. También puedes pulsar Escanear para leer el código con la cámara del celular o de la tablet.",
"Revisa la venta actual. Arriba ves el número de recibo (por ejemplo, Recibo N° 001004) y abajo el Total a cobrar en letras grandes. Con + y − cambias las cantidades.",
"En Forma de pago escribe cuánto entrega el cliente en Efectivo, QR o Crédito. Puedes combinar los tres, o usar los botones Todo efectivo, Todo QR o Todo crédito.",
"Si cobras a crédito, escribe el código del cliente. Debajo aparece su nombre, su deuda y cuánto puede sacar: confirma con el cliente que es la persona correcta antes de cobrar.",
"Mira el Cambio a entregar (letras naranja), entrega el cambio y pulsa Cobrar.",
"El sistema muestra la venta registrada con su número de recibo. Pulsa Imprimir recibo si el cliente lo pide.",
"Para una garantía, abre la pestaña Garantía, escribe nombre, celular y detalle, y pulsa Guardar. Cuando el cliente recoja su producto, pulsa Elegir, cambia el estado a Entregado y pulsa Guardar.",
"Al cerrar tu turno, pulsa Imprimir arqueo del día, cuenta el dinero y firma el reporte junto con el supervisor."],
"Consejo: si te equivocas en un recibo, no lo borres. Pide al supervisor que lo anule en Configuración.","Vendedor de Caja y Supervisor"],
r:{o:"Realizar las ventas con exactitud y registrar las garantías, dejando constancia de cada operación a nombre de quien la hizo.",cg:"Vendedor de Caja, bajo la supervisión del Supervisor.",
fu:["Atender al cliente y registrar en el sistema todos los productos que entrega.","Cobrar en efectivo, QR o crédito, y entregar el cambio exacto.","Verificar el nombre del cliente antes de vender a crédito.","Entregar el recibo cuando el cliente lo solicite.","Registrar las garantías con nombre, celular y detalle, y marcar su entrega.","Cerrar el turno con el arqueo de caja impreso y firmado."],
re:["Que el producto cobrado sea el que se entrega.","Que el dinero físico coincida con el arqueo al cerrar el turno.","Que nadie más use su usuario ni su contraseña.","El estado correcto de cada garantía: En custodia o Entregado."],
co:["Arqueo de caja del día, firmado por el supervisor.","Lista de Garantías del día.","Revisión semanal de las anulaciones por el Supervisor."],
pr:["Vender sin registrar la venta en el sistema.","Vender a crédito a un cliente no registrado o sin saldo disponible.","Borrar o alterar recibos: toda corrección se hace por anulación autorizada."],
cd:"Supervisor, Promotor y Vendedor de Caja."}},
"Productos":{f:["Sirve para mantener el catálogo de productos y para imprimir las etiquetas con código de barras. Tiene dos pestañas: Catálogo y Códigos de barras.",[
"En Catálogo, escribe el código, la descripción, el tamaño y el precio de venta del producto, y define el stock mínimo.",
"Si el producto trae código de barras en su envoltorio, pulsa Escanear junto a Código de barras del envoltorio y apunta la cámara, o usa un lector y escanéalo en esa casilla. Así podrás venderlo escaneando su envoltorio.",
"Elige la imagen del producto y pulsa Guardar producto.",
"Para corregir, pulsa Elegir en la fila. El código queda bloqueado y puedes cambiar los demás datos; luego pulsa Guardar.",
"En la pestaña Códigos de barras, escribe el código del producto, elige el tamaño de etiqueta (pequeño 30 × 20 mm, mediano 40 × 25 mm o grande 50 × 30 mm) y la cantidad, y pulsa Imprimir etiquetas. Se imprimen en hoja carta, ordenadas con margen para cortar.",
"Imprime la lista de todos los productos o los más vendidos desde los botones de la derecha."],
"Consejo: el código no se puede repetir. Si el sistema avisa que ya existe, usa otro.","Promotor y Supervisor"],
r:{o:"Mantener un catálogo completo, sin duplicados y con precios correctos, para que ventas, compras e inventario trabajen con información confiable.",cg:"Promotor, bajo la supervisión del Supervisor.",
fu:["Registrar cada producto nuevo con código, descripción, tamaño, precio y stock mínimo.","Registrar el código de barras del envoltorio cuando el producto lo trae.","Mantener actualizados los precios autorizados.","Imprimir y colocar las etiquetas con código de barras.","Revisar periódicamente el catálogo y corregir errores."],
re:["Que no existan códigos repetidos.","Que el precio registrado sea el autorizado por la administración.","Que cada producto tenga un stock mínimo realista."],
co:["Reporte Todos los productos, cada mes.","Verificación de las etiquetas impresas contra el catálogo."],
pr:["Cambiar precios sin autorización.","Reutilizar el código de un producto para otro distinto."],
cd:"Promotor, Vendedor de Caja y Supervisor."}},
"Inventario":{f:["Sirve para controlar las existencias, registrar las mermas y hacer el conteo físico. Tiene tres pestañas: Existencias y mermas, Control de inventario físico y Traspasos. El stock es propio de cada sucursal: ves y cambias solo el de la sucursal donde trabajas.",[
"En Existencias y mermas, escribe el código del producto: debajo aparecen su nombre y su stock.",
"Escribe la cantidad perdida, elige el motivo (merma, pérdida, producto vencido o producto dañado) y pulsa Registrar merma. El stock baja.",
"Imprime el inventario existente, los productos bajo el stock mínimo o las mermas con los botones de la izquierda.",
"En Control de inventario físico, cuenta cada producto y escribe lo que encuentras. La diferencia con el sistema se calcula sola.",
"Si tienes el permiso «Ajustar stock», en Controles guardados pulsa «Aplicar al stock» para corregir el sistema con lo contado (cada control se aplica una sola vez).",
"Con el permiso «Reiniciar inventario», la pestaña Reiniciar inventario pone en 0 el stock de tu sucursal (escribe el motivo y REINICIAR para confirmar). No borra productos, ventas ni reportes.",
"Anota una observación en cada diferencia y pulsa Guardar control. Queda registrado con su fecha.",
"Imprime el control para firmarlo o la hoja en blanco para contar a mano.",
"En Traspasos, elige la sucursal de destino, escribe el código y la cantidad de cada producto, pulsa Agregar a la lista y luego Hacer el traspaso. El stock sale de tu sucursal y entra en la otra al instante. Imprime la hoja para entregarla con la mercadería; en Traspasos realizados ves los enviados y recibidos."],
"Consejo: cuenta con otra persona presente y sin mirar el stock del sistema.","Promotor y Supervisor"],
r:{o:"Asegurar que las existencias del sistema coincidan con las existencias reales y que toda pérdida quede registrada con su motivo.",cg:"Promotor, bajo la supervisión del Supervisor.",
fu:["Registrar el mismo día toda merma, pérdida, vencimiento o daño.","Realizar el conteo físico en las fechas programadas.","Investigar y explicar cada diferencia entre el sistema y el conteo.","Informar los productos bajo el stock mínimo para su reposición.","Archivar los controles físicos firmados."],
re:["La exactitud del conteo físico.","Que las mermas tengan motivo y observación.","Que los controles se firmen y se entreguen al supervisor."],
co:["Control físico realizado, al menos una vez al mes.","Reporte de mermas registradas.","Reporte de productos bajo el stock mínimo, cada semana."],
pr:["Retirar mercadería sin registrarla.","Ajustar cifras para ocultar diferencias."],
cd:"Promotor, Supervisor y Administrador."}},
"Caja":{f:["Sirve para registrar los gastos del negocio que NO son compra de productos: luz, agua, alquiler, sueldos, transporte, limpieza, etc.",[
"Elige la categoría, escribe en qué se gastó, el monto y la forma de pago (efectivo, QR o transferencia).",
"Si el gasto fue a un proveedor registrado, elígelo; también puedes anotar el número de comprobante o factura.",
"Pulsa Guardar gasto. Queda en la lista del día con la hora y el usuario que lo registró.",
"Arriba de la lista ves el total de gastos del día y el efectivo neto en caja: efectivo vendido menos gastos pagados en efectivo.",
"Si te equivocas, el supervisor pulsa Anular y escribe el motivo. El gasto no se borra: queda tachado y ya no cuenta en los totales.",
"Puedes imprimir los gastos del día o, desde Reportes, los de un rango de fechas. El arqueo de caja también muestra los gastos pagados en efectivo."],
"Consejo: registra cada gasto el mismo día y guarda el comprobante.","Contador, Supervisor y Administrador"],
r:{o:"Controlar el dinero que sale de la caja por gastos del negocio, para que el efectivo cuadre cada día.",cg:"Supervisor, con apoyo de quien se le asigne.",
fu:["Registrar cada gasto el mismo día, con su categoría y monto exacto.","Guardar el comprobante o factura de cada gasto.","Anular solo los gastos mal registrados, anotando el motivo.","Cotejar el efectivo neto con el dinero físico al cerrar el día."],
re:["Que todo gasto tenga detalle y comprobante.","Que el efectivo físico coincida con el efectivo neto del sistema."],
co:["Reporte de gastos de caja, cada semana.","Arqueo de caja del día con gastos, firmado."],
pr:["Registrar compras de mercadería como gasto de caja (van en Compras).","Sacar dinero de la caja sin registrarlo."],
cd:"Supervisor y Administrador."}},
"Proveedores":{f:["Sirve para guardar los datos de quienes te venden mercadería y ver todo lo que les has comprado.",[
"Escribe el nombre del proveedor, su contacto, celular y demás datos, y pulsa Guardar.",
"Si escribes un proveedor nuevo en Compras, se crea solo con su nombre; aquí completas sus datos después.",
"Para cambiar datos, pulsa Elegir en la lista, corrige y pulsa Guardar. Si cambias el nombre, también cambia en sus compras anteriores.",
"Pulsa Historial para ver cada compra: fecha, producto, cantidad, monto y costo unitario, con el total comprado en tu sucursal.",
"Marca Inactivo a quien ya no le compras: deja de sugerirse en Compras, pero su historial se conserva.",
"Imprime el historial de un proveedor o el directorio completo."],
"Consejo: anota en Notas los días de entrega y las condiciones de pago.","Promotor, Supervisor y Administrador"],
r:{o:"Tener ordenados los datos de los proveedores y saber cuánto y cuándo se les compra.",cg:"Promotor, bajo la supervisión del Supervisor.",
fu:["Mantener al día contacto y celular.","Elegir siempre el nombre ya registrado al comprar, para no duplicar proveedores.","Revisar el historial antes de negociar precios."],
re:["Que no haya proveedores duplicados.","Que los datos de contacto estén vigentes."],
co:["Directorio de proveedores impreso, cada trimestre."],
pr:["Escribir el mismo proveedor con nombres distintos."],
cd:"Promotor, Supervisor y Administrador."}},
"Clientes":{f:["Sirve para registrar a los clientes, controlar sus créditos y anotar sus pagos.",[
"Escribe el código, el nombre, los dos celulares y el monto máximo de crédito, y pulsa Guardar.",
"Si el código ya existe, el sistema muestra un aviso y no guarda.",
"Para cambiar datos, pulsa Elegir en la lista. El código queda bloqueado; corrige lo necesario y pulsa Guardar.",
"Cuando un cliente paga, usa Registrar abono: escribe su código y el monto. No puede ser mayor que su deuda.",
"En la lista ves la deuda actualizada y cuánto más puede sacar cada cliente.",
"Imprime los deudores por antigüedad, los de mayor deuda o el historial de cada cliente."],
"Consejo: antes de aumentar un crédito, revisa el historial del cliente.","Vendedor de Caja y Supervisor"],
r:{o:"Controlar el crédito otorgado y la recuperación de las deudas, protegiendo los datos de los clientes.",cg:"Vendedor de Caja y créditos o, en su defecto, el Supervisor.",
fu:["Registrar a cada cliente con datos completos y verificables.","Definir el monto máximo de crédito con autorización del supervisor.","Registrar los abonos el mismo día que se reciben.","Gestionar el cobro empezando por las deudas más antiguas.","Revisar el historial de cada cliente deudor."],
re:["Que los datos de contacto estén correctos.","Que cada abono se registre al recibirlo.","La confidencialidad de la información de los clientes."],
co:["Reporte de deudores por antigüedad, cada semana.","Reporte de mayores deudas, cada mes."],
pr:["Ampliar un crédito sin autorización.","Compartir datos de clientes con personas ajenas."],
cd:"Vendedor de Caja y Supervisor."}},
"Compras":{f:["Sirve para registrar la mercadería que llega y actualizar el costo de los productos.",[
"Escribe el código del producto (o el de su envoltorio): aparecen su foto y sus datos.",
"Escribe la cantidad en unidades y el monto total pagado por esa cantidad. El sistema muestra el costo por unidad.",
"Pulsa Agregar a la lista y repite con cada producto de la factura.",
"Para corregir un ítem, pulsa Elegir en la lista: el código queda bloqueado; cambia los datos y pulsa Modificar, o pulsa Eliminar.",
"Revisa el total del monto al pie de la columna Monto.",
"Pulsa Guardar compra. El stock sube y se actualiza el costo promedio del inventario.",
"Imprime la lista de compras para firmarla."],
"Consejo: compara la lista con la factura antes de guardar.","Promotor y Supervisor"],
r:{o:"Registrar con exactitud toda la mercadería recibida, para que el inventario y los costos del negocio sean confiables.",cg:"Promotor, bajo la supervisión del Supervisor.",
fu:["Verificar que lo recibido coincide con la factura o nota de entrega.","Registrar las compras el mismo día de la recepción.","Anotar el monto real pagado por cada producto.","Imprimir la lista de compras y entregarla firmada al supervisor.","Informar variaciones importantes de costos."],
re:["Que lo registrado coincida con lo recibido y lo pagado.","Que el costo promedio refleje la realidad.","El archivo de facturas y listas firmadas."],
co:["Lista de compras de la fecha, firmada.","Reporte de productos más comprados, cada mes."],
pr:["Registrar compras sin respaldo documental.","Modificar montos después de guardar sin autorización."],
cd:"Promotor, Supervisor y Administrador."}},
"Reportes":{f:["Sirve para ver e imprimir todos los reportes del sistema, ordenados por módulo.",[
"Elige un reporte en la lista de la izquierda.",
"Si el reporte depende de la fecha, aparece una ventana que pregunta de qué fecha (o de qué rango). En el arqueo de caja también puedes elegir el usuario o todos. En el histórico de ventas por producto eliges las fechas y el producto.",
"Si no hay datos para lo que elegiste, el sistema te lo avisa.",
"Revisa el reporte en pantalla. Todos llevan el logo y nombre de la empresa, el título con su rango de fechas, y el usuario con la fecha y hora de impresión.",
"Pulsa Imprimir, debajo del reporte. Para cambiar la fecha o los filtros, pulsa Cambiar fecha."],
"Consejo: los reportes de ventas del mes y el histórico por producto solo se ven aquí.","Contador, Supervisor y Administrador"],
r:{o:"Obtener información confiable y oportuna para supervisar la operación y tomar decisiones.",cg:"Supervisor y Administrador.",
fu:["Revisar diariamente el arqueo de caja de cada usuario.","Revisar semanalmente deudores, mermas y productos bajo el stock mínimo.","Analizar cada mes utilidad, productos más vendidos y horarios de mayores ventas.","Archivar los reportes impresos y firmados."],
re:["La exactitud de las conclusiones que se tomen de los reportes.","La reserva de la información comercial y de clientes."],
co:["Cotejo del arqueo con el efectivo y los QR recibidos.","Archivo mensual de reportes firmados."],
pr:["Entregar reportes a personas no autorizadas.","Alterar reportes impresos."],
cd:"Todos los módulos."}},
"Configuración":{f:["Sirve para configurar el negocio: datos de la empresa, sucursales, usuarios, carga de productos, respaldos, manuales y anulación de recibos.",[
"Datos de la empresa: escribe el nombre y el slogan, sube el logo y la imagen de fondo, elige los colores y pulsa Guardar. Para cambiarlos, pulsa Modificar.",
"Sucursales: crea cada local con su código y nombre (por ejemplo S02 · Satélite Norte). Cada sucursal tiene su propio stock, caja, clientes y reportes; el catálogo y los precios son comunes. Si una sucursal ya no se usa, desmárcala como activa (antes pasa sus usuarios a otra).",
"Usuarios: elige la sucursal donde trabaja la persona, escribe el correo, elige el rol (el sistema marca los módulos que le corresponden), define la contraseña de 6 caracteres con letras y números, ajusta los módulos si hace falta y pulsa Guardar.",
"Exportación de Productos: se usa una sola vez, al parametrizar el sistema. Descarga el formato, llénalo, súbelo, revisa el resumen e importa.",
"Respaldo y sin internet: descarga un respaldo cada semana y una copia para usar sin internet. Revisa el estado de la conexión.",
"Manuales: elige el manual y el módulo y pulsa Imprimir.",
"Anulación de recibos: escribe el número de recibo, elige la justificación y pulsa Guardar. El stock vuelve al inventario y el recibo sale del arqueo."],
"Consejo: entra a este módulo solo con el usuario Administrador o Supervisor. Quien tenga el permiso «Ver todas las sucursales» (el Administrador) puede cambiar de sucursal desde el encabezado y ver los reportes de todas juntas; los demás usuarios trabajan siempre en la suya.","Administrador (y Supervisor en anulaciones y manuales)"],
r:{o:"Mantener el sistema parametrizado y seguro: quién entra, a qué módulos, con qué datos de la empresa y con qué respaldos.",cg:"Administrador, con apoyo del Supervisor en anulaciones.",
fu:["Crear los usuarios, asignarles el rol y los módulos que su cargo necesita.","Dar de baja o cambiar el acceso cuando una persona cambia de cargo o se retira.","Mantener actualizados los datos de la empresa.","Realizar la carga inicial de productos.","Descargar y guardar respaldos de forma periódica.","Autorizar y registrar las anulaciones de recibos con su justificación."],
re:["Que cada persona tenga su propio usuario y solo los módulos de su cargo.","Que existan respaldos recientes guardados fuera del equipo.","Que toda anulación tenga una justificación válida."],
co:["Revisión mensual de la lista de usuarios y accesos.","Lista de anulaciones del mes, firmada.","Verificación semanal del último respaldo."],
pr:["Compartir contraseñas o crear usuarios genéricos.","Dar acceso total a quien no es administrador.","Anular recibos sin autorización ni justificación."],
cd:"Todos los cargos."}},
"Cambiar usuario":{f:["Sirve para entrar al sistema con tu propio usuario. Cada persona trabaja con su cuenta, y el sistema anota quién hizo cada operación.",[
"Pulsa Cambiar usuario en el inicio o en el menú lateral.",
"Escribe tu correo y tu contraseña y pulsa Ingresar.",
"Verás solo los módulos que corresponden a tu rol.",
"Si olvidaste la contraseña, escribe tu correo y pulsa Olvidé mi contraseña. Si no hay internet, pide al administrador que la cambie.",
"Al terminar tu turno, cambia de usuario o cierra el navegador para que nadie use tu cuenta."],
"Consejo: varias personas pueden tener su usuario al mismo tiempo, cada una en su equipo.","Todos los usuarios"],
r:{o:"Garantizar que cada operación quede a nombre de la persona que la realizó.",cg:"Todos los usuarios.",
fu:["Ingresar siempre con su propio usuario.","Cambiar de usuario al cambiar de turno.","Informar al administrador si sospecha que alguien conoce su contraseña."],
re:["Todo lo que se registre con su usuario.","Mantener su contraseña en secreto."],
co:["Revisión mensual de accesos por el Administrador."],
pr:["Prestar o compartir su usuario y contraseña.","Trabajar con la sesión de otra persona."],
cd:"Administrador."}}
};

const WL: Record<string, string[]> = {"Punto de venta":["Foto y productos","Venta y forma de pago"],"Productos":["Formulario y etiquetas","Lista de productos"],"Inventario":["Merma y reportes","Existencias"],"Clientes":["Cliente y reportes","Abonos y lista"],"Compras":["Código y compra","Lista de compras"],"Proveedores":["Datos del proveedor","Lista e historial"],"Caja":["Registro de gastos","Resumen del día"],"Reportes":["Lista de reportes","Vista del reporte"],"Configuración":["Pestañas","Formulario y lista"],"Cambiar usuario":["Correo","Contraseña"]};

function wire(m: string): string {
  const w = WL[m];
  return '<svg viewBox="0 0 360 130" style="width:100%;max-width:360px;color:var(--ink);display:block;margin:8px 0 2px" role="img" aria-label="Esquema de ' + m + '"><rect x="1" y="1" width="358" height="128" rx="6" fill="none" stroke="currentColor" stroke-opacity=".5"/><rect x="1" y="1" width="358" height="22" rx="6" fill="currentColor" fill-opacity=".12"/><text x="10" y="16" font-size="11" font-weight="700" fill="currentColor">' + m + '</text><rect x="10" y="32" width="130" height="86" rx="4" fill="none" stroke="currentColor" stroke-opacity=".5"/><text x="18" y="52" font-size="10" fill="currentColor">' + w[0] + '</text><rect x="150" y="32" width="200" height="86" rx="4" fill="none" stroke="currentColor" stroke-opacity=".5"/><text x="158" y="52" font-size="10" fill="currentColor">' + w[1] + '</text></svg><div class="role" style="margin:0 0 8px">Esquema de la pantalla de ' + m + '.</div>';
}
const lis = (a: string[]) => a.map((x) => '<li>' + x + '</li>').join('');
function rolMatrix(): string {
  let h = '<div class="wrap"><table><tr><th>Rol</th>' + MODS.map((m) => '<th class="n">' + m + '</th>').join('') + '</tr>';
  ROLES.forEach((r) => { h += '<tr><td><b>' + esc(r.r) + '</b></td>' + MODS.map((m) => '<td class="n">' + (r.mods.includes(m) ? '✔' : '–') + '</td>').join('') + '</tr>'; });
  return h + '</table></div>';
}
function rolFront(): string {
  return '<p><b>1. Objetivo.</b> Definir con claridad las funciones, responsabilidades, controles y prohibiciones de cada persona que usa el sistema, para que las operaciones del negocio se realicen con orden, transparencia y seguridad.</p><p><b>2. Alcance.</b> Se aplica a todo el personal que opera el sistema: administrador, supervisor, cajeros o vendedores, encargado de inventario y comprador, en cada uno de sus módulos.</p><p><b>3. Sistema multiusuario.</b> Cada persona tiene su propio usuario (correo) y contraseña de 6 caracteres con letras y números. Varias personas pueden trabajar al mismo tiempo, cada una en su equipo. El administrador asigna a cada usuario un rol y los módulos o submódulos que su cargo necesita: lo que no está asignado no aparece en pantalla. Toda venta, compra, merma, garantía o anulación queda registrada con el nombre del usuario, la fecha y la hora.</p><p><b>Matriz de roles y módulos</b></p>' + rolMatrix() +
    '<ul style="margin:8px 0">' + ROLES.map((r) => '<li><b>' + esc(r.r) + ':</b> ' + esc(r.d) + '</li>').join('') + '</ul><p><b>4. Normas generales para todos los usuarios.</b></p><ol>' +
    lis(['Usar solo su propio usuario y no compartir la contraseña.', 'Registrar cada operación en el momento en que ocurre, con datos verdaderos.', 'No borrar ni alterar registros: las correcciones se hacen por anulación autorizada.', 'Cerrar la sesión o cambiar de usuario al terminar el turno.', 'Si se va el internet, seguir trabajando: el sistema guarda todo en el equipo y lo envía cuando vuelve la conexión.', 'Informar de inmediato al supervisor cualquier diferencia o anomalía.']) + '</ol><p><b>5. Funciones y responsabilidades por módulo.</b></p>';
}
function rolSec(m: string): string {
  const d = MAN[m].r;
  return '<div style="break-inside:avoid;margin-bottom:16px"><b style="font-size:15px">Módulo: ' + m + '</b><p style="margin:4px 0"><b>Objetivo.</b> ' + d.o + '</p><p style="margin:4px 0"><b>Cargo responsable.</b> ' + d.cg + '</p><p style="margin:4px 0"><b>Funciones.</b></p><ol style="margin:2px 0;padding-left:20px">' + lis(d.fu) + '</ol><p style="margin:4px 0"><b>Responsabilidades.</b></p><ul style="margin:2px 0;padding-left:20px">' + lis(d.re) + '</ul><p style="margin:4px 0"><b>Controles y reportes de verificación.</b></p><ul style="margin:2px 0;padding-left:20px">' + lis(d.co) + '</ul><p style="margin:4px 0"><b>Prohibiciones.</b></p><ul style="margin:2px 0;padding-left:20px">' + lis(d.pr) + '</ul><p style="margin:4px 0"><b>Coordina con.</b> ' + d.cd + '</p></div>';
}
export const MODULOS_MANUAL = Object.keys(MAN);
/** tipo: ambos | fn | rol ; mod: todos o el nombre de un módulo */
export function manDoc(tipo: string, mod: string): string {
  const ms = mod === 'todos' ? Object.keys(MAN) : [mod]; const hd = '<h3 style="font-size:17px;margin:18px 0 6px">'; const pb = '<div style="break-after:page;page-break-after:always"></div>';
  let h = '<h2 style="font-size:20px;margin:0 0 4px">Manual del sistema – ' + esc(printCtx.empresa.nombre) + '</h2>' + stamp();
  if (tipo !== 'rol') h += hd + 'Manual de funcionamiento y procedimientos</h3>' + (mod === 'todos' ? '<p>Este manual explica, paso a paso y con lenguaje sencillo, cómo se realizan los procedimientos en cada módulo. Cada persona usa solo los módulos asignados a su rol.</p>' : '') +
    ms.map((m) => { const d = MAN[m].f; return '<div style="break-inside:avoid;margin-bottom:16px"><b style="font-size:15px">' + m + '</b><p style="margin:4px 0">' + d[0] + '</p><p class="role" style="margin:0">Lo usan: ' + d[3] + '</p>' + wire(m) + '<ol style="margin:4px 0;padding-left:20px">' + lis(d[1]) + '</ol><p class="role">' + d[2] + '</p></div>'; }).join('');
  if (tipo === 'ambos') h += pb;
  if (tipo !== 'fn') h += hd + 'Manual de funciones y responsabilidades del operador</h3>' + (mod === 'todos' ? rolFront() : '') + ms.map(rolSec).join('') +
    (mod === 'todos' ? '<p><b>6. Supervisión.</b> El supervisor revisa cada día el arqueo de caja; cada semana, los deudores, las mermas y los productos bajo el stock mínimo; y cada mes, los reportes de ventas, compras, accesos y anulaciones. El administrador verifica los respaldos.</p><p><b>7. Control de versiones y aprobación.</b></p><table><tr><th>Versión</th><th>Fecha</th><th>Elaborado por</th><th>Revisado por</th><th>Aprobado por</th></tr><tr><td>1.0</td><td>' + fmtD(hoy()) + '</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></table>' : '') +
    '<div class="firmas"><div><hr>Operador<br>Nombre y firma</div><div><hr>Supervisor<br>Nombre y firma</div></div>';
  return h;
}
