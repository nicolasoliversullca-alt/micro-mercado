import { ROLES, MODS } from './perms';
import { MAN } from './manuals';
import { esc } from './format';
import { printCtx, stamp } from './print';

/* ============================================================
   Manuales por rol: funciones, procedimientos, plataforma y organigrama.
   Roles base del sistema: Administrador, Contador, Supervisor, Promotor, Vendedor de Caja.
   ============================================================ */

export const ROL_NOMBRES = ['Administrador', 'Contador', 'Supervisor', 'Promotor', 'Vendedor de Caja'] as const;
export type RolN = (typeof ROL_NOMBRES)[number];
export const MANUALES = [
  { k: 'fn', t: 'Manual de funciones' },
  { k: 'pr', t: 'Manual de procedimientos' },
  { k: 'pl', t: 'Manual de la plataforma (según el rol)' },
  { k: 'og', t: 'Organigrama de procedimientos' },
] as const;

interface Cargo {
  sigla: string; dep: string; sup: string; obj: string; coord: string;
  fu: string[]; re: string[]; pro: string[]; co: string[]; req: string[];
}
export const CARGOS: Record<RolN, Cargo> = {
  Administrador: {
    sigla: 'ADM', dep: 'Socios / Directorio de la empresa', sup: 'Contador y Supervisor (y, por medio de ellos, a todo el personal)',
    obj: 'Dirigir el negocio y administrar el sistema: decidir quién entra, a qué módulos, con qué precios y con qué controles, y asegurar que la información de todas las sucursales sea confiable.',
    coord: 'Con el Contador para el cierre mensual; con el Supervisor para la operación diaria de cada sucursal.',
    fu: ['Crear, modificar y dar de baja a los usuarios; asignar a cada uno su rol, su sucursal y sus módulos.', 'Autorizar los precios de venta y cualquier cambio de precio.', 'Configurar los datos de la empresa (nombre, logo, colores) y las sucursales (fondo y colores corporativos de cada una).', 'Revisar los reportes de todas las sucursales, juntas o por separado.', 'Descargar el respaldo cada semana, guardarlo fuera del equipo y, si hace falta, restaurarlo.', 'Resolver las diferencias de arqueo o de inventario que el Supervisor no pueda explicar.', 'Aprobar el cierre mensual que presenta el Contador.', 'Revisar cada mes la lista de usuarios, accesos y anulaciones.'],
    re: ['Que cada persona tenga su propio usuario y solo los módulos que su cargo necesita.', 'Que existan respaldos recientes guardados en un lugar seguro.', 'Que los precios y las condiciones con proveedores sean los autorizados.', 'La reserva de la información comercial, financiera y de clientes.'],
    pro: ['Compartir su contraseña o crear usuarios genéricos.', 'Dar acceso total a quien no es administrador.', 'Modificar o borrar registros para ocultar diferencias: toda corrección se hace por anulación con justificación.'],
    co: ['Lista de usuarios y accesos revisada cada mes.', 'Último respaldo verificado cada semana.', 'Reporte de anulaciones del mes, firmado.'],
    req: ['Conoce todos los módulos del sistema.', 'Tiene autoridad para decidir sobre precios, accesos y personal.'],
  },
  Contador: {
    sigla: 'CON', dep: 'Administrador', sup: 'No supervisa personal; revisa la información de todos los módulos',
    obj: 'Cuidar el dinero y los números del negocio: que lo vendido, lo comprado, lo gastado y lo que deben los clientes esté bien registrado, sea verificable y se pueda reportar a tiempo.',
    coord: 'Con el Supervisor para los arqueos y gastos; con el Promotor para las compras y los proveedores; con el Administrador para el cierre mensual.',
    fu: ['Revisar cada día el arqueo de caja de cada Vendedor de Caja y de cada sucursal (efectivo, QR y créditos).', 'Registrar y controlar los gastos que no son compra de productos (luz, agua, alquiler, sueldos, transporte, limpieza) y guardar su comprobante.', 'Cotejar las compras registradas con las facturas y notas de entrega, y revisar los precios pagados a cada proveedor.', 'Dar seguimiento a las deudas de los clientes: revisar el reporte de deudores y coordinar las cobranzas.', 'Revisar las anulaciones de recibos y de gastos y su justificación.', 'Preparar cada mes los reportes de ventas, utilidad bruta, compras, gastos y deudores, y presentarlos al Administrador.', 'Verificar que el efectivo neto en caja (efectivo vendido menos gastos en efectivo) coincida con el dinero contado.'],
    re: ['La exactitud de las cifras que reporta.', 'Que cada gasto tenga categoría, monto, forma de pago y comprobante.', 'Que las diferencias de caja queden explicadas por escrito.', 'La reserva de la información financiera.'],
    pro: ['Vender, cobrar o anular recibos.', 'Cambiar el stock o los precios.', 'Crear usuarios o cambiar accesos.', 'Registrar gastos sin comprobante o sin motivo.'],
    co: ['Arqueo diario revisado y firmado.', 'Reporte mensual de gastos y de utilidad bruta, firmado.', 'Lista de deudores revisada cada semana.'],
    req: ['Conoce de contabilidad básica y control de caja.', 'No tiene a su cargo la venta ni el movimiento de mercadería, para poder controlarlos con independencia.'],
  },
  Supervisor: {
    sigla: 'SUP', dep: 'Administrador', sup: 'Promotor y Vendedor de Caja de su sucursal',
    obj: 'Lograr que la sucursal funcione cada día con orden: que se venda, se cobre, se compre y se cuente bien, y que toda corrección quede autorizada y justificada.',
    coord: 'Con el Contador para el arqueo y los gastos; con el Promotor para compras, inventario y traspasos; con el Administrador para decisiones y excepciones.',
    fu: ['Abrir y cerrar la sucursal y verificar que cada persona trabaje con su propio usuario.', 'Revisar el arqueo de caja al cierre de cada turno y firmarlo junto con el Vendedor de Caja.', 'Anular recibos (con justificación) y anular gastos de caja (con motivo) cuando corresponda.', 'Revisar y firmar las listas de compras antes de que se guarden como definitivas, y comparar los precios con los de otros proveedores.', 'Autorizar los traspasos entre sucursales y verificar la mercadería enviada y recibida.', 'Hacer, junto con el Promotor, el control físico de inventario y revisar las mermas.', 'Atender los reclamos y las garantías pendientes de los clientes.', 'Revisar cada semana deudores, mermas y productos bajo el stock mínimo.', 'Informar al Administrador de cualquier diferencia o irregularidad.'],
    re: ['El orden, la limpieza y la seguridad de la sucursal.', 'Que el dinero físico coincida con el arqueo.', 'Que las anulaciones tengan justificación válida.', 'Que el personal cumpla sus funciones y procedimientos.'],
    pro: ['Anular recibos o gastos sin justificación escrita.', 'Prestar su usuario o dejar su sesión abierta.', 'Cambiar precios sin autorización del Administrador.', 'Aprobar sin revisar lo que firma.'],
    co: ['Arqueo del día firmado.', 'Lista de anulaciones de la semana.', 'Control de inventario físico firmado, al menos una vez al mes.'],
    req: ['Conoce el funcionamiento de todos los módulos de su sucursal.', 'Tiene autoridad para autorizar correcciones.'],
  },
  Promotor: {
    sigla: 'PRO', dep: 'Supervisor', sup: 'No supervisa personal',
    obj: 'Cuidar los productos de punta a punta: que el catálogo esté completo y correcto, que la mercadería se compre y se reciba bien, que se exhiba y se promocione, y que las existencias del sistema coincidan con las reales.',
    coord: 'Con el Supervisor para compras, conteos y traspasos; con el Vendedor de Caja para avisar de productos nuevos, ofertas y faltantes; con el Contador para facturas y proveedores.',
    fu: ['Mantener el catálogo: registrar cada producto con código, descripción, tamaño, precio autorizado y stock mínimo.', 'Imprimir y colocar las etiquetas con código de barras.', 'Exhibir y promocionar los productos, y avisar al Vendedor de Caja de los productos nuevos o en oferta.', 'Registrar y mantener los datos de los proveedores (contacto, notas de entrega y de pago).', 'Recibir la mercadería, verificarla contra la factura y registrar la compra el mismo día, con el proveedor y el monto real pagado.', 'Comparar el precio pagado con el de compras anteriores y avisar al Supervisor si subió.', 'Registrar el mismo día toda merma, pérdida, vencimiento o daño, con su motivo.', 'Hacer los conteos físicos en las fechas programadas y explicar las diferencias.', 'Preparar los traspasos hacia otra sucursal y recibir los que llegan, verificando lo recibido.'],
    re: ['La exactitud del catálogo (sin códigos repetidos y con precios autorizados).', 'Que lo registrado en compras coincida con lo recibido y lo pagado.', 'La exactitud del conteo físico.', 'Que ninguna mercadería salga sin registro.'],
    pro: ['Cambiar precios sin autorización.', 'Registrar compras sin factura o nota de entrega.', 'Retirar mercadería sin registrarla.', 'Ajustar cifras para ocultar diferencias.'],
    co: ['Lista de compras del día, firmada por el Supervisor.', 'Control físico mensual.', 'Reporte de mermas y de productos bajo el stock mínimo, cada semana.'],
    req: ['Conoce los productos y a los proveedores.', 'Es ordenado y cuidadoso con los números.'],
  },
  'Vendedor de Caja': {
    sigla: 'VDC', dep: 'Supervisor', sup: 'No supervisa personal',
    obj: 'Atender bien al cliente y registrar cada venta y cada cobro con exactitud, de modo que el dinero de su caja siempre cuadre con el sistema.',
    coord: 'Con el Supervisor para anulaciones, reclamos y cierre de turno; con el Promotor para consultar productos y existencias.',
    fu: ['Atender al cliente y registrar en el sistema todos los productos que entrega.', 'Cobrar en efectivo, QR o crédito y entregar el cambio exacto.', 'Verificar el nombre del cliente antes de vender a crédito y no sobrepasar su crédito disponible.', 'Registrar el cobro de abonos de los clientes con deuda.', 'Registrar las garantías y actualizar su estado hasta la entrega.', 'Entregar el recibo cuando el cliente lo pida.', 'Al cerrar su turno, imprimir el arqueo, contar el dinero y firmarlo junto con el Supervisor.', 'Pedir al Supervisor la anulación de cualquier recibo mal hecho.'],
    re: ['Que el producto cobrado sea el que se entrega.', 'Que el dinero de su caja coincida con el arqueo.', 'Que nadie más use su usuario ni su contraseña.', 'El estado correcto de cada garantía.'],
    pro: ['Vender sin registrar la venta.', 'Vender a crédito a un cliente no registrado o sin saldo disponible.', 'Borrar o alterar recibos.', 'Compartir su usuario o contraseña.'],
    co: ['Arqueo del turno firmado por el Supervisor.', 'Lista de garantías del día.'],
    req: ['Trato amable y honestidad con el dinero.', 'Sabe usar el Punto de venta y el lector de códigos.'],
  },
};

/* ------------------------------------------------------------
   Procedimientos. Cada paso: [rol, texto completo, texto corto para el diagrama]
------------------------------------------------------------ */
type Paso = [RolN, string, string];
export interface Proc { id: string; n: string; obj: string; frec: string; modulo: string; reg: string; pasos: Paso[] }
const A: RolN = 'Administrador', C: RolN = 'Contador', S: RolN = 'Supervisor', P: RolN = 'Promotor', V: RolN = 'Vendedor de Caja';

export const PROCS: Proc[] = [
  { id: 'P01', n: 'Ingreso al sistema y cambio de turno', obj: 'Que cada operación quede a nombre de la persona que la hizo.', frec: 'Cada vez que una persona empieza o termina su turno', modulo: 'Cambiar usuario',
    reg: 'Usuario con el que se hizo cada operación (queda en el sistema).',
    pasos: [[V, 'Al empezar su turno entra con su propio correo y contraseña. Nunca usa la sesión de otra persona.', 'Entra con su usuario'], [S, 'Verifica que cada persona trabaje con su usuario y que la sucursal que se ve en el encabezado sea la correcta.', 'Verifica usuarios y sucursal'], [V, 'Al terminar, cierra su sesión o cambia de usuario.', 'Cierra su sesión']] },
  { id: 'P02', n: 'Venta al contado (efectivo o QR)', obj: 'Vender y cobrar con exactitud, dejando constancia de cada venta.', frec: 'En cada venta', modulo: 'Punto de venta',
    reg: 'Recibo con número, productos, forma de pago y usuario.',
    pasos: [[V, 'Escribe o escanea el código de cada producto y revisa las cantidades y el total a cobrar.', 'Registra los productos'], [V, 'Registra cuánto paga el cliente en Efectivo y/o QR (puede combinar). Con QR, confirma que el pago llegó a la cuenta QR de la sucursal antes de entregar.', 'Registra el pago'], [V, 'Pulsa Cobrar, entrega el cambio exacto y el producto.', 'Cobra y entrega'], [V, 'Imprime el recibo si el cliente lo pide.', 'Entrega el recibo']] },
  { id: 'P03', n: 'Venta a crédito y cobro de abonos', obj: 'Dar crédito solo a clientes conocidos y registrar cada pago que hacen.', frec: 'Cuando un cliente compra a crédito o paga su deuda', modulo: 'Punto de venta y Clientes',
    reg: 'Saldo y movimientos de cada cliente.',
    pasos: [[V, 'Escribe el código del cliente y confirma con él que el nombre que aparece es el suyo.', 'Identifica al cliente'], [V, 'Revisa la deuda y lo que puede sacar. Si no alcanza, no vende a crédito y pide al Supervisor.', 'Revisa su crédito'], [S, 'Si hay que aumentar el crédito, revisa el historial del cliente y lo autoriza o no.', 'Autoriza aumento'], [V, 'Cobra la venta a crédito. Cuando el cliente paga, registra el abono en el módulo Clientes.', 'Cobra / registra abono'], [C, 'Cada semana revisa el reporte de deudores y coordina las cobranzas pendientes.', 'Revisa deudores']] },
  { id: 'P04', n: 'Registro de garantía', obj: 'Que ningún producto en garantía se pierda ni se entregue a quien no corresponde.', frec: 'Cada vez que un cliente deja un producto en garantía', modulo: 'Punto de venta > Garantía',
    reg: 'Garantía con nombre, celular, detalle y estado.',
    pasos: [[V, 'Registra el nombre, el celular y el detalle del producto, y guarda la garantía.', 'Registra la garantía'], [P, 'Revisa el producto y, si hace falta, lo coordina con el proveedor.', 'Revisa el producto'], [V, 'Cuando el cliente recoge su producto, cambia el estado a Entregado y guarda.', 'Entrega y cierra'], [S, 'Revisa cada día la lista de garantías pendientes.', 'Revisa pendientes']] },
  { id: 'P05', n: 'Anulación de un recibo', obj: 'Corregir errores sin borrar nada y sin perder el rastro.', frec: 'Solo cuando hay un error comprobado', modulo: 'Configuración > Anulación de recibos',
    reg: 'Anulación con justificación, usuario y fecha; el stock vuelve al inventario.',
    pasos: [[V, 'Avisa al Supervisor el número de recibo y el motivo del error. No borra nada.', 'Pide la anulación'], [S, 'Verifica el error, elige la justificación y anula el recibo. El stock vuelve al inventario y el recibo sale del arqueo.', 'Anula con justificación'], [C, 'Revisa cada semana la lista de anulaciones y su justificación.', 'Revisa anulaciones'], [A, 'Revisa cada mes el total de anulaciones por usuario.', 'Revisa por usuario']] },
  { id: 'P06', n: 'Arqueo y cierre de caja', obj: 'Comprobar que el dinero contado coincide con lo que dice el sistema.', frec: 'Al cerrar cada turno', modulo: 'Reportes > Arqueo de caja',
    reg: 'Arqueo firmado por el Vendedor de Caja y el Supervisor.',
    pasos: [[V, 'Imprime el arqueo del día de su usuario y cuenta el efectivo.', 'Imprime y cuenta'], [S, 'Cuenta junto con el Vendedor de Caja, compara con el arqueo y firma. Los QR se comparan con el extracto de la cuenta QR de la sucursal.', 'Cuenta y firma'], [S, 'Deposita o guarda el efectivo según lo definido y anota cualquier diferencia por escrito.', 'Guarda el dinero'], [C, 'Al día siguiente revisa el arqueo, los gastos en efectivo y el efectivo neto.', 'Revisa el arqueo'], [A, 'Resuelve las diferencias que no se pudieron explicar.', 'Resuelve diferencias']] },
  { id: 'P07', n: 'Alta de producto y cambio de precio', obj: 'Un catálogo sin duplicados y con precios autorizados.', frec: 'Cuando llega un producto nuevo o cambia un precio', modulo: 'Productos',
    reg: 'Producto con código único, descripción, tamaño, precio y stock mínimo.',
    pasos: [[P, 'Propone el producto nuevo o el cambio de precio, con su costo de compra.', 'Propone producto o precio'], [A, 'Autoriza el precio de venta.', 'Autoriza el precio'], [P, 'Registra el producto (código, descripción, tamaño, precio, stock mínimo, código de barras del envoltorio e imagen) y lo guarda.', 'Registra el producto'], [P, 'Imprime las etiquetas y las coloca. Avisa al Vendedor de Caja.', 'Etiqueta y avisa'], [S, 'Revisa que el precio de la etiqueta sea el autorizado.', 'Verifica el precio']] },
  { id: 'P08', n: 'Compra de mercadería y comparación de precios', obj: 'Registrar lo que realmente se compró y a qué precio, y cuidar el costo.', frec: 'Cada vez que llega mercadería', modulo: 'Compras',
    reg: 'Compra con fecha, proveedor, cantidades y montos; costo promedio y último costo actualizados.',
    pasos: [[P, 'Recibe la mercadería y la verifica contra la factura o nota de entrega (cantidades y estado).', 'Recibe y verifica'], [P, 'En Compras escribe el código y el producto, la cantidad, el monto pagado y el proveedor. Mira el punto de color: rojo si pagó más que la vez anterior, verde si pagó menos, blanco si igual.', 'Registra la compra'], [P, 'Imprime la lista de compras y la entrega con la factura.', 'Imprime la lista'], [S, 'Revisa la lista contra la factura, firma y pregunta por los precios que subieron (punto rojo).', 'Revisa y firma'], [C, 'Archiva la factura, cotejándola con la compra, y programa el pago al proveedor.', 'Coteja y programa pago']] },
  { id: 'P09', n: 'Registro de proveedores', obj: 'Tener los datos de cada proveedor y su historial de compras a mano.', frec: 'Cuando se trabaja con un proveedor nuevo o cambian sus datos', modulo: 'Proveedores',
    reg: 'Proveedor con datos básicos y su historial de compras.',
    pasos: [[P, 'Registra el nombre, teléfono, correo, dirección y notas (días de entrega, condiciones de pago).', 'Registra al proveedor'], [S, 'Revisa que los datos estén completos.', 'Revisa los datos'], [C, 'Consulta el historial de compras de cada proveedor para controlar lo pagado.', 'Consulta el historial']] },
  { id: 'P10', n: 'Registro de gastos de caja', obj: 'Controlar todo lo que sale de la caja y que no es compra de productos.', frec: 'El mismo día de cada gasto', modulo: 'Caja',
    reg: 'Gasto con categoría, descripción, monto, forma de pago, comprobante y usuario.',
    pasos: [[S, 'Autoriza el gasto y pide el comprobante o la factura.', 'Autoriza el gasto'], [C, 'Registra el gasto: categoría, en qué se gastó, monto y forma de pago (efectivo, QR o transferencia), con el número de comprobante.', 'Registra el gasto'], [C, 'Si hubo un error, anula el gasto con su motivo (no se borra).', 'Anula si hay error'], [A, 'Revisa cada mes el reporte de gastos.', 'Revisa el reporte']] },
  { id: 'P11', n: 'Merma y control de inventario físico', obj: 'Que el stock del sistema sea igual al stock real.', frec: 'La merma el mismo día; el conteo, al menos una vez al mes', modulo: 'Inventario',
    reg: 'Mermas con motivo; control físico con diferencias y observaciones.',
    pasos: [[P, 'Registra el mismo día cualquier merma, pérdida, vencimiento o daño, con su motivo.', 'Registra mermas'], [P, 'En la fecha del conteo imprime la hoja en blanco y cuenta cada producto sin mirar el stock del sistema.', 'Cuenta los productos'], [S, 'Está presente en el conteo y revisa las diferencias.', 'Acompaña el conteo'], [P, 'Escribe lo contado, anota una observación en cada diferencia y guarda el control.', 'Guarda el control'], [S, 'Firma el control y lo entrega al Administrador.', 'Firma y entrega'], [A, 'Decide sobre las diferencias importantes.', 'Decide diferencias']] },
  { id: 'P12', n: 'Traspaso de mercadería entre sucursales', obj: 'Mover mercadería entre sucursales dejando constancia en las dos, con el costo de la última compra.', frec: 'Cada vez que una sucursal pasa mercadería a otra', modulo: 'Inventario > Traspasos',
    reg: 'Traspaso con número, sucursal de origen y destino, productos, cantidades y costo.',
    pasos: [[P, 'En la sucursal de origen elige el destino, agrega los productos y las cantidades, y revisa el costo de última compra.', 'Prepara el traspaso'], [S, 'Autoriza el traspaso y pulsa Hacer el traspaso. El stock sale de origen y entra en destino al instante.', 'Autoriza y ejecuta'], [P, 'Imprime la hoja del traspaso y la entrega con la mercadería.', 'Imprime y entrega'], [P, 'En la sucursal de destino, verifica lo recibido contra la hoja.', 'Verifica lo recibido'], [S, 'Firma la recepción y comunica cualquier diferencia al Administrador.', 'Firma la recepción']] },
  { id: 'P13', n: 'Alta, cambio y baja de usuarios', obj: 'Que solo entren al sistema las personas autorizadas y solo a lo que necesitan.', frec: 'Cuando alguien ingresa, cambia de cargo o se retira', modulo: 'Configuración > Usuarios',
    reg: 'Usuario con rol, sucursal y módulos asignados.',
    pasos: [[S, 'Pide por escrito el usuario nuevo, el cambio de cargo o la baja, indicando el rol.', 'Solicita el cambio'], [A, 'Crea el usuario o lo modifica: sucursal, correo, rol (el sistema marca los módulos), contraseña de 6 caracteres con letras y números.', 'Crea o modifica'], [V, 'La persona entra y cambia su contraseña si lo desea. La baja se hace desmarcando Usuario activo.', 'Prueba su acceso'], [A, 'Revisa cada mes la lista de usuarios y accesos.', 'Revisión mensual']] },
  { id: 'P14', n: 'Respaldo del sistema', obj: 'No perder la información del negocio.', frec: 'Cada semana', modulo: 'Configuración > Respaldo y sin internet',
    reg: 'Archivo de respaldo con fecha, guardado fuera del equipo.',
    pasos: [[A, 'Descarga el respaldo y lo guarda en una carpeta y en un lugar seguro fuera del equipo (nube o memoria externa).', 'Descarga el respaldo'], [C, 'Verifica que el último respaldo sea de esta semana.', 'Verifica la fecha'], [A, 'Si hay un problema grave, restaura el respaldo más reciente.', 'Restaura si hace falta']] },
  { id: 'P15', n: 'Cierre mensual y reportes', obj: 'Conocer cómo le fue al negocio y decidir con datos.', frec: 'Cada mes', modulo: 'Reportes',
    reg: 'Reportes mensuales firmados.',
    pasos: [[S, 'Entrega los arqueos, anulaciones y controles firmados del mes.', 'Entrega documentos'], [C, 'Prepara los reportes: ventas del mes, utilidad bruta, compras, gastos de caja y deudores de cada sucursal.', 'Prepara reportes'], [C, 'Verifica las cifras con las facturas, los comprobantes y los extractos de las cuentas.', 'Verifica las cifras'], [A, 'Revisa los reportes, decide y los archiva firmados.', 'Revisa y archiva']] },
];

/* ------------------------------------------------------------
   Utilidades de formato
------------------------------------------------------------ */
const hd = (t: string, n = 3) => '<h' + n + ' style="font-size:' + (n === 3 ? 17 : 15) + 'px;margin:16px 0 6px">' + t + '</h' + n + '>';
const lis = (a: string[], ol = false) => '<' + (ol ? 'ol' : 'ul') + ' style="margin:4px 0 8px;padding-left:22px">' + a.map((x) => '<li style="margin:2px 0">' + esc(x) + '</li>').join('') + '</' + (ol ? 'ol' : 'ul') + '>';
const pb = '<div style="break-after:page;page-break-after:always"></div>';
const rolMods = (r: string) => ROLES.find((x) => x.r === r)?.mods || [];
const modsDe = (r: string) => MODS.filter((m) => rolMods(r).some((k) => k === m || k.startsWith(m + '>')));
const tbl = (head: string[], rows: string[][]) => '<div class="wrap"><table><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</table></div>';
const portada = (titulo: string, sub: string) =>
  '<div style="border:2px solid currentColor;border-radius:10px;padding:18px;margin:6px 0 14px;break-inside:avoid"><div style="font-size:12px;opacity:.7;text-transform:uppercase;letter-spacing:.06em">' + esc(printCtx.empresa.nombre) + '</div><div style="font-size:24px;font-weight:800;margin:4px 0">' + titulo + '</div><div style="font-size:14px">' + sub + '</div></div>';
const firmas = (a: string, b: string) => '<div class="firmas"><div><hr>' + a + '<br>Nombre y firma</div><div><hr>' + b + '<br>Nombre y firma</div></div>';

/* ------------------------------------------------------------
   Organigrama (estructura) y diagramas de procedimientos en SVG
------------------------------------------------------------ */
const SVGW = 720;
function caja(x: number, y: number, w: number, h: number, t1: string, t2: string, on: boolean): string {
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8" fill="' + (on ? 'currentColor' : 'none') + '" fill-opacity="' + (on ? '.14' : '0') + '" stroke="currentColor" stroke-width="' + (on ? 2.4 : 1.4) + '"/>' +
    '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 - 2) + '" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">' + esc(t1) + '</text>' +
    '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 14) + '" text-anchor="middle" font-size="10.5" fill="currentColor" opacity=".75">' + esc(t2) + '</text>';
}
export function organigramaEstructura(sel: string[]): string {
  const on = (r: string) => !sel.length || sel.includes(r);
  const L = (x1: number, y1: number, x2: number, y2: number) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="currentColor" stroke-width="1.6"/>';
  const w = 170, h = 52;
  return '<svg viewBox="0 0 ' + SVGW + ' 340" style="width:100%;max-width:' + SVGW + 'px;display:block;margin:8px auto;color:var(--ink)" role="img" aria-label="Organigrama de cargos">' +
    caja(275, 8, w, h, 'Socios / Directorio', 'Dueños del negocio', false) + L(360, 60, 360, 86) +
    caja(275, 86, w, h, 'Administrador', 'Dirige y administra', on('Administrador')) +
    L(360, 138, 360, 162) + L(145, 162, 560, 162) + L(145, 162, 145, 186) + L(560, 162, 560, 186) +
    caja(60, 186, w, h, 'Contador', 'Caja, compras y gastos', on('Contador')) +
    caja(475, 186, w, h, 'Supervisor', 'Dirige la sucursal', on('Supervisor')) +
    L(560, 238, 560, 264) + L(445, 264, 635, 264) + L(445, 264, 445, 282) + L(635, 264, 635, 282) +
    caja(360, 282, w, 50, 'Promotor', 'Productos, compras, stock', on('Promotor')) +
    caja(550, 282, w, 50, 'Vendedor de Caja', 'Ventas y cobros', on('Vendedor de Caja')) +
    '<text x="352" y="216" text-anchor="middle" font-size="10" fill="currentColor" opacity=".75">revisa todas las sucursales</text>' +
    '</svg>';
}
function partir(t: string, n: number): string[] {
  const w = t.split(' '); const o: string[] = []; let c = '';
  w.forEach((x) => { if ((c + ' ' + x).trim().length > n) { o.push(c.trim()); c = x; } else c = (c + ' ' + x).trim(); });
  if (c) o.push(c); return o;
}
/** Diagrama de carriles: una fila por rol y los pasos de izquierda a derecha. */
export function diagramaProc(p: Proc): string {
  const n = p.pasos.length; const lw = 118, laneH = 78, bw = 112, bh = 52; const cw = Math.max(122, Math.floor((SVGW - lw - 8) / n));
  const W = Math.max(SVGW, lw + n * cw + 8); const H = ROL_NOMBRES.length * laneH + 8;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;max-width:' + W + 'px;display:block;margin:6px auto 10px;color:var(--ink);break-inside:avoid" role="img" aria-label="Diagrama del procedimiento ' + esc(p.n) + '">';
  ROL_NOMBRES.forEach((r, i) => {
    const y = 4 + i * laneH;
    s += '<rect x="2" y="' + y + '" width="' + (W - 4) + '" height="' + laneH + '" fill="currentColor" fill-opacity="' + (i % 2 ? '.04' : '.0') + '" stroke="currentColor" stroke-opacity=".35"/>' +
      '<text x="' + (lw / 2) + '" y="' + (y + laneH / 2 + 4) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">' + esc(r) + '</text>';
  });
  const pos = p.pasos.map((ps, k) => { const li = ROL_NOMBRES.indexOf(ps[0]); return { x: lw + k * cw + (cw - bw) / 2, y: 4 + li * laneH + (laneH - bh) / 2 }; });
  s += '<defs><marker id="fl' + p.id + '" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="currentColor"/></marker></defs>';
  for (let k = 0; k < n - 1; k++) {
    const a = pos[k], b = pos[k + 1]; const x1 = a.x + bw, y1 = a.y + bh / 2, x2 = b.x, y2 = b.y + bh / 2; const mx = (x1 + x2) / 2;
    s += '<path d="M' + x1 + ',' + y1 + ' L' + mx + ',' + y1 + ' L' + mx + ',' + y2 + ' L' + (x2 - 1) + ',' + y2 + '" fill="none" stroke="currentColor" stroke-width="1.5" marker-end="url(#fl' + p.id + ')"/>';
  }
  p.pasos.forEach((ps, k) => {
    const q = pos[k]; const ls = partir(ps[2], 17).slice(0, 3);
    s += '<rect x="' + q.x + '" y="' + q.y + '" width="' + bw + '" height="' + bh + '" rx="7" fill="var(--bg, #fff)" stroke="currentColor" stroke-width="1.6"/>' +
      '<circle cx="' + q.x + '" cy="' + q.y + '" r="9" fill="currentColor"/><text x="' + q.x + '" y="' + (q.y + 3.5) + '" text-anchor="middle" font-size="10" font-weight="700" fill="var(--bg, #fff)">' + (k + 1) + '</text>';
    ls.forEach((l, j) => { s += '<text x="' + (q.x + bw / 2) + '" y="' + (q.y + bh / 2 + 4 + (j - (ls.length - 1) / 2) * 12.5) + '" text-anchor="middle" font-size="10.5" fill="currentColor">' + esc(l) + '</text>'; });
  });
  return s + '</svg>';
}

/* ------------------------------------------------------------
   Manuales
------------------------------------------------------------ */
const rolesSel = (sel: string[]) => (sel.length ? ROL_NOMBRES.filter((r) => sel.includes(r)) : [...ROL_NOMBRES]);
const procsDe = (sel: string[]) => (sel.length ? PROCS.filter((p) => p.pasos.some((s) => sel.includes(s[0]))) : PROCS);

function matrizResp(sel: string[]): string {
  const rs = rolesSel(sel);
  return tbl(['Procedimiento', ...rs.map((r) => esc(r))], procsDe(sel).map((p) => {
    const first = p.pasos[0][0];
    return ['<strong>' + p.id + '</strong> ' + esc(p.n), ...rs.map((r) => (p.pasos.some((s) => s[0] === r) ? (r === first ? '<strong>Inicia</strong>' : 'Participa') : '–'))];
  }));
}

export function manualFunciones(sel: string[]): string {
  const rs = rolesSel(sel);
  let h = portada('Manual de funciones', 'Funciones, responsabilidades, controles y prohibiciones de cada cargo') + stamp();
  h += hd('1. Objetivo y alcance') + '<p>Este manual define con claridad qué hace, de qué responde y qué no puede hacer cada persona que usa el sistema, para que la sucursal trabaje con orden, transparencia y seguridad. Se aplica a todas las sucursales y a todo el personal.</p>';
  h += hd('2. Cargos del sistema') + tbl(['Cargo', 'Depende de', 'Resumen'], ROL_NOMBRES.map((r) => ['<strong>' + esc(r) + '</strong>', esc(CARGOS[r].dep), esc(ROLES.find((x) => x.r === r)?.d || '')]));
  h += hd('3. Estructura de la empresa') + organigramaEstructura(sel);
  h += hd('4. Normas generales para todos');
  h += lis(['Cada persona usa solo su usuario y no comparte la contraseña.', 'Cada operación se registra en el momento en que ocurre, con datos verdaderos.', 'No se borra ni se altera nada: las correcciones se hacen por anulación autorizada y justificada.', 'Se cierra la sesión al terminar el turno o al alejarse del equipo.', 'Cualquier diferencia de dinero o de mercadería se informa el mismo día al Supervisor.']);
  h += pb;
  rs.forEach((r, i) => {
    const c = CARGOS[r];
    h += '<div style="margin-bottom:14px">' + hd('5.' + (i + 1) + ' ' + esc(r) + ' <span style="font-weight:400;font-size:12px">(' + c.sigla + ')</span>') +
      tbl(['Depende de', 'Supervisa a', 'Se coordina con'], [[esc(c.dep), esc(c.sup), esc(c.coord)]]) +
      '<p><strong>Objetivo del cargo.</strong> ' + esc(c.obj) + '</p><p><strong>Módulos a los que accede:</strong> ' + modsDe(r).map(esc).join(', ') + '.</p>' +
      '<p style="margin:6px 0 2px"><strong>Funciones</strong></p>' + lis(c.fu) + '<p style="margin:6px 0 2px"><strong>Responsabilidades</strong></p>' + lis(c.re) +
      '<p style="margin:6px 0 2px"><strong>Lo que NO debe hacer</strong></p>' + lis(c.pro) + '<p style="margin:6px 0 2px"><strong>Controles</strong></p>' + lis(c.co) + '<p style="margin:6px 0 2px"><strong>Perfil del cargo</strong></p>' + lis(c.req) + firmas(esc(r), 'Administrador') + '</div>' + (i < rs.length - 1 ? pb : '');
  });
  return h;
}

export function manualProcedimientos(sel: string[]): string {
  const ps = procsDe(sel);
  let h = portada('Manual de procedimientos', 'Cómo se hace cada tarea del negocio, paso a paso y quién responde de cada paso') + stamp();
  h += hd('1. Objetivo') + '<p>Que todas las tareas se hagan siempre de la misma manera, con los controles necesarios, sin importar quién las haga.</p>';
  h += hd('2. Quién participa en cada procedimiento') + matrizResp(sel);
  h += hd('3. Procedimientos');
  ps.forEach((p) => {
    h += '<div style="break-inside:avoid;margin-bottom:14px"><strong style="font-size:15px">' + p.id + ' · ' + esc(p.n) + '</strong>' +
      '<p style="margin:3px 0"><strong>Objetivo:</strong> ' + esc(p.obj) + ' <strong>Cuándo:</strong> ' + esc(p.frec) + '. <strong>Módulo:</strong> ' + esc(p.modulo) + '.</p>' +
      '<div class="wrap"><table><tr><th class="n">N°</th><th>Responsable</th><th>Qué hace</th></tr>' + p.pasos.map((s, k) => '<tr><td class="n">' + (k + 1) + '</td><td><strong>' + esc(s[0]) + '</strong></td><td>' + esc(s[1]) + '</td></tr>').join('') + '</table></div>' +
      '<p class="role" style="margin:3px 0"><strong>Registro / control:</strong> ' + esc(p.reg) + '</p></div>';
  });
  return h + firmas('Elaborado por', 'Aprobado por el Administrador');
}

export function manualPlataforma(sel: string[]): string {
  const rs = rolesSel(sel);
  let h = portada('Manual de la plataforma', 'Cómo usar el sistema según el rol de cada persona') + stamp();
  h += hd('1. Cómo entrar y qué se ve') + lis(['Abre el sistema en el celular o en la computadora. Pulsa Cambiar usuario, escribe tu correo y tu contraseña y pulsa Ingresar.', 'En el encabezado se ve la sucursal donde trabajas. Cada sucursal tiene su propio stock, caja, clientes y reportes. Solo el Administrador puede cambiar de sucursal.', 'En el Inicio solo aparecen los módulos de tu rol. Si necesitas otro, pídelo al Administrador.', 'Todo lo que registres queda a tu nombre, con fecha y hora.', 'Al terminar tu turno, cierra tu sesión.'], true);
  h += hd('2. Qué módulos usa cada rol');
  h += '<div class="wrap"><table><tr><th>Rol</th>' + MODS.map((m) => '<th class="n">' + esc(m) + '</th>').join('') + '</tr>' + ROLES.filter((r) => ROL_NOMBRES.includes(r.r as RolN)).map((r) => '<tr><td><strong>' + esc(r.r) + '</strong></td>' + MODS.map((m) => '<td class="n">' + (r.mods.some((k) => k === m || k.startsWith(m + '>')) ? '✔' : '–') + '</td>').join('') + '</tr>').join('') + '</table></div>';
  h += pb;
  rs.forEach((r, i) => {
    h += hd('3.' + (i + 1) + ' Guía para: ' + esc(r)) + '<p>' + esc(ROLES.find((x) => x.r === r)?.d || '') + '</p>';
    modsDe(r).forEach((m) => {
      const d = MAN[m]?.f; if (!d) return;
      const subs = rolMods(r).filter((k) => k.startsWith(m + '>')).map((k) => k.slice(m.length + 1));
      h += '<div style="break-inside:avoid;margin-bottom:12px"><strong style="font-size:15px">' + esc(m) + '</strong><p style="margin:3px 0">' + d[0] + '</p>' +
        (subs.length ? '<p class="role" style="margin:0">Tienes habilitado: ' + subs.map(esc).join(', ') + '.</p>' : '') +
        '<ol style="margin:4px 0 4px;padding-left:22px">' + (d[1] as string[]).map((x) => '<li style="margin:2px 0">' + x + '</li>').join('') + '</ol><p class="role" style="margin:0">' + d[2] + '</p></div>';
    });
    if (i < rs.length - 1) h += pb;
  });
  return h;
}

export function manualOrganigrama(sel: string[]): string {
  const ps = procsDe(sel);
  let h = portada('Organigrama de procedimientos', 'Quién hace qué y en qué orden: estructura de cargos y diagramas por carriles') + stamp();
  h += hd('1. Organigrama de cargos') + organigramaEstructura(sel) + '<p class="role">' + (sel.length ? 'Resaltados: ' + sel.map(esc).join(', ') + '.' : 'La línea del Contador va directa al Administrador: revisa la información de todas las sucursales con independencia de la operación.') + '</p>';
  h += hd('2. Mapa de responsabilidades') + matrizResp(sel);
  h += pb + hd('3. Diagramas de procedimientos') + '<p class="role">Cada fila es un cargo. Los números indican el orden de los pasos y las flechas, quién entrega a quién.</p>';
  ps.forEach((p) => { h += '<div style="break-inside:avoid;margin-bottom:10px"><strong style="font-size:14px">' + p.id + ' · ' + esc(p.n) + '</strong>' + diagramaProc(p) + '</div>'; });
  return h;
}

/** Arma el documento: manuales elegidos (en orden) para los roles elegidos (vacío = todos). */
export function manualesDoc(manuales: string[], roles: string[]): string {
  const f: Record<string, (s: string[]) => string> = { fn: manualFunciones, pr: manualProcedimientos, pl: manualPlataforma, og: manualOrganigrama };
  const ks = MANUALES.map((m) => m.k as string).filter((k) => manuales.includes(k));
  const sel = roles.length === ROL_NOMBRES.length ? [] : roles;
  return ks.map((k) => f[k](sel)).join(pb);
}
