-- =====================================================================
--  MICROMERCADO  ·  SCRIPT ÚNICO DE BASE DE DATOS (Supabase)
--  Cómo usarlo: 1) Cambia SOLO los dos valores marcados abajo.
--               2) Copia TODO este archivo.
--               3) Supabase > SQL Editor > New query > pega > Run.
--  Es seguro ejecutarlo más de una vez (no borra tus datos).
-- =====================================================================

-- >>>>>>>>>>>>>>>>  CAMBIA SOLO ESTAS DOS LÍNEAS  <<<<<<<<<<<<<<<<<<<<
create table if not exists public._instalacion (k text primary key, v text);
insert into public._instalacion (k, v) values
  ('admin_correo', 'admin@tuempresa.com'),   -- <-- tu correo de administrador
  ('admin_clave',  'Admin1')                 -- <-- tu contraseña: 6 caracteres, con letras y números
on conflict (k) do update set v = excluded.v;
-- >>>>>>>>>>>>>>>>  NO TOQUES NADA MÁS ABAJO  <<<<<<<<<<<<<<<<<<<<<<<<

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------
create table if not exists public.empresa (
  id int primary key default 1 check (id = 1),
  nombre text not null default 'Micromercado',
  slogan text not null default '',
  logo_url text not null default '',
  fondo_url text not null default '',
  colores jsonb not null default '["#1f7a4d","#c9def8"]'::jsonb,
  actualizado_en timestamptz not null default now()
);
insert into public.empresa (id) values (1) on conflict (id) do nothing;

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  correo text not null unique,
  nombre text not null default '',
  rol text not null default 'Personalizado',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create table if not exists public.perfil_accesos (
  perfil_id uuid not null references public.perfiles(id) on delete cascade,
  clave text not null,
  primary key (perfil_id, clave)
);
create table if not exists public.roles_plantilla (
  rol text primary key,
  descripcion text not null default '',
  claves text[] not null default '{}'
);

create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  codigo_barras text unique,
  descripcion text not null,
  tamano text not null default '',
  precio_venta numeric(12,2) not null check (precio_venta > 0),
  stock_minimo int not null default 5 check (stock_minimo >= 0),
  imagen_url text not null default '',
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create table if not exists public.movimientos_inventario (
  id bigint generated always as identity primary key,
  producto_id uuid not null references public.productos(id),
  fecha_hora timestamptz not null default now(),
  tipo text not null check (tipo in ('inicial','venta','compra','merma','anulacion','ajuste','traspaso_salida','traspaso_entrada')),
  cantidad int not null,
  stock_resultante int not null,
  referencia text not null default '',
  usuario_id uuid
);

create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  celular text not null default '',
  celular_referencia text not null default '',
  monto_maximo numeric(12,2) not null default 0 check (monto_maximo >= 0),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create sequence if not exists public.recibo_numero_seq start 1001;
create table if not exists public.recibos (
  id uuid primary key default gen_random_uuid(),
  id_app uuid unique,
  numero int not null unique default nextval('public.recibo_numero_seq'),
  fecha_hora timestamptz not null default now(),
  usuario_id uuid,
  cliente_id uuid references public.clientes(id),
  total numeric(12,2) not null,
  cambio_entregado numeric(12,2) not null default 0,
  estado text not null default 'vigente' check (estado in ('vigente','anulado'))
);
create table if not exists public.recibo_items (
  id bigint generated always as identity primary key,
  recibo_id uuid not null references public.recibos(id) on delete cascade,
  producto_id uuid not null references public.productos(id),
  descripcion text not null,
  cantidad int not null check (cantidad > 0),
  precio_unitario numeric(12,2) not null,
  costo_unitario numeric(14,4) not null default 0
);
create table if not exists public.recibo_pagos (
  id bigint generated always as identity primary key,
  recibo_id uuid not null references public.recibos(id) on delete cascade,
  metodo text not null check (metodo in ('efectivo','qr','credito')),
  monto numeric(12,2) not null
);
create table if not exists public.cliente_movimientos (
  id bigint generated always as identity primary key,
  id_app uuid unique,
  cliente_id uuid not null references public.clientes(id),
  fecha_hora timestamptz not null default now(),
  tipo text not null check (tipo in ('credito','abono')),
  recibo_id uuid references public.recibos(id),
  monto numeric(12,2) not null check (monto > 0),
  usuario_id uuid
);

create table if not exists public.compras (
  id uuid primary key default gen_random_uuid(),
  id_app uuid unique,
  fecha_hora timestamptz not null default now(),
  comprador_id uuid,
  total numeric(12,2) not null
);
create table if not exists public.compra_items (
  id bigint generated always as identity primary key,
  compra_id uuid not null references public.compras(id) on delete cascade,
  producto_id uuid not null references public.productos(id),
  cantidad int not null check (cantidad > 0),
  monto_total numeric(12,2) not null check (monto_total > 0)
);

alter table public.compra_items add column if not exists proveedor text default '';

-- Proveedores (datos comunes a todas las sucursales)
create table if not exists public.proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  contacto text not null default '',
  celular text not null default '',
  correo text not null default '',
  nit text not null default '',
  direccion text not null default '',
  notas text not null default '',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create unique index if not exists ux_proveedores_nombre on public.proveedores (lower(btrim(nombre)));
alter table public.compra_items add column if not exists proveedor_id uuid references public.proveedores(id);
create index if not exists ix_compra_items_prov on public.compra_items (proveedor_id);
-- Si ya tenías compras con nombre de proveedor, esos nombres pasan al registro de proveedores
insert into public.proveedores (nombre)
  select distinct on (lower(btrim(proveedor))) btrim(proveedor) from public.compra_items
   where btrim(coalesce(proveedor, '')) <> '' order by lower(btrim(proveedor)), id desc
  on conflict do nothing;
update public.compra_items ci set proveedor_id = p.id from public.proveedores p
 where ci.proveedor_id is null and btrim(coalesce(ci.proveedor, '')) <> '' and lower(btrim(ci.proveedor)) = lower(p.nombre);

create table if not exists public.mermas (
  id bigint generated always as identity primary key,
  id_app uuid unique,
  fecha_hora timestamptz not null default now(),
  producto_id uuid not null references public.productos(id),
  cantidad int not null check (cantidad > 0),
  motivo text not null check (motivo in ('Merma','Pérdida','Producto vencido','Producto dañado')),
  observacion text not null default '',
  usuario_id uuid
);

create table if not exists public.controles_fisicos (
  id uuid primary key default gen_random_uuid(),
  id_app uuid unique,
  fecha_hora timestamptz not null default now(),
  responsable text not null default '',
  supervisor text not null default '',
  usuario_id uuid
);
create table if not exists public.control_fisico_items (
  id bigint generated always as identity primary key,
  control_id uuid not null references public.controles_fisicos(id) on delete cascade,
  producto_id uuid references public.productos(id),
  codigo text not null,
  descripcion text not null,
  stock_sistema int not null,
  conteo_fisico int,
  observacion text not null default ''
);

create table if not exists public.anulaciones (
  id bigint generated always as identity primary key,
  recibo_id uuid not null unique references public.recibos(id),
  fecha_hora timestamptz not null default now(),
  usuario_id uuid,
  justificacion text not null,
  monto numeric(12,2) not null,
  forma_pago text not null default '',
  hora_venta timestamptz
);

create table if not exists public.garantias (
  id uuid primary key default gen_random_uuid(),
  numero int generated by default as identity,
  nombre text not null,
  celular text not null,
  detalle text not null,
  fecha_hora timestamptz not null default now(),
  estado text not null default 'En custodia' check (estado in ('En custodia','Entregado')),
  entregado_en timestamptz,
  usuario_id uuid
);

create index if not exists ix_recibos_fecha on public.recibos (fecha_hora);
create index if not exists ix_recibo_items_recibo on public.recibo_items (recibo_id);
create index if not exists ix_recibo_items_prod on public.recibo_items (producto_id);
create index if not exists ix_cli_mov on public.cliente_movimientos (cliente_id, fecha_hora);
create index if not exists ix_mov_inv on public.movimientos_inventario (producto_id, fecha_hora);
create index if not exists ix_mermas_fecha on public.mermas (fecha_hora);
create index if not exists ix_compras_fecha on public.compras (fecha_hora);
create index if not exists ix_garantias_fecha on public.garantias (fecha_hora);

-- ---- Sucursales, stock por sucursal y traspasos ----
create table if not exists public.sucursales (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  direccion text not null default '',
  telefono text not null default '',
  activa boolean not null default true,
  creado_en timestamptz not null default now()
);
-- imagen de fondo y colores propios de cada sucursal (si no se llenan, se usan los de la empresa)
alter table public.sucursales add column if not exists fondo_url text default '';
alter table public.sucursales add column if not exists colores jsonb;
insert into public.sucursales (codigo, nombre)
  select 'S01', 'Sucursal principal' where not exists (select 1 from public.sucursales);

create table if not exists public.stock_sucursal (
  producto_id uuid not null references public.productos(id),
  sucursal_id uuid not null references public.sucursales(id),
  stock int not null default 0,  -- puede quedar en negativo: se vende aunque el sistema marque 0
  costo_promedio numeric(14,4) not null default 0,
  primary key (producto_id, sucursal_id)
);

-- Costo de la última compra (o de la última mercadería recibida) de cada producto en cada sucursal.
alter table public.stock_sucursal add column if not exists ultimo_costo numeric(14,4) not null default 0;
create table if not exists public.traspasos (
  id uuid primary key default gen_random_uuid(),
  id_app uuid unique,
  numero int generated by default as identity,
  fecha_hora timestamptz not null default now(),
  origen_id uuid not null references public.sucursales(id),
  destino_id uuid not null references public.sucursales(id),
  usuario_id uuid,
  nota text not null default '',
  check (origen_id <> destino_id)
);
create table if not exists public.traspaso_items (
  id bigint generated always as identity primary key,
  traspaso_id uuid not null references public.traspasos(id) on delete cascade,
  producto_id uuid not null references public.productos(id),
  cantidad int not null check (cantidad > 0),
  costo_unitario numeric(14,4) not null default 0
);

-- Si ya tenías datos de una versión anterior (un solo local), pasan a la sucursal principal.
do $$
declare b uuid; t text;
begin
  select id into b from public.sucursales order by creado_en, codigo limit 1;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'productos' and column_name = 'stock') then
    execute 'insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio)
             select id, $1, stock, costo_promedio from public.productos on conflict do nothing' using b;
    alter table public.productos drop column stock;
    alter table public.productos drop column costo_promedio;
  end if;
  foreach t in array array['perfiles','movimientos_inventario','clientes','recibos','cliente_movimientos','compras','mermas',
                           'controles_fisicos','garantias','anulaciones'] loop
    execute format('alter table public.%I add column if not exists sucursal_id uuid references public.sucursales(id)', t);
    execute format('update public.%I set sucursal_id = $1 where sucursal_id is null', t) using b;
    execute format('alter table public.%I alter column sucursal_id set not null', t);
    execute format('create index if not exists ix_%s_suc on public.%I (sucursal_id)', t, t);
  end loop;
  -- el código de un cliente se repite libremente entre sucursales, pero no dentro de una
  alter table public.clientes drop constraint if exists clientes_codigo_key;
  create unique index if not exists ux_clientes_suc_codigo on public.clientes (sucursal_id, codigo);
  alter table public.movimientos_inventario drop constraint if exists movimientos_inventario_tipo_check;
  alter table public.movimientos_inventario add constraint movimientos_inventario_tipo_check
    check (tipo in ('inicial','venta','compra','merma','anulacion','ajuste','traspaso_salida','traspaso_entrada'));
end $$;
create index if not exists ix_traspasos_fecha on public.traspasos (fecha_hora);
-- Se permite vender sin stock: el stock puede quedar en negativo y se regulariza con la siguiente compra
alter table public.stock_sucursal drop constraint if exists stock_sucursal_stock_check;
-- Relleno para sistemas ya instalados: última compra de la sucursal; si no hay, el costo promedio.
update public.stock_sucursal ss set ultimo_costo = coalesce(
    (select ci.monto_total / ci.cantidad from public.compra_items ci join public.compras c on c.id = ci.compra_id
      where ci.producto_id = ss.producto_id and c.sucursal_id = ss.sucursal_id order by c.fecha_hora desc, ci.id desc limit 1),
    ss.costo_promedio)
  where ss.ultimo_costo = 0;

create index if not exists ix_stock_suc on public.stock_sucursal (sucursal_id);
-- Desde ahora cada sucursal ve solo los productos que tiene en stock_sucursal. Una sola vez: los productos
-- que no estaban en ninguna sucursal (se veían en todas con stock 0) pasan a la sucursal principal.
do $$
declare b uuid;
begin
  if not exists (select 1 from public._instalacion where k = 'productos_por_sucursal') then
    select id into b from public.sucursales order by creado_en, codigo limit 1;
    if b is not null then
      insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio)
        select p.id, b, 0, 0 from public.productos p
        where not exists (select 1 from public.stock_sucursal ss where ss.producto_id = p.id) on conflict do nothing;
    end if;
    insert into public._instalacion (k, v) values ('productos_por_sucursal', now()::text);
  end if;
end $$;

-- Caja: gastos que NO son compra de productos (luz, agua, alquiler, sueldos, transporte…)
create table if not exists public.gastos_caja (
  id bigint generated always as identity primary key,
  id_app uuid unique,
  fecha_hora timestamptz not null default now(),
  categoria text not null,
  descripcion text not null,
  monto numeric(12,2) not null check (monto > 0),
  forma_pago text not null check (forma_pago in ('efectivo','qr','transferencia')),
  comprobante text not null default '',
  proveedor_id uuid references public.proveedores(id),
  usuario_id uuid,
  sucursal_id uuid not null references public.sucursales(id),
  anulado boolean not null default false,
  anulado_motivo text not null default '',
  anulado_por uuid,
  anulado_en timestamptz
);
create index if not exists ix_gastos_fecha on public.gastos_caja (sucursal_id, fecha_hora);
create index if not exists ix_gastos_prov on public.gastos_caja (proveedor_id);

-- ---------------------------------------------------------------------
-- 2. FUNCIONES AUXILIARES DE SEGURIDAD
-- ---------------------------------------------------------------------
create or replace function public.usuario_activo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo)
$$;

create or replace function public.tiene_acceso(p_clave text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.perfiles p
    join public.perfil_accesos a on a.perfil_id = p.id
    where p.id = auth.uid() and p.activo and a.clave = p_clave)
$$;

-- Número válido: no vacío, no NaN, y menor que el máximo (así no entra basura que dañe las sumas)
create or replace function public.num_valido(p numeric, p_max numeric default 1000000000) returns boolean
language sql immutable as $$ select p is not null and p < p_max and p > -p_max $$;
create or replace function public.es_uuid(p text) returns boolean
language sql immutable as $$ select p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' $$;

create or replace function public.claves_todas() returns text[]
language sql immutable as $$
  select array['Punto de venta','Punto de venta>Ventas','Punto de venta>Garantía',
    'Productos','Productos>Catálogo','Productos>Códigos de barras',
    'Inventario','Inventario>Existencias y mermas','Inventario>Control de inventario físico','Inventario>Traspasos',
    'Clientes','Compras','Proveedores','Caja','Caja>Registrar gastos','Caja>Anular gastos','Reportes',
    'Configuración','Configuración>Datos de la empresa','Configuración>Usuarios',
    'Configuración>Exportación de Productos','Configuración>Respaldo y sin internet',
    'Configuración>Manuales','Configuración>Anulación de recibos',
    'Configuración>Sucursales','Configuración>Ver todas las sucursales']
$$;

-- Sucursal a la que pertenece el usuario que está conectado
create or replace function public.mi_sucursal() returns uuid
language sql stable security definer set search_path = public as $$
  select sucursal_id from public.perfiles where id = auth.uid() and activo
$$;
-- ¿Puede ver y trabajar en todas las sucursales? (administradores)
create or replace function public.ve_todas() returns boolean
language sql stable security definer set search_path = public as $$
  select public.tiene_acceso('Configuración>Ver todas las sucursales')
$$;
-- Sucursal en la que se va a trabajar. Quien no ve todas solo puede usar la suya.
create or replace function public.sucursal_trabajo(p_s uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if public.ve_todas() then v := coalesce(p_s, public.mi_sucursal());
  else
    v := public.mi_sucursal();
    if p_s is not null and p_s <> v then raise exception 'Tu usuario solo puede trabajar en su propia sucursal.'; end if;
  end if;
  if v is null or not exists (select 1 from public.sucursales where id = v and activa) then
    raise exception 'La sucursal no existe o está desactivada.'; end if;
  return v;
end $$;

-- Los códigos de un producto (interno y de barras) no se pueden repetir entre sí
create or replace function public.validar_codigos_producto() returns trigger
language plpgsql as $$
begin
  new.codigo := btrim(new.codigo);
  if new.codigo_barras is not null then
    new.codigo_barras := nullif(btrim(new.codigo_barras), '');
  end if;
  if new.codigo_barras is not null and new.codigo_barras = new.codigo then
    new.codigo_barras := null;
  end if;
  if exists (select 1 from public.productos p where p.id <> new.id and
       (p.codigo = new.codigo or (new.codigo_barras is not null and (p.codigo = new.codigo_barras or p.codigo_barras = new.codigo_barras))
        or (p.codigo_barras is not null and p.codigo_barras = new.codigo))) then
    raise exception 'Ese código ya está asignado a otro producto.';
  end if;
  new.actualizado_en := now();
  return new;
end $$;
drop trigger if exists trg_validar_codigos_producto on public.productos;
create trigger trg_validar_codigos_producto before insert or update on public.productos
  for each row execute function public.validar_codigos_producto();

-- ---------------------------------------------------------------------
-- 3. VISTAS PARA REPORTES
-- ---------------------------------------------------------------------
create or replace view public.v_ventas_lineas with (security_invoker = true) as
select ri.id, r.id as recibo_id, r.numero, r.fecha_hora,
       (r.fecha_hora at time zone 'America/La_Paz')::date as fecha,
       to_char(r.fecha_hora at time zone 'America/La_Paz', 'HH24:MI') as hora,
       ri.producto_id, p.codigo, ri.descripcion, ri.cantidad, ri.precio_unitario, ri.costo_unitario,
       r.usuario_id, pf.correo as usuario_correo, pf.nombre as usuario_nombre,
       coalesce((select string_agg(case rp.metodo when 'efectivo' then 'Efectivo' when 'qr' then 'QR' else 'Crédito' end, ' + '
                  order by case rp.metodo when 'efectivo' then 1 when 'qr' then 2 else 3 end)
                 from public.recibo_pagos rp where rp.recibo_id = r.id and rp.monto > 0), '') as forma_pago,
       r.sucursal_id, su.nombre as sucursal_nombre
from public.recibo_items ri
join public.recibos r on r.id = ri.recibo_id
join public.productos p on p.id = ri.producto_id
join public.sucursales su on su.id = r.sucursal_id
left join public.perfiles pf on pf.id = r.usuario_id
where r.estado = 'vigente';

create or replace view public.v_pagos_recibo with (security_invoker = true) as
select rp.recibo_id, r.numero, (r.fecha_hora at time zone 'America/La_Paz')::date as fecha, r.usuario_id,
       sum(case when rp.metodo = 'efectivo' then rp.monto else 0 end) as efectivo,
       sum(case when rp.metodo = 'qr' then rp.monto else 0 end) as qr,
       sum(case when rp.metodo = 'credito' then rp.monto else 0 end) as credito,
       r.sucursal_id
from public.recibo_pagos rp join public.recibos r on r.id = rp.recibo_id
where r.estado = 'vigente'
group by rp.recibo_id, r.numero, r.fecha_hora, r.usuario_id, r.sucursal_id;

create or replace view public.v_gastos_caja with (security_invoker = true) as
select g.id, g.fecha_hora, (g.fecha_hora at time zone 'America/La_Paz')::date as fecha,
       to_char(g.fecha_hora at time zone 'America/La_Paz', 'HH24:MI') as hora,
       g.categoria, g.descripcion, g.monto, g.forma_pago, g.comprobante, g.proveedor_id, pv.nombre as proveedor_nombre,
       g.usuario_id, coalesce(nullif(pf.nombre, ''), pf.correo) as usuario_nombre, g.sucursal_id, su.nombre as sucursal_nombre,
       g.anulado, g.anulado_motivo
from public.gastos_caja g
left join public.proveedores pv on pv.id = g.proveedor_id
left join public.perfiles pf on pf.id = g.usuario_id
left join public.sucursales su on su.id = g.sucursal_id;

create or replace view public.v_clientes_saldo with (security_invoker = true) as
with cr as (
  select m.cliente_id, m.fecha_hora, m.monto,
         sum(m.monto) over (partition by m.cliente_id order by m.fecha_hora, m.id) as acum
  from public.cliente_movimientos m
  left join public.recibos r on r.id = m.recibo_id
  where m.tipo = 'credito' and (m.recibo_id is null or r.estado = 'vigente')),
ab as (select cliente_id, sum(monto) as total from public.cliente_movimientos where tipo = 'abono' group by cliente_id),
cs as (select cliente_id, sum(monto) as total from cr group by cliente_id)
select c.id as cliente_id, c.codigo, c.nombre,
       coalesce(cs.total, 0) - coalesce(ab.total, 0) as deuda,
       greatest(c.monto_maximo - greatest(coalesce(cs.total, 0) - coalesce(ab.total, 0), 0), 0) as disponible,
       (select min(cr2.fecha_hora) from cr cr2 where cr2.cliente_id = c.id and cr2.acum > coalesce(ab.total, 0)) as deuda_desde,
       c.sucursal_id
from public.clientes c
left join cs on cs.cliente_id = c.id
left join ab on ab.cliente_id = c.id;

-- ---------------------------------------------------------------------
-- 3b. CONTROL DE CAMBIOS (versiones) Y AUDITORÍA DE LO QUE SE HIZO SIN INTERNET
--    - version: sube en 1 cada vez que se modifica un producto, cliente o proveedor.
--      Si alguien edita sin internet y otra persona cambió lo mismo antes, el sistema
--      lo detecta (CONFLICTO) y NO sobrescribe en silencio.
--    - cambios_log: historial de cada modificación (antes / después / quién).
--    - sync_log: registro de cada operación que llegó desde un equipo (quién, desde
--      qué equipo, cuándo se hizo y cuándo llegó, y si se aceptó o se rechazó).
-- ---------------------------------------------------------------------
alter table public.productos add column if not exists version int default 1;
alter table public.clientes add column if not exists version int default 1;
alter table public.proveedores add column if not exists version int default 1;

create table if not exists public.cambios_log (
  id bigint generated always as identity primary key, tabla text not null, registro_id uuid not null, version int,
  usuario_id uuid, antes jsonb, despues jsonb, en timestamptz not null default now());
create index if not exists ix_cambios_reg on public.cambios_log (tabla, registro_id, en desc);
create table if not exists public.sync_log (
  id bigint generated always as identity primary key, op_id uuid not null unique, usuario_id uuid, dispositivo text not null default '',
  funcion text not null default '', etiqueta text not null default '', creada_cliente timestamptz, recibida timestamptz not null default now(),
  resultado text not null check (resultado in ('recibido','rechazado','conflicto')), detalle text not null default '');
create index if not exists ix_sync_fecha on public.sync_log (recibida desc);

create or replace function public.trg_subir_version() returns trigger language plpgsql as $$
begin new.version := coalesce(old.version, 1) + 1; return new; end $$;
create or replace function public.trg_registrar_cambio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.cambios_log (tabla, registro_id, version, usuario_id, antes, despues)
    values (tg_table_name, new.id, new.version, auth.uid(), to_jsonb(old), to_jsonb(new));
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['productos','clientes','proveedores'] loop
    execute format('drop trigger if exists trg_version on public.%I', t);
    execute format('create trigger trg_version before update on public.%I for each row execute function public.trg_subir_version()', t);
    execute format('drop trigger if exists trg_cambios on public.%I', t);
    execute format('create trigger trg_cambios after update on public.%I for each row execute function public.trg_registrar_cambio()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. SEGURIDAD DE FILAS (RLS): solo lectura directa; escribir = funciones
--    Cada usuario ve solo los datos de SU sucursal (salvo quien puede ver todas).
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['empresa','productos','movimientos_inventario','clientes','recibos','recibo_items','recibo_pagos',
      'cliente_movimientos','compras','compra_items','mermas','controles_fisicos','control_fisico_items','anulaciones',
      'garantias','roles_plantilla','perfiles','perfil_accesos','sucursales','stock_sucursal','traspasos','traspaso_items','proveedores','gastos_caja'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "leer" on public.%I', t);
  end loop;
  -- datos comunes a todo el negocio
  foreach t in array array['empresa','productos','roles_plantilla','perfiles','sucursales','proveedores'] loop
    execute format('create policy "leer" on public.%I for select to authenticated using (public.usuario_activo())', t);
  end loop;
  -- datos de cada sucursal
  foreach t in array array['movimientos_inventario','clientes','recibos','cliente_movimientos','compras','mermas',
      'controles_fisicos','garantias','anulaciones','stock_sucursal','gastos_caja'] loop
    execute format('create policy "leer" on public.%I for select to authenticated using ((select public.ve_todas()) or sucursal_id = (select public.mi_sucursal()))', t);
  end loop;
end $$;
create policy "leer" on public.traspasos for select to authenticated
  using ((select public.ve_todas()) or origen_id = (select public.mi_sucursal()) or destino_id = (select public.mi_sucursal()));
create policy "leer" on public.recibo_items for select to authenticated
  using (exists (select 1 from public.recibos r where r.id = recibo_items.recibo_id));
create policy "leer" on public.recibo_pagos for select to authenticated
  using (exists (select 1 from public.recibos r where r.id = recibo_pagos.recibo_id));
create policy "leer" on public.compra_items for select to authenticated
  using (exists (select 1 from public.compras c where c.id = compra_items.compra_id));
create policy "leer" on public.control_fisico_items for select to authenticated
  using (exists (select 1 from public.controles_fisicos c where c.id = control_fisico_items.control_id));
create policy "leer" on public.traspaso_items for select to authenticated
  using (exists (select 1 from public.traspasos t where t.id = traspaso_items.traspaso_id));
create policy "leer" on public.perfil_accesos for select to authenticated
  using (perfil_id = auth.uid() or public.tiene_acceso('Configuración>Usuarios'));

alter table public.cambios_log enable row level security;
alter table public.sync_log enable row level security;
drop policy if exists "leer" on public.cambios_log;
drop policy if exists "leer" on public.sync_log;
create policy "leer" on public.cambios_log for select to authenticated using (public.tiene_acceso('Configuración>Respaldo y sin internet'));
create policy "leer" on public.sync_log for select to authenticated using (usuario_id = auth.uid() or public.tiene_acceso('Configuración>Respaldo y sin internet'));

revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;
revoke all on public._instalacion from authenticated;

-- ---------------------------------------------------------------------
-- 5. FUNCIONES DE TRABAJO (todo lo que se escribe pasa por aquí)
-- ---------------------------------------------------------------------
-- (se borran las versiones de antes de las sucursales para que no queden dos)
drop function if exists public.guardar_producto(uuid, text, text, text, text, numeric, int, text);
drop function if exists public.guardar_producto(uuid, text, text, text, text, numeric, int, text, int);
drop function if exists public.guardar_cliente(uuid, text, text, text, text, numeric, uuid);
drop function if exists public.guardar_proveedor(uuid, text, text, text, text, text, text, text, boolean);
drop function if exists public.registrar_venta(uuid, jsonb, numeric, numeric, numeric, uuid, timestamptz);
drop function if exists public.guardar_compra(uuid, jsonb);
drop function if exists public.registrar_merma(uuid, uuid, int, text, text);
drop function if exists public.guardar_control_fisico(uuid, text, text, jsonb);
drop function if exists public.importar_productos(jsonb);
drop function if exists public.guardar_cliente(uuid, text, text, text, text, numeric);
drop function if exists public.guardar_garantia(uuid, text, text, text, text);
drop function if exists public.crear_usuario_interno(text, text, text, text[]);
drop function if exists public.admin_crear_usuario(text, text, text, text[]);
drop function if exists public.admin_actualizar_usuario(uuid, text, text, text[], boolean);

create or replace function public.proximo_recibo() returns int
language sql stable security definer set search_path = public as $$
  select (select case when is_called then last_value + 1 else last_value end from public.recibo_numero_seq)::int
$$;

create or replace function public.registrar_venta(
  p_id_app uuid, p_items jsonb, p_efectivo numeric, p_qr numeric, p_credito numeric,
  p_cliente_id uuid default null, p_fecha timestamptz default now(), p_sucursal_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_rec public.recibos; v_item jsonb; v_agg record; v_prod public.productos; v_cli public.clientes;
  v_ss public.stock_sucursal; v_suc uuid;
  v_total numeric(12,2) := 0; v_pagado numeric(12,2); v_cambio numeric(12,2) := 0; v_disp numeric := 0;
  v_stock int; v_ef numeric(12,2); v_qr numeric(12,2); v_cr numeric(12,2);
begin
  if not public.tiene_acceso('Punto de venta>Ventas') then raise exception 'No tienes permiso para vender.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  select * into v_rec from public.recibos where id_app = p_id_app;
  if found then
    return jsonb_build_object('id', v_rec.id, 'numero', v_rec.numero, 'total', v_rec.total, 'cambio', v_rec.cambio_entregado, 'repetido', true);
  end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Agrega productos a la venta.'; end if;
  v_ef := coalesce(p_efectivo, 0); v_qr := coalesce(p_qr, 0); v_cr := coalesce(p_credito, 0);
  if not (public.num_valido(v_ef) and public.num_valido(v_qr) and public.num_valido(v_cr)) then raise exception 'Los montos no son válidos.'; end if;
  if v_ef < 0 or v_qr < 0 or v_cr < 0 then raise exception 'Los montos no pueden ser negativos.'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where not public.es_uuid(e->>'producto_id')) then raise exception 'Producto no encontrado.'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where (e->>'cantidad') is null or (e->>'cantidad') !~ '^[0-9]{1,6}$' or (e->>'cantidad')::int < 1) then
    raise exception 'Cantidad no válida: debe ser un número entero mayor a cero.'; end if;

  -- Se bloquea el stock de ESTA sucursal SIEMPRE en el mismo orden (evita bloqueos mutuos entre cajas)
  -- y se suman las cantidades si un producto viene repetido.
  for v_agg in select (e->>'producto_id')::uuid as pid, sum((e->>'cantidad')::int) as q
               from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    select * into v_prod from public.productos where id = v_agg.pid and activo;
    if not found then raise exception 'Producto no encontrado.'; end if;
    -- Se vende aunque no haya stock: el stock queda en negativo y aparece en las notificaciones
    insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio) values (v_agg.pid, v_suc, 0, 0) on conflict do nothing;
    select * into v_ss from public.stock_sucursal where producto_id = v_agg.pid and sucursal_id = v_suc for update;
  end loop;
  select coalesce(sum(p.precio_venta * (e->>'cantidad')::int), 0) into v_total
    from jsonb_array_elements(p_items) e join public.productos p on p.id = (e->>'producto_id')::uuid;

  v_pagado := v_ef + v_qr + v_cr;
  if v_pagado < v_total - 0.005 then
    raise exception 'El pago no alcanza: faltan Bs %.', to_char(v_total - v_pagado, 'FM999990.00'); end if;
  if v_pagado > v_total + 0.005 then v_cambio := round(v_pagado - v_total, 2); end if;
  if v_cambio > 0.005 and v_cambio > v_ef + 0.005 then
    raise exception 'El cambio solo se puede dar del efectivo recibido.'; end if;
  if v_cr > 0 then
    if p_cliente_id is null then raise exception 'Elige un cliente para el crédito.'; end if;
    select * into v_cli from public.clientes where id = p_cliente_id and activo and sucursal_id = v_suc for update;
    if not found then raise exception 'Cliente no encontrado en esta sucursal.'; end if;
    select coalesce(disponible, 0) into v_disp from public.v_clientes_saldo where cliente_id = v_cli.id;
    if v_cr > v_disp + 0.005 then
      raise exception 'El crédito supera lo que puede sacar % (Bs %).', v_cli.nombre, to_char(v_disp, 'FM999990.00'); end if;
  end if;

  insert into public.recibos (id_app, fecha_hora, usuario_id, cliente_id, total, cambio_entregado, sucursal_id)
  values (p_id_app, least(coalesce(p_fecha, now()), now()), v_uid, case when v_cr > 0 then p_cliente_id end, v_total, v_cambio, v_suc)
  returning * into v_rec;

  for v_item in select e from jsonb_array_elements(p_items) e loop
    select * into v_prod from public.productos where id = (v_item->>'producto_id')::uuid;
    select * into v_ss from public.stock_sucursal where producto_id = v_prod.id and sucursal_id = v_suc;
    insert into public.recibo_items (recibo_id, producto_id, descripcion, cantidad, precio_unitario, costo_unitario)
      values (v_rec.id, v_prod.id, btrim(v_prod.descripcion || ' ' || coalesce(v_prod.tamano, '')), (v_item->>'cantidad')::int, v_prod.precio_venta,
              case when v_ss.costo_promedio > 0 then v_ss.costo_promedio else coalesce(v_ss.ultimo_costo, 0) end);
  end loop;
  for v_agg in select (e->>'producto_id')::uuid as pid, sum((e->>'cantidad')::int) as q
               from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    update public.stock_sucursal set stock = stock - v_agg.q
      where producto_id = v_agg.pid and sucursal_id = v_suc returning stock into v_stock;
    insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
      values (v_agg.pid, 'venta', -v_agg.q, v_stock, 'Recibo ' || v_rec.numero, v_uid, v_suc);
  end loop;

  if v_ef - v_cambio > 0 then insert into public.recibo_pagos (recibo_id, metodo, monto) values (v_rec.id, 'efectivo', v_ef - v_cambio); end if;
  if v_qr > 0 then insert into public.recibo_pagos (recibo_id, metodo, monto) values (v_rec.id, 'qr', v_qr); end if;
  if v_cr > 0 then
    insert into public.recibo_pagos (recibo_id, metodo, monto) values (v_rec.id, 'credito', v_cr);
    insert into public.cliente_movimientos (cliente_id, fecha_hora, tipo, recibo_id, monto, usuario_id, sucursal_id)
      values (p_cliente_id, v_rec.fecha_hora, 'credito', v_rec.id, v_cr, v_uid, v_suc);
  end if;
  return jsonb_build_object('id', v_rec.id, 'numero', v_rec.numero, 'total', v_total, 'cambio', v_cambio);
end $$;

create or replace function public.anular_recibo(p_numero int, p_justificacion text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_rec public.recibos; v_it record; v_stock int; v_forma text;
begin
  if not public.tiene_acceso('Configuración>Anulación de recibos') then raise exception 'No tienes permiso para anular recibos.'; end if;
  if p_justificacion not in ('Error de digitación','Producto equivocado','Cliente desistió de la compra','Error en la forma de pago','Cobro duplicado','Otro motivo autorizado') then
    raise exception 'Elige la justificación de la anulación.'; end if;
  select * into v_rec from public.recibos where numero = p_numero for update;
  if not found or not (public.ve_todas() or v_rec.sucursal_id = public.mi_sucursal()) then
    raise exception 'No existe ese recibo en tu sucursal.'; end if;
  if v_rec.estado = 'anulado' then raise exception 'Ese recibo ya está anulado. Usa Modificar para cambiar la justificación.'; end if;
  select coalesce(string_agg(case metodo when 'efectivo' then 'Efectivo' when 'qr' then 'QR' else 'Crédito' end, ' + '), '') into v_forma
    from public.recibo_pagos where recibo_id = v_rec.id and monto > 0;
  update public.recibos set estado = 'anulado' where id = v_rec.id;
  for v_it in select * from public.recibo_items where recibo_id = v_rec.id order by producto_id loop
    insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio)
      values (v_it.producto_id, v_rec.sucursal_id, v_it.cantidad, v_it.costo_unitario)
      on conflict (producto_id, sucursal_id) do update set stock = public.stock_sucursal.stock + excluded.stock
      returning stock into v_stock;
    insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
      values (v_it.producto_id, 'anulacion', v_it.cantidad, v_stock, 'Anulación recibo ' || v_rec.numero, auth.uid(), v_rec.sucursal_id);
  end loop;
  insert into public.anulaciones (recibo_id, usuario_id, justificacion, monto, forma_pago, hora_venta, sucursal_id)
    values (v_rec.id, auth.uid(), p_justificacion, v_rec.total, v_forma, v_rec.fecha_hora, v_rec.sucursal_id);
  return jsonb_build_object('numero', v_rec.numero, 'total', v_rec.total);
end $$;

create or replace function public.modificar_anulacion(p_numero int, p_justificacion text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if not public.tiene_acceso('Configuración>Anulación de recibos') then raise exception 'No tienes permiso para anular recibos.'; end if;
  if p_justificacion not in ('Error de digitación','Producto equivocado','Cliente desistió de la compra','Error en la forma de pago','Cobro duplicado','Otro motivo autorizado') then
    raise exception 'Elige la nueva justificación.'; end if;
  select a.id into v_id from public.anulaciones a join public.recibos r on r.id = a.recibo_id
    where r.numero = p_numero and (public.ve_todas() or a.sucursal_id = public.mi_sucursal());
  if v_id is null then raise exception 'Ese recibo no está anulado en tu sucursal.'; end if;
  update public.anulaciones set justificacion = p_justificacion where id = v_id;
end $$;

create or replace function public.guardar_compra(p_id_app uuid, p_items jsonb, p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_item jsonb; v_prod public.productos; v_ss public.stock_sucursal; v_compra uuid; v_total numeric(12,2) := 0;
        v_cant int; v_monto numeric(12,2); v_ns int; v_suc uuid; v_pid uuid; v_pn text;
begin
  if not public.tiene_acceso('Compras') then raise exception 'No tienes permiso para registrar compras.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  select id into v_compra from public.compras where id_app = p_id_app;
  if found then return jsonb_build_object('id', v_compra, 'repetido', true); end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'La lista de compras está vacía.'; end if;
  insert into public.compras (id_app, comprador_id, total, sucursal_id) values (p_id_app, auth.uid(), 0, v_suc) returning id into v_compra;
  for v_item in select e from jsonb_array_elements(p_items) e order by e->>'producto_id' loop
    if (v_item->>'cantidad') is null or (v_item->>'cantidad') !~ '^[0-9]{1,6}$' or (v_item->>'cantidad')::int < 1 then raise exception 'Escribe la cantidad en unidades.'; end if;
    if (v_item->>'monto') is null or (v_item->>'monto') !~ '^[0-9]{1,9}(\.[0-9]{1,4})?$' or (v_item->>'monto')::numeric <= 0 then raise exception 'Escribe el monto de compra.'; end if;
    if not public.es_uuid(v_item->>'producto_id') then raise exception 'Producto no encontrado.'; end if;
    v_cant := (v_item->>'cantidad')::int; v_monto := (v_item->>'monto')::numeric;
    select * into v_prod from public.productos where id = (v_item->>'producto_id')::uuid and activo;
    if not found then raise exception 'Producto no encontrado.'; end if;
    insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio) values (v_prod.id, v_suc, 0, 0) on conflict do nothing;
    select * into v_ss from public.stock_sucursal where producto_id = v_prod.id and sucursal_id = v_suc for update;
    v_ns := v_ss.stock + v_cant;
    update public.stock_sucursal set stock = v_ns,
      -- con stock en 0 o negativo, el costo es el de esta compra (no se promedia con unidades que no existían)
      costo_promedio = case when v_ss.stock <= 0 or v_ns <= 0 then round(v_monto / v_cant, 4)
                            else (v_ss.stock * v_ss.costo_promedio + v_monto) / v_ns end,
      ultimo_costo = round(v_monto / v_cant, 4) where producto_id = v_prod.id and sucursal_id = v_suc;
    -- proveedor: se busca por nombre; si no existe todavía, se crea con solo el nombre (los demás datos se completan en Proveedores)
    v_pn := left(btrim(coalesce(v_item->>'proveedor', '')), 80); v_pid := null;
    if v_pn <> '' then
      select id, nombre into v_pid, v_pn from public.proveedores where lower(btrim(nombre)) = lower(v_pn);
      if v_pid is null then
        v_pn := left(btrim(coalesce(v_item->>'proveedor', '')), 80);
        insert into public.proveedores (nombre) values (v_pn) on conflict do nothing;
        select id, nombre into v_pid, v_pn from public.proveedores where lower(btrim(nombre)) = lower(v_pn);
      end if;
    end if;
    insert into public.compra_items (compra_id, producto_id, cantidad, monto_total, proveedor, proveedor_id) values (v_compra, v_prod.id, v_cant, v_monto, coalesce(v_pn, ''), v_pid);
    insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
      values (v_prod.id, 'compra', v_cant, v_ns, 'Compra', auth.uid(), v_suc);
    v_total := v_total + v_monto;
  end loop;
  update public.compras set total = v_total where id = v_compra;
  return jsonb_build_object('id', v_compra, 'total', v_total);
end $$;

-- Crear o modificar un proveedor
create or replace function public.guardar_proveedor(p_id uuid, p_nombre text, p_contacto text default '', p_celular text default '', p_correo text default '',
  p_nit text default '', p_direccion text default '', p_notas text default '', p_activo boolean default true, p_version int default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid()); v_nom text := left(btrim(coalesce(p_nombre, '')), 80); v_mail text := left(btrim(coalesce(p_correo, '')), 120);
begin
  if not public.tiene_acceso('Proveedores') then raise exception 'No tienes permiso para modificar proveedores.'; end if;
  if v_nom = '' then raise exception 'Escribe el nombre del proveedor.'; end if;
  if v_mail <> '' and v_mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'El correo no es válido.'; end if;
  if exists (select 1 from public.proveedores where lower(btrim(nombre)) = lower(v_nom) and id <> v_id) then raise exception 'Ya existe un proveedor con ese nombre.'; end if;
  if exists (select 1 from public.proveedores where id = v_id) then
    if p_version is not null and (select coalesce(version, 1) from public.proveedores where id = v_id) <> p_version then
      raise exception 'CONFLICTO: este proveedor fue modificado por otra persona después de que lo abriste. Revisa los datos actuales antes de guardar de nuevo.'; end if;
    update public.proveedores set nombre = v_nom, contacto = left(btrim(coalesce(p_contacto, '')), 80), celular = left(btrim(coalesce(p_celular, '')), 40), correo = v_mail,
      nit = left(btrim(coalesce(p_nit, '')), 30), direccion = left(btrim(coalesce(p_direccion, '')), 160), notas = left(btrim(coalesce(p_notas, '')), 300), activo = coalesce(p_activo, true)
      where id = v_id;
    update public.compra_items set proveedor = v_nom where proveedor_id = v_id and proveedor is distinct from v_nom;
  else
    insert into public.proveedores (id, nombre, contacto, celular, correo, nit, direccion, notas, activo)
      values (v_id, v_nom, left(btrim(coalesce(p_contacto, '')), 80), left(btrim(coalesce(p_celular, '')), 40), v_mail, left(btrim(coalesce(p_nit, '')), 30),
              left(btrim(coalesce(p_direccion, '')), 160), left(btrim(coalesce(p_notas, '')), 300), coalesce(p_activo, true));
  end if;
  return v_id;
end $$;

-- Registrar un gasto de caja (no es compra de productos)
create or replace function public.registrar_gasto(p_id_app uuid, p_categoria text, p_descripcion text, p_monto numeric, p_forma text,
  p_comprobante text default '', p_proveedor_id uuid default null, p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_suc uuid; v_desc text := left(btrim(coalesce(p_descripcion, '')), 200); v_id bigint;
begin
  if not public.tiene_acceso('Caja>Registrar gastos') then raise exception 'No tienes permiso para registrar gastos.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  if exists (select 1 from public.gastos_caja where id_app = p_id_app) then return jsonb_build_object('repetido', true); end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if p_categoria is null or p_categoria not in ('Servicios básicos','Alquiler','Sueldos y adelantos','Transporte y combustible','Mantenimiento y reparaciones',
      'Limpieza e insumos','Impuestos y patentes','Publicidad','Otros') then raise exception 'Elige la categoría del gasto.'; end if;
  if v_desc = '' then raise exception 'Escribe en qué se gastó.'; end if;
  if not public.num_valido(p_monto) or p_monto <= 0 then raise exception 'Escribe un monto mayor a cero.'; end if;
  if p_monto > 9999999 then raise exception 'El monto es demasiado grande.'; end if;
  if p_forma is null or p_forma not in ('efectivo','qr','transferencia') then raise exception 'Elige la forma de pago.'; end if;
  if p_proveedor_id is not null and not exists (select 1 from public.proveedores where id = p_proveedor_id) then raise exception 'El proveedor elegido ya no existe.'; end if;
  insert into public.gastos_caja (id_app, categoria, descripcion, monto, forma_pago, comprobante, proveedor_id, usuario_id, sucursal_id)
    values (p_id_app, p_categoria, v_desc, round(p_monto, 2), p_forma, left(btrim(coalesce(p_comprobante, '')), 40), p_proveedor_id, auth.uid(), v_suc)
    returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- Anular un gasto (no se borra: queda con el motivo)
create or replace function public.anular_gasto(p_id bigint, p_motivo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_g public.gastos_caja; v_mot text := left(btrim(coalesce(p_motivo, '')), 200);
begin
  if not public.tiene_acceso('Caja>Anular gastos') then raise exception 'No tienes permiso para anular gastos.'; end if;
  select * into v_g from public.gastos_caja where id = p_id for update;
  if not found or not (public.ve_todas() or v_g.sucursal_id = public.mi_sucursal()) then raise exception 'No se encontró ese gasto.'; end if;
  if v_g.anulado then return jsonb_build_object('repetido', true); end if;
  if length(v_mot) < 3 then raise exception 'Escribe el motivo de la anulación.'; end if;
  update public.gastos_caja set anulado = true, anulado_motivo = v_mot, anulado_por = auth.uid(), anulado_en = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.registrar_merma(p_id_app uuid, p_producto_id uuid, p_cantidad int, p_motivo text, p_obs text, p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_prod public.productos; v_ss public.stock_sucursal; v_ns int; v_suc uuid;
begin
  if not public.tiene_acceso('Inventario>Existencias y mermas') then raise exception 'No tienes permiso para registrar mermas.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  if exists (select 1 from public.mermas where id_app = p_id_app) then return jsonb_build_object('repetido', true); end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if p_motivo not in ('Merma','Pérdida','Producto vencido','Producto dañado') then raise exception 'Elige el motivo.'; end if;
  if p_cantidad is null or p_cantidad < 1 then raise exception 'Escribe una cantidad mayor a cero.'; end if;
  select * into v_prod from public.productos where id = p_producto_id;
  if not found then raise exception 'Escribe un código de producto válido.'; end if;
  select * into v_ss from public.stock_sucursal where producto_id = v_prod.id and sucursal_id = v_suc for update;
  if p_cantidad > coalesce(v_ss.stock, 0) then raise exception 'La cantidad supera el stock disponible en esta sucursal (%).', coalesce(v_ss.stock, 0); end if;
  v_ns := v_ss.stock - p_cantidad;
  update public.stock_sucursal set stock = v_ns where producto_id = v_prod.id and sucursal_id = v_suc;
  insert into public.mermas (id_app, producto_id, cantidad, motivo, observacion, usuario_id, sucursal_id)
    values (p_id_app, v_prod.id, p_cantidad, p_motivo, left(coalesce(p_obs, ''), 300), auth.uid(), v_suc);
  insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
    values (v_prod.id, 'merma', -p_cantidad, v_ns, p_motivo, auth.uid(), v_suc);
  return jsonb_build_object('stock', v_ns);
end $$;

create or replace function public.registrar_abono(p_id_app uuid, p_cliente_id uuid, p_monto numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_deuda numeric; v_cli public.clientes;
begin
  if not public.tiene_acceso('Clientes') then raise exception 'No tienes permiso para registrar abonos.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  if exists (select 1 from public.cliente_movimientos where id_app = p_id_app) then return jsonb_build_object('repetido', true); end if;
  if not public.num_valido(p_monto) or p_monto <= 0 then raise exception 'Escribe el monto del abono.'; end if;
  select * into v_cli from public.clientes where id = p_cliente_id for update;
  if not found or not (public.ve_todas() or v_cli.sucursal_id = public.mi_sucursal()) then
    raise exception 'Escribe un código de cliente válido.'; end if;
  select coalesce(deuda, 0) into v_deuda from public.v_clientes_saldo where cliente_id = p_cliente_id;
  if p_monto > v_deuda + 0.005 then raise exception 'El abono supera la deuda (Bs %).', to_char(v_deuda, 'FM999990.00'); end if;
  insert into public.cliente_movimientos (id_app, cliente_id, tipo, monto, usuario_id, sucursal_id)
    values (p_id_app, p_cliente_id, 'abono', p_monto, auth.uid(), v_cli.sucursal_id);
  return jsonb_build_object('saldo', v_deuda - p_monto);
end $$;

create or replace function public.guardar_control_fisico(p_id_app uuid, p_responsable text, p_supervisor text, p_items jsonb, p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_item jsonb; v_prod public.productos; v_suc uuid;
begin
  if not public.tiene_acceso('Inventario>Control de inventario físico') then raise exception 'No tienes permiso para guardar controles.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  select id into v_id from public.controles_fisicos where id_app = p_id_app;
  if found then return jsonb_build_object('id', v_id, 'repetido', true); end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Registra al menos un conteo físico.'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where not public.es_uuid(e->>'producto_id')
       or (coalesce(e->>'conteo_fisico', '') <> '' and (e->>'conteo_fisico') !~ '^[0-9]{1,6}$')) then raise exception 'Hay un conteo o un producto que no es válido.'; end if;
  if not exists (select 1 from jsonb_array_elements(p_items) e where (e->>'conteo_fisico') is not null and (e->>'conteo_fisico') <> '') then
    raise exception 'Registra al menos un conteo físico.'; end if;
  insert into public.controles_fisicos (id_app, responsable, supervisor, usuario_id, sucursal_id)
    values (p_id_app, left(coalesce(p_responsable, ''), 100), left(coalesce(p_supervisor, ''), 100), auth.uid(), v_suc) returning id into v_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_prod from public.productos where id = (v_item->>'producto_id')::uuid;
    if found then
      insert into public.control_fisico_items (control_id, producto_id, codigo, descripcion, stock_sistema, conteo_fisico, observacion)
      values (v_id, v_prod.id, v_prod.codigo, btrim(v_prod.descripcion || ' ' || coalesce(v_prod.tamano, '')),
              coalesce((select stock from public.stock_sucursal where producto_id = v_prod.id and sucursal_id = v_suc), 0),
              nullif(v_item->>'conteo_fisico', '')::int, left(coalesce(v_item->>'observacion', ''), 300));
    end if;
  end loop;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.guardar_producto(
  p_id uuid, p_codigo text, p_codigo_barras text, p_descripcion text, p_tamano text, p_precio numeric,
  p_stock_minimo int, p_imagen_url text, p_version int default null, p_sucursal_id uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid()); v_suc uuid; v_otro public.productos;
begin
  if not public.tiene_acceso('Productos>Catálogo') then raise exception 'No tienes permiso para modificar productos.'; end if;
  if coalesce(btrim(p_codigo), '') = '' then raise exception 'Escribe el código.'; end if;
  if coalesce(btrim(p_descripcion), '') = '' then raise exception 'Escribe la descripción.'; end if;
  if not public.num_valido(p_precio) or p_precio <= 0 then raise exception 'Escribe el precio de venta.'; end if;
  if length(btrim(p_codigo)) > 30 then raise exception 'El código es demasiado largo (máximo 30 caracteres).'; end if;
  if length(btrim(p_descripcion)) > 200 then raise exception 'La descripción es demasiado larga (máximo 200 caracteres).'; end if;
  if length(coalesce(p_tamano, '')) > 40 then raise exception 'El tamaño es demasiado largo (máximo 40 caracteres).'; end if;
  if coalesce(p_stock_minimo, 5) < 0 or coalesce(p_stock_minimo, 5) > 999999 then raise exception 'El stock mínimo no es válido.'; end if;
  if coalesce(p_imagen_url, '') <> '' and (p_imagen_url !~ '^https?://' or length(p_imagen_url) > 500) then raise exception 'La imagen del producto no es válida.'; end if;
  if nullif(btrim(coalesce(p_codigo_barras, '')), '') is not null and nullif(btrim(coalesce(p_codigo_barras, '')), '') <> btrim(p_codigo)
     and exists (select 1 from public.productos where id <> v_id and (codigo = btrim(p_codigo_barras) or codigo_barras = btrim(p_codigo_barras))) then
    raise exception 'Ese código de barras ya está asignado a otro producto.'; end if;
  if exists (select 1 from public.productos where id = v_id) then
    if p_version is not null and (select coalesce(version, 1) from public.productos where id = v_id) <> p_version then
      raise exception 'CONFLICTO: este producto fue modificado por otra persona después de que lo abriste. Revisa los datos actuales antes de guardar de nuevo.'; end if;
    update public.productos set codigo_barras = nullif(btrim(coalesce(p_codigo_barras, '')), ''), descripcion = btrim(p_descripcion),
      tamano = coalesce(btrim(p_tamano), ''), precio_venta = p_precio, stock_minimo = coalesce(p_stock_minimo, 5),
      imagen_url = coalesce(p_imagen_url, '') where id = v_id;
  else
    select * into v_otro from public.productos where codigo = btrim(p_codigo);
    if found and not v_otro.activo then
      update public.productos set activo = true, codigo_barras = nullif(btrim(coalesce(p_codigo_barras, '')), ''), descripcion = btrim(p_descripcion),
        tamano = coalesce(btrim(p_tamano), ''), precio_venta = p_precio, stock_minimo = coalesce(p_stock_minimo, 5), imagen_url = coalesce(p_imagen_url, '')
      where id = v_otro.id;
      v_suc := public.sucursal_trabajo(p_sucursal_id);
      insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio) values (v_otro.id, v_suc, 0, 0) on conflict do nothing;
      return v_otro.id;
    end if;
    if found then raise exception 'Ese código ya es de «%» en la empresa. Para tenerlo en esta sucursal usa «Agregar a esta sucursal».', btrim(v_otro.descripcion || ' ' || v_otro.tamano); end if;
    insert into public.productos (id, codigo, codigo_barras, descripcion, tamano, precio_venta, stock_minimo, imagen_url)
    values (v_id, btrim(p_codigo), nullif(btrim(coalesce(p_codigo_barras, '')), ''), btrim(p_descripcion), coalesce(btrim(p_tamano), ''),
            p_precio, coalesce(p_stock_minimo, 5), coalesce(p_imagen_url, ''));
  end if;
  -- el producto queda en la lista de la sucursal donde se trabaja (cada sucursal ve solo sus productos)
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio) values (v_id, v_suc, 0, 0) on conflict do nothing;
  return v_id;
end $$;

-- Agregar a la lista de una sucursal un producto que ya existe en la empresa (con stock 0)
create or replace function public.agregar_producto_sucursal(p_producto_id uuid, p_sucursal_id uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_suc uuid;
begin
  if not (public.tiene_acceso('Productos>Catálogo') or public.tiene_acceso('Inventario>Existencias y mermas')) then raise exception 'No tienes permiso para modificar productos.'; end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if not exists (select 1 from public.productos where id = p_producto_id and activo) then raise exception 'Producto no encontrado.'; end if;
  insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio) values (p_producto_id, v_suc, 0, 0) on conflict do nothing;
end $$;

-- Borrar un producto desde una sucursal.
--  · Si otras sucursales también lo tienen: solo sale de la lista de ESTA sucursal (las demás no cambian).
--  · Si solo estaba aquí: se borra de la empresa. Si nunca se usó (sin ventas, compras ni movimientos) se borra del
--    todo; si tiene historial, se desactiva (deja de verse, pero los recibos y reportes viejos se conservan).
--  Si tenía stock, queda anotado un ajuste con la cantidad que se quitó.
create or replace function public.borrar_producto(p_producto_id uuid, p_sucursal_id uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare v_suc uuid; v_ss public.stock_sucursal; v_prod public.productos;
begin
  if not public.tiene_acceso('Productos>Catálogo') then raise exception 'Para borrar productos necesitas el permiso de Productos → Catálogo.'; end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  select * into v_prod from public.productos where id = p_producto_id for update;
  if not found then raise exception 'Producto no encontrado.'; end if;
  select * into v_ss from public.stock_sucursal where producto_id = p_producto_id and sucursal_id = v_suc for update;
  if found then
    if v_ss.stock <> 0 then
      insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
      values (p_producto_id, 'ajuste', -v_ss.stock, 0, 'Producto borrado', auth.uid(), v_suc);
    end if;
    delete from public.stock_sucursal where producto_id = p_producto_id and sucursal_id = v_suc;
  end if;
  if exists (select 1 from public.stock_sucursal where producto_id = p_producto_id) then return 'sucursal'; end if;
  begin
    delete from public.productos where id = p_producto_id;
    return 'borrado';
  exception when foreign_key_violation then
    update public.productos set activo = false where id = p_producto_id;
    return 'desactivado';
  end;
end $$;

-- Quitar un producto de la lista de una sucursal (solo si ahí tiene stock 0; su historial se conserva)
create or replace function public.quitar_producto_sucursal(p_producto_id uuid, p_sucursal_id uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_suc uuid; v_ss public.stock_sucursal;
begin
  if not public.tiene_acceso('Productos>Catálogo') then raise exception 'No tienes permiso para modificar productos.'; end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  select * into v_ss from public.stock_sucursal where producto_id = p_producto_id and sucursal_id = v_suc for update;
  if not found then return; end if;
  if v_ss.stock <> 0 then raise exception 'Solo se puede quitar un producto con stock 0 en esta sucursal (ahora tiene %).', v_ss.stock; end if;
  delete from public.stock_sucursal where producto_id = p_producto_id and sucursal_id = v_suc;
end $$;

-- Cargar el inventario de una sucursal desde Excel. p_modo dice qué hacer con el stock de los productos
-- que la sucursal ya tiene: 'reemplazar' (queda el número del Excel) o 'sumar' (se suma al que hay).
create or replace function public.importar_inventario(p_filas jsonb, p_modo text default 'sumar', p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare f jsonb; v_prod public.productos; v_ss public.stock_sucursal; v_suc uuid; v_cod text; v_q int; v_costo numeric(14,4); v_new int; v_dif int;
  n_cat int := 0; n_suc int := 0; n_rep int := 0; n_sum int := 0; n_igual int := 0;
begin
  if not (public.tiene_acceso('Inventario>Existencias y mermas') or public.tiene_acceso('Configuración>Exportación de Productos')) then
    raise exception 'No tienes permiso para cargar inventario.'; end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if coalesce(p_modo, '') not in ('reemplazar', 'sumar') then raise exception 'Elige si quieres reemplazar o sumar el stock.'; end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then raise exception 'El archivo no tiene filas para importar.'; end if;
  if jsonb_array_length(p_filas) > 5000 then raise exception 'El archivo tiene demasiadas filas (máximo 5000 por carga).'; end if;
  for f in select * from jsonb_array_elements(p_filas) loop
    v_cod := btrim(f->>'codigo');
    if coalesce(v_cod, '') = '' or length(v_cod) > 30 then raise exception 'Hay una fila sin código o con un código demasiado largo (máximo 30): «%».', left(coalesce(v_cod, ''), 40); end if;
    if length(coalesce(f->>'descripcion', '')) > 200 then raise exception 'La descripción de «%» es demasiado larga (máximo 200).', v_cod; end if;
    if length(coalesce(f->>'tamano', '')) > 40 then raise exception 'El tamaño de «%» es demasiado largo (máximo 40).', v_cod; end if;
    if coalesce(f->>'precio', '') <> '' and ((f->>'precio') !~ '^[0-9]{1,9}(\.[0-9]{1,4})?$' or (f->>'precio')::numeric <= 0) then raise exception 'El precio de venta de «%» no es válido.', v_cod; end if;
    if coalesce(f->>'precio_compra', '') <> '' and (f->>'precio_compra') !~ '^[0-9]{1,9}(\.[0-9]{1,4})?$' then raise exception 'El precio de compra de «%» no es válido.', v_cod; end if;
    if coalesce(f->>'stock_minimo', '') <> '' and (f->>'stock_minimo') !~ '^[0-9]{1,6}$' then raise exception 'El stock mínimo de «%» no es válido.', v_cod; end if;
    if coalesce(f->>'stock', '') <> '' and (f->>'stock') !~ '^[0-9]{1,6}$' then raise exception 'El stock de «%» no es válido (número entero, 0 o más).', v_cod; end if;
    if nullif(btrim(coalesce(f->>'codigo_barras', '')), '') is not null and exists (select 1 from public.productos
        where codigo <> v_cod and (codigo_barras = btrim(f->>'codigo_barras') or codigo = btrim(f->>'codigo_barras'))) then
      raise exception 'El código de barras de «%» ya está asignado a otro producto.', v_cod; end if;
    v_q := nullif(f->>'stock', '')::int; v_costo := coalesce(nullif(f->>'precio_compra', '')::numeric, 0);
    select * into v_prod from public.productos where codigo = v_cod;
    if not found then
      if coalesce(btrim(f->>'descripcion'), '') = '' then raise exception 'El producto nuevo «%» no tiene descripción.', v_cod; end if;
      if coalesce(f->>'precio', '') = '' then raise exception 'El producto nuevo «%» no tiene precio de venta.', v_cod; end if;
      insert into public.productos (codigo, codigo_barras, descripcion, tamano, precio_venta, stock_minimo)
      values (v_cod, nullif(btrim(coalesce(f->>'codigo_barras', '')), ''), btrim(f->>'descripcion'), coalesce(btrim(f->>'tamano'), ''),
              (f->>'precio')::numeric, coalesce(nullif(f->>'stock_minimo', '')::int, 5))
      returning * into v_prod;
      n_cat := n_cat + 1;
    else
      -- datos comunes a toda la empresa: solo se cambian los que vienen llenos
      update public.productos set descripcion = coalesce(nullif(btrim(f->>'descripcion'), ''), descripcion),
        precio_venta = coalesce(nullif(f->>'precio', '')::numeric, precio_venta),
        stock_minimo = coalesce(nullif(f->>'stock_minimo', '')::int, stock_minimo),
        tamano = coalesce(nullif(btrim(f->>'tamano'), ''), tamano),
        codigo_barras = coalesce(nullif(btrim(f->>'codigo_barras'), ''), codigo_barras), activo = true
      where id = v_prod.id;
    end if;
    select * into v_ss from public.stock_sucursal where producto_id = v_prod.id and sucursal_id = v_suc for update;
    if not found then
      -- producto nuevo en esta sucursal: el stock del Excel es su stock inicial
      insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio, ultimo_costo)
      values (v_prod.id, v_suc, coalesce(v_q, 0), v_costo, v_costo);
      if coalesce(v_q, 0) > 0 then
        insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
        values (v_prod.id, 'inicial', v_q, v_q, 'Carga de Excel', auth.uid(), v_suc);
      end if;
      n_suc := n_suc + 1;
    else
      if v_q is null or (p_modo = 'sumar' and v_q = 0) or (p_modo = 'reemplazar' and v_q = v_ss.stock) then
        v_new := v_ss.stock; n_igual := n_igual + 1;
      elsif p_modo = 'reemplazar' then
        v_new := v_q; n_rep := n_rep + 1;
      else
        v_new := v_ss.stock + v_q; n_sum := n_sum + 1;
      end if;
      v_dif := v_new - v_ss.stock;
      update public.stock_sucursal set stock = v_new,
        ultimo_costo = case when v_costo > 0 then v_costo else ultimo_costo end,
        costo_promedio = case
          when v_costo <= 0 then costo_promedio
          when p_modo = 'reemplazar' or costo_promedio <= 0 or v_ss.stock <= 0 or v_new <= 0 then v_costo
          else round((v_ss.stock * costo_promedio + v_dif * v_costo) / v_new, 4) end
      where producto_id = v_prod.id and sucursal_id = v_suc;
      if v_dif <> 0 then
        insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
        values (v_prod.id, 'ajuste', v_dif, v_new, case when p_modo = 'reemplazar' then 'Excel: reemplazar stock' else 'Excel: sumar stock' end, auth.uid(), v_suc);
      end if;
    end if;
  end loop;
  return jsonb_build_object('nuevos_empresa', n_cat, 'nuevos_sucursal', n_suc, 'reemplazados', n_rep, 'sumados', n_sum, 'sin_cambio', n_igual);
end $$;

create or replace function public.importar_productos(p_filas jsonb, p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare f jsonb; v_prod public.productos; v_nuevos int := 0; v_act int := 0; v_stock int; v_cod text; v_suc uuid; v_costo numeric(14,4);
begin
  if not public.tiene_acceso('Configuración>Exportación de Productos') then raise exception 'No tienes permiso para importar productos.'; end if;
  v_suc := public.sucursal_trabajo(p_sucursal_id);
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then raise exception 'El archivo no tiene filas para importar.'; end if;
  if jsonb_array_length(p_filas) > 5000 then raise exception 'El archivo tiene demasiadas filas (máximo 5000 por carga).'; end if;
  for f in select * from jsonb_array_elements(p_filas) loop
    v_cod := btrim(f->>'codigo');
    if coalesce(v_cod, '') = '' or length(v_cod) > 30 then raise exception 'Hay una fila sin código o con un código demasiado largo (máximo 30): «%».', left(coalesce(v_cod, ''), 40); end if;
    if coalesce(btrim(f->>'descripcion'), '') = '' or length(f->>'descripcion') > 200 then raise exception 'El producto «%» no tiene descripción o es demasiado larga (máximo 200).', v_cod; end if;
    if (f->>'precio') is null or (f->>'precio') !~ '^[0-9]{1,9}(\.[0-9]{1,4})?$' or (f->>'precio')::numeric <= 0 then raise exception 'El producto «%» no tiene un precio válido.', v_cod; end if;
    if coalesce(f->>'stock_minimo', '') <> '' and (f->>'stock_minimo') !~ '^[0-9]{1,6}$' then raise exception 'El stock mínimo de «%» no es válido.', v_cod; end if;
    if coalesce(f->>'stock_inicial', '') <> '' and (f->>'stock_inicial') !~ '^[0-9]{1,6}$' then raise exception 'El stock inicial de «%» no es válido.', v_cod; end if;
    if coalesce(f->>'precio_compra', '') <> '' and (f->>'precio_compra') !~ '^[0-9]{1,9}(\.[0-9]{1,4})?$' then raise exception 'El precio de compra de «%» no es válido.', v_cod; end if;
    v_costo := coalesce(nullif(f->>'precio_compra', '')::numeric, 0);
    select * into v_prod from public.productos where codigo = v_cod;
    if found then
      update public.productos set descripcion = f->>'descripcion', precio_venta = (f->>'precio')::numeric,
        stock_minimo = coalesce(nullif(f->>'stock_minimo', '')::int, stock_minimo),
        tamano = coalesce(nullif(f->>'tamano', ''), tamano),
        codigo_barras = coalesce(nullif(btrim(f->>'codigo_barras'), ''), codigo_barras)
      where id = v_prod.id;
      -- precio de compra de ESTA sucursal: queda como último costo (y como promedio si todavía no tenía)
      if v_costo > 0 then
        insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio, ultimo_costo) values (v_prod.id, v_suc, 0, v_costo, v_costo)
          on conflict (producto_id, sucursal_id) do update set ultimo_costo = v_costo,
            costo_promedio = case when public.stock_sucursal.costo_promedio > 0 then public.stock_sucursal.costo_promedio else v_costo end;
      end if;
      v_act := v_act + 1;
    else
      v_stock := coalesce(nullif(f->>'stock_inicial', '')::int, 0);
      insert into public.productos (codigo, codigo_barras, descripcion, tamano, precio_venta, stock_minimo)
      values (v_cod, nullif(btrim(coalesce(f->>'codigo_barras', '')), ''), f->>'descripcion', coalesce(f->>'tamano', ''),
              (f->>'precio')::numeric, coalesce(nullif(f->>'stock_minimo', '')::int, 5))
      returning * into v_prod;
      if v_stock > 0 or v_costo > 0 then
        insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio, ultimo_costo) values (v_prod.id, v_suc, v_stock, v_costo, v_costo)
          on conflict (producto_id, sucursal_id) do update set stock = public.stock_sucursal.stock + excluded.stock;
      end if;
      if v_stock > 0 then
        insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
        values (v_prod.id, 'inicial', v_stock, v_stock, 'Carga inicial', auth.uid(), v_suc);
      end if;
      v_nuevos := v_nuevos + 1;
    end if;
  end loop;
  return jsonb_build_object('nuevos', v_nuevos, 'actualizados', v_act);
end $$;

create or replace function public.guardar_cliente(p_id uuid, p_codigo text, p_nombre text, p_celular text, p_celular_ref text, p_maximo numeric, p_sucursal_id uuid default null, p_version int default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid()); v_old public.clientes; v_suc uuid;
begin
  if not public.tiene_acceso('Clientes') then raise exception 'No tienes permiso para modificar clientes.'; end if;
  if coalesce(btrim(p_codigo), '') = '' then raise exception 'Escribe el código.'; end if;
  if coalesce(btrim(p_nombre), '') = '' then raise exception 'Escribe el nombre.'; end if;
  if not public.num_valido(p_maximo) or p_maximo < 0 then raise exception 'Escribe el monto máximo de crédito.'; end if;
  if length(btrim(p_codigo)) > 30 then raise exception 'El código es demasiado largo (máximo 30 caracteres).'; end if;
  if length(btrim(p_nombre)) > 100 then raise exception 'El nombre es demasiado largo (máximo 100 caracteres).'; end if;
  if length(coalesce(p_celular, '')) > 30 or length(coalesce(p_celular_ref, '')) > 30 then raise exception 'El número de celular es demasiado largo.'; end if;
  select * into v_old from public.clientes where id = v_id;
  if found then
    if not (public.ve_todas() or v_old.sucursal_id = public.mi_sucursal()) then raise exception 'Ese cliente es de otra sucursal.'; end if;
    if p_version is not null and coalesce(v_old.version, 1) <> p_version then
      raise exception 'CONFLICTO: este cliente fue modificado por otra persona después de que lo abriste. Revisa los datos actuales antes de guardar de nuevo.'; end if;
    update public.clientes set nombre = btrim(p_nombre), celular = coalesce(p_celular, ''), celular_referencia = coalesce(p_celular_ref, ''),
      monto_maximo = p_maximo where id = v_id;
  else
    v_suc := public.sucursal_trabajo(p_sucursal_id);
    if exists (select 1 from public.clientes where codigo = btrim(p_codigo) and sucursal_id = v_suc) then raise exception 'Ese código ya existe en esta sucursal.'; end if;
    insert into public.clientes (id, codigo, nombre, celular, celular_referencia, monto_maximo, sucursal_id)
      values (v_id, btrim(p_codigo), btrim(p_nombre), coalesce(p_celular, ''), coalesce(p_celular_ref, ''), p_maximo, v_suc);
  end if;
  return v_id;
end $$;

create or replace function public.guardar_garantia(p_id uuid, p_nombre text, p_celular text, p_detalle text, p_estado text, p_sucursal_id uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid()); v_old public.garantias; v_suc uuid;
begin
  if not public.tiene_acceso('Punto de venta>Garantía') then raise exception 'No tienes permiso para registrar garantías.'; end if;
  if coalesce(btrim(p_nombre), '') = '' then raise exception 'Escribe el nombre.'; end if;
  if length(regexp_replace(coalesce(p_celular, ''), '\D', '', 'g')) < 7 then raise exception 'Escribe un número de celular válido.'; end if;
  if coalesce(btrim(p_detalle), '') = '' then raise exception 'Escribe el detalle.'; end if;
  if p_estado not in ('En custodia','Entregado') then raise exception 'Estado no válido.'; end if;
  if length(btrim(p_nombre)) > 100 or length(p_celular) > 30 or length(btrim(p_detalle)) > 500 then raise exception 'Hay un texto demasiado largo (nombre 100, celular 30, detalle 500 caracteres).'; end if;
  select * into v_old from public.garantias where id = v_id;
  if found then
    if not (public.ve_todas() or v_old.sucursal_id = public.mi_sucursal()) then raise exception 'Esa garantía es de otra sucursal.'; end if;
    update public.garantias set nombre = btrim(p_nombre), celular = btrim(p_celular), detalle = btrim(p_detalle), estado = p_estado,
      entregado_en = case when p_estado = 'Entregado' then coalesce(v_old.entregado_en, now()) else null end where id = v_id;
  else
    v_suc := public.sucursal_trabajo(p_sucursal_id);
    insert into public.garantias (id, nombre, celular, detalle, estado, entregado_en, usuario_id, sucursal_id)
    values (v_id, btrim(p_nombre), btrim(p_celular), btrim(p_detalle), p_estado, case when p_estado = 'Entregado' then now() end, auth.uid(), v_suc);
  end if;
  return v_id;
end $$;

create or replace function public.guardar_empresa(p_nombre text, p_slogan text, p_logo_url text, p_fondo_url text, p_colores jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tiene_acceso('Configuración>Datos de la empresa') then raise exception 'No tienes permiso para cambiar los datos de la empresa.'; end if;
  if coalesce(btrim(p_nombre), '') = '' then raise exception 'Escribe el nombre de la empresa.'; end if;
  if length(btrim(p_nombre)) > 100 or length(coalesce(p_slogan, '')) > 200 then raise exception 'El nombre (máximo 100) o el slogan (máximo 200) es demasiado largo.'; end if;
  if (coalesce(p_logo_url, '') <> '' and (p_logo_url !~ '^https?://' or length(p_logo_url) > 500)) or (coalesce(p_fondo_url, '') <> '' and (p_fondo_url !~ '^https?://' or length(p_fondo_url) > 500)) then
    raise exception 'La dirección de la imagen no es válida.'; end if;
  if p_colores is not null and (jsonb_typeof(p_colores) <> 'array' or jsonb_array_length(p_colores) not between 1 and 6
     or exists (select 1 from jsonb_array_elements_text(p_colores) c where c !~ '^#[0-9a-fA-F]{6}$')) then raise exception 'Los colores de la empresa no son válidos.'; end if;
  update public.empresa set nombre = btrim(p_nombre), slogan = coalesce(p_slogan, ''), logo_url = coalesce(p_logo_url, ''),
    fondo_url = coalesce(p_fondo_url, ''), colores = coalesce(p_colores, colores), actualizado_en = now() where id = 1;
end $$;

-- Crear o editar una sucursal
drop function if exists public.guardar_sucursal(uuid, text, text, text, text, boolean);
create or replace function public.guardar_sucursal(p_id uuid, p_codigo text, p_nombre text, p_direccion text, p_telefono text, p_activa boolean,
  p_fondo_url text default '', p_colores jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  if not public.tiene_acceso('Configuración>Sucursales') then raise exception 'No tienes permiso para administrar sucursales.'; end if;
  if coalesce(btrim(p_codigo), '') = '' then raise exception 'Escribe el código de la sucursal.'; end if;
  if coalesce(btrim(p_nombre), '') = '' then raise exception 'Escribe el nombre de la sucursal.'; end if;
  if p_colores is not null and (jsonb_typeof(p_colores) <> 'array' or jsonb_array_length(p_colores) not between 1 and 6
     or exists (select 1 from jsonb_array_elements_text(p_colores) c where c !~ '^#[0-9a-fA-F]{6}$')) then raise exception 'Los colores de la sucursal no son válidos.'; end if;
  if coalesce(p_fondo_url, '') <> '' and p_fondo_url !~ '^https?://' then raise exception 'La imagen de fondo no es válida.'; end if;
  if exists (select 1 from public.sucursales where id = v_id) then
    if exists (select 1 from public.sucursales where id <> v_id and lower(codigo) = lower(btrim(p_codigo))) then raise exception 'Ese código ya lo usa otra sucursal.'; end if;
    if p_activa is false then
      if (select count(*) from public.sucursales where activa and id <> v_id) = 0 then raise exception 'Debe quedar al menos una sucursal activa.'; end if;
      if exists (select 1 from public.perfiles where sucursal_id = v_id and activo) then
        raise exception 'Esta sucursal todavía tiene usuarios activos. Cámbialos de sucursal primero.'; end if;
    end if;
    update public.sucursales set codigo = btrim(p_codigo), nombre = btrim(p_nombre), direccion = coalesce(btrim(p_direccion), ''),
      telefono = coalesce(btrim(p_telefono), ''), activa = coalesce(p_activa, activa),
      fondo_url = coalesce(p_fondo_url, ''), colores = p_colores where id = v_id;
  else
    if exists (select 1 from public.sucursales where lower(codigo) = lower(btrim(p_codigo))) then raise exception 'Ese código ya lo usa otra sucursal.'; end if;
    insert into public.sucursales (id, codigo, nombre, direccion, telefono, fondo_url, colores) values (v_id, btrim(p_codigo), btrim(p_nombre), coalesce(btrim(p_direccion), ''), coalesce(btrim(p_telefono), ''), coalesce(p_fondo_url, ''), p_colores);
  end if;
  return v_id;
end $$;

-- Registro de auditoría de lo que llega desde un equipo (sin internet o con internet)
create or replace function public.registrar_sync(p_op uuid, p_dispositivo text, p_funcion text, p_etiqueta text, p_creada timestamptz, p_resultado text, p_detalle text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_op is null then return; end if;
  if p_resultado not in ('recibido','rechazado','conflicto') then return; end if;
  insert into public.sync_log (op_id, usuario_id, dispositivo, funcion, etiqueta, creada_cliente, resultado, detalle)
    values (p_op, auth.uid(), left(coalesce(p_dispositivo, ''), 80), left(coalesce(p_funcion, ''), 60), left(coalesce(p_etiqueta, ''), 120), p_creada, p_resultado, left(coalesce(p_detalle, ''), 300))
    on conflict (op_id) do update set resultado = excluded.resultado, detalle = excluded.detalle, recibida = now();
end $$;

-- Pasar mercadería de la sucursal de trabajo a otra sucursal
create or replace function public.traspasar_mercaderia(p_id_app uuid, p_destino uuid, p_items jsonb, p_nota text default '', p_sucursal_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid; v_tr public.traspasos; v_agg record; v_prod public.productos; v_so public.stock_sucursal; v_sd public.stock_sucursal;
  v_nd int; v_no int; v_cost numeric(14,4); v_nom_o text; v_nom_d text;
begin
  if not public.tiene_acceso('Inventario>Traspasos') then raise exception 'No tienes permiso para hacer traspasos.'; end if;
  if p_id_app is null then raise exception 'Falta el identificador de la operación.'; end if;
  select * into v_tr from public.traspasos where id_app = p_id_app;
  if found then return jsonb_build_object('id', v_tr.id, 'numero', v_tr.numero, 'repetido', true); end if;
  v_org := public.sucursal_trabajo(p_sucursal_id);
  if p_destino is null or p_destino = v_org then raise exception 'Elige una sucursal de destino distinta a la tuya.'; end if;
  select nombre into v_nom_d from public.sucursales where id = p_destino and activa;
  if not found then raise exception 'La sucursal de destino no existe o está desactivada.'; end if;
  select nombre into v_nom_o from public.sucursales where id = v_org;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Agrega productos al traspaso.'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where (e->>'cantidad') is null or (e->>'cantidad') !~ '^[0-9]{1,6}$' or (e->>'cantidad')::int < 1) then
    raise exception 'Cantidad no válida: debe ser un número entero mayor a cero.'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where not public.es_uuid(e->>'producto_id')) then raise exception 'Producto no encontrado.'; end if;

  -- 1) Se revisa y se bloquea el stock en orden fijo (producto y luego sucursal): evita bloqueos
  --    entre traspasos que van en sentido contrario. Si algo falla, no se gasta ningún número.
  for v_agg in select (e->>'producto_id')::uuid as pid, sum((e->>'cantidad')::int) as q
               from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    select * into v_prod from public.productos where id = v_agg.pid and activo;
    if not found then raise exception 'Producto no encontrado.'; end if;
    insert into public.stock_sucursal (producto_id, sucursal_id, stock, costo_promedio) values (v_agg.pid, p_destino, 0, 0) on conflict do nothing;
    perform 1 from public.stock_sucursal where producto_id = v_agg.pid and sucursal_id in (v_org, p_destino) order by sucursal_id for update;
    select * into v_so from public.stock_sucursal where producto_id = v_agg.pid and sucursal_id = v_org;
    if not found or v_so.stock < v_agg.q then
      raise exception 'Stock insuficiente de %: en tu sucursal quedan %.', v_prod.descripcion, coalesce(v_so.stock, 0); end if;
  end loop;

  insert into public.traspasos (id_app, origen_id, destino_id, usuario_id, nota)
    values (p_id_app, v_org, p_destino, auth.uid(), left(coalesce(btrim(p_nota), ''), 200)) returning * into v_tr;

  -- 2) Se mueve la mercadería. El costo que viaja es el de la ÚLTIMA COMPRA del producto en la sucursal de origen; el destino lo toma como su último costo.
  for v_agg in select (e->>'producto_id')::uuid as pid, sum((e->>'cantidad')::int) as q
               from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    select * into v_so from public.stock_sucursal where producto_id = v_agg.pid and sucursal_id = v_org;
    select * into v_sd from public.stock_sucursal where producto_id = v_agg.pid and sucursal_id = p_destino;
    v_cost := case when v_so.ultimo_costo > 0 then v_so.ultimo_costo else v_so.costo_promedio end; v_no := v_so.stock - v_agg.q; v_nd := v_sd.stock + v_agg.q;
    update public.stock_sucursal set stock = v_no where producto_id = v_agg.pid and sucursal_id = v_org;
    update public.stock_sucursal set stock = v_nd, costo_promedio = case when v_sd.stock <= 0 or v_nd <= 0 then v_cost else (v_sd.stock * v_sd.costo_promedio + v_agg.q * v_cost) / v_nd end, ultimo_costo = v_cost
      where producto_id = v_agg.pid and sucursal_id = p_destino;
    insert into public.traspaso_items (traspaso_id, producto_id, cantidad, costo_unitario) values (v_tr.id, v_agg.pid, v_agg.q, v_cost);
    insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
      values (v_agg.pid, 'traspaso_salida', -v_agg.q, v_no, 'Traspaso ' || v_tr.numero || ' a ' || v_nom_d, auth.uid(), v_org);
    insert into public.movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia, usuario_id, sucursal_id)
      values (v_agg.pid, 'traspaso_entrada', v_agg.q, v_nd, 'Traspaso ' || v_tr.numero || ' desde ' || v_nom_o, auth.uid(), p_destino);
  end loop;
  return jsonb_build_object('id', v_tr.id, 'numero', v_tr.numero);
end $$;

-- ---------------------------------------------------------------------
-- 6. USUARIOS (se crean desde dentro del programa, sin tocar Supabase)
-- ---------------------------------------------------------------------
create or replace function public.crear_usuario_interno(p_correo text, p_clave text, p_rol text, p_claves text[], p_sucursal_id uuid default null) returns uuid
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid := gen_random_uuid(); v_mail text := lower(btrim(p_correo)); c text; v_suc uuid;
begin
  if v_mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'Escribe un correo electrónico válido.'; end if;
  if exists (select 1 from auth.users where lower(email) = v_mail) then raise exception 'Ese correo ya está registrado.'; end if;
  if p_clave !~ '^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{6}$' then raise exception 'La contraseña debe tener 6 caracteres, con letras y números.'; end if;
  select id into v_suc from public.sucursales
    where activa and (p_sucursal_id is null or id = p_sucursal_id) order by creado_en, codigo limit 1;
  if v_suc is null then raise exception 'Elige una sucursal válida para el usuario.'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_mail,
          extensions.crypt(p_clave, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
          now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, 'email',
          jsonb_build_object('sub', v_id::text, 'email', v_mail, 'email_verified', true, 'phone_verified', false), now(), now(), now());
  insert into public.perfiles (id, correo, nombre, rol, sucursal_id) values (v_id, v_mail, initcap(split_part(v_mail, '@', 1)), coalesce(p_rol, 'Personalizado'), v_suc);
  foreach c in array coalesce(p_claves, '{}') loop
    if c = any (public.claves_todas()) then insert into public.perfil_accesos (perfil_id, clave) values (v_id, c) on conflict do nothing; end if;
  end loop;
  return v_id;
end $$;

create or replace function public.admin_crear_usuario(p_correo text, p_clave text, p_rol text, p_claves text[], p_sucursal_id uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not public.tiene_acceso('Configuración>Usuarios') then raise exception 'No tienes permiso para crear usuarios.'; end if;
  if coalesce(array_length(p_claves, 1), 0) = 0 then raise exception 'Asigna al menos un módulo.'; end if;
  if p_sucursal_id is null then raise exception 'Elige la sucursal del usuario.'; end if;
  -- solo quien ve todas las sucursales puede dar ese permiso a otro usuario
  if 'Configuración>Ver todas las sucursales' = any (p_claves) and not public.ve_todas() then
    raise exception 'Solo quien ve todas las sucursales puede dar ese permiso.'; end if;
  if not public.ve_todas() and p_sucursal_id <> public.mi_sucursal() then
    raise exception 'Solo puedes crear usuarios en tu propia sucursal.'; end if;
  return public.crear_usuario_interno(p_correo, p_clave, p_rol, p_claves, p_sucursal_id);
end $$;

create or replace function public.admin_actualizar_usuario(p_id uuid, p_clave text, p_rol text, p_claves text[], p_activo boolean, p_sucursal_id uuid default null) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare c text; v_suc uuid;
begin
  if not public.tiene_acceso('Configuración>Usuarios') then raise exception 'No tienes permiso para modificar usuarios.'; end if;
  if coalesce(array_length(p_claves, 1), 0) = 0 then raise exception 'Asigna al menos un módulo.'; end if;
  if not exists (select 1 from public.perfiles where id = p_id) then raise exception 'Usuario no encontrado.'; end if;
  if p_id = auth.uid() and (p_activo is false or not ('Configuración>Usuarios' = any (p_claves))) then
    raise exception 'No puedes quitarte a ti mismo el acceso a Usuarios ni desactivarte.'; end if;
  if p_id = auth.uid() and not ('Configuración>Ver todas las sucursales' = any (p_claves)) and public.ve_todas() then
    raise exception 'No puedes quitarte a ti mismo el permiso de ver todas las sucursales.'; end if;
  if 'Configuración>Ver todas las sucursales' = any (p_claves) and not public.ve_todas() then
    raise exception 'Solo quien ve todas las sucursales puede dar ese permiso.'; end if;
  select sucursal_id into v_suc from public.perfiles where id = p_id;
  if not public.ve_todas() and v_suc <> public.mi_sucursal() then raise exception 'Ese usuario es de otra sucursal.'; end if;
  if p_sucursal_id is not null and p_sucursal_id <> v_suc then
    if not public.ve_todas() then raise exception 'Solo quien ve todas las sucursales puede cambiar a un usuario de sucursal.'; end if;
    if not exists (select 1 from public.sucursales where id = p_sucursal_id and activa) then raise exception 'La sucursal elegida no existe o está desactivada.'; end if;
    v_suc := p_sucursal_id;
  end if;
  if coalesce(p_clave, '') <> '' then
    if p_clave !~ '^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{6}$' then raise exception 'La contraseña debe tener 6 caracteres, con letras y números.'; end if;
    update auth.users set encrypted_password = extensions.crypt(p_clave, extensions.gen_salt('bf')), updated_at = now() where id = p_id;
  end if;
  update public.perfiles set rol = coalesce(p_rol, rol), activo = coalesce(p_activo, activo), sucursal_id = v_suc where id = p_id;
  delete from public.perfil_accesos where perfil_id = p_id;
  foreach c in array p_claves loop
    if c = any (public.claves_todas()) then insert into public.perfil_accesos (perfil_id, clave) values (p_id, c) on conflict do nothing; end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 7. ROLES DE EJEMPLO
-- ---------------------------------------------------------------------
insert into public.roles_plantilla (rol, descripcion, claves) values
 ('Administrador','Acceso total al sistema, a todas las sucursales y a su configuración.', public.claves_todas()),
 ('Supervisor','Supervisa ventas, inventario, compras y clientes de su sucursal; autoriza anulaciones y revisa los reportes.',
   array['Punto de venta','Punto de venta>Ventas','Punto de venta>Garantía','Productos','Productos>Catálogo','Productos>Códigos de barras','Inventario','Inventario>Existencias y mermas','Inventario>Control de inventario físico','Inventario>Traspasos','Clientes','Compras','Proveedores','Caja','Caja>Registrar gastos','Caja>Anular gastos','Reportes','Configuración','Configuración>Anulación de recibos','Configuración>Manuales']),
 ('Contador','Revisa arqueos, gastos, compras, deudas de clientes y reportes; prepara el cierre mensual. No vende ni mueve stock.',
   array['Productos','Productos>Catálogo','Clientes','Compras','Proveedores','Caja','Caja>Registrar gastos','Caja>Anular gastos','Reportes']),
 ('Promotor','Cuida los productos: catálogo, etiquetas, compras a proveedores, existencias, mermas, conteos y traspasos.',
   array['Productos','Productos>Catálogo','Productos>Códigos de barras','Inventario','Inventario>Existencias y mermas','Inventario>Control de inventario físico','Inventario>Traspasos','Compras','Proveedores']),
 ('Vendedor de Caja','Atiende al cliente: vende, cobra, registra garantías y consulta clientes.',
   array['Punto de venta','Punto de venta>Ventas','Punto de venta>Garantía','Clientes'])
on conflict (rol) do update set descripcion = excluded.descripcion, claves = excluded.claves;

-- Roles nuevos: se retiran las plantillas anteriores y se actualizan las etiquetas de los usuarios (sus permisos no cambian)
delete from public.roles_plantilla where rol in ('Cajero / Vendedor','Encargado de inventario','Comprador');
update public.perfiles set rol = 'Vendedor de Caja' where rol = 'Cajero / Vendedor';
update public.perfiles set rol = 'Personalizado' where rol in ('Encargado de inventario','Comprador');

-- Quien ya podía hacer compras (y los administradores) recibe el permiso de Proveedores
insert into public.perfil_accesos (perfil_id, clave)
  select p.id, 'Proveedores' from public.perfiles p
   where p.rol = 'Administrador' or exists (select 1 from public.perfil_accesos a where a.perfil_id = p.id and a.clave = 'Compras')
  on conflict do nothing;

-- Administradores y supervisores reciben los permisos de Caja (se pueden quitar desde Usuarios)
insert into public.perfil_accesos (perfil_id, clave)
  select p.id, k from public.perfiles p, unnest(array['Caja','Caja>Registrar gastos','Caja>Anular gastos']) k
   where p.rol in ('Administrador','Supervisor')
  on conflict do nothing;

-- Si ya tenías administradores de antes, reciben los permisos nuevos de sucursales
insert into public.perfil_accesos (perfil_id, clave)
  select p.id, k from public.perfiles p, unnest(array['Inventario>Traspasos','Configuración>Sucursales','Configuración>Ver todas las sucursales']) k
  where p.rol = 'Administrador' on conflict do nothing;

-- ---------------------------------------------------------------------
-- 7b. RESTAURAR UNA COPIA DE SEGURIDAD (todo o nada)
--     Si algo falla, la base de datos queda exactamente como estaba.
-- ---------------------------------------------------------------------
create or replace function public.restaurar_respaldo(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_borrar text[] := array['recibo_pagos','recibo_items','anulaciones','cliente_movimientos','traspaso_items','traspasos','compra_items','compras',
    'mermas','control_fisico_items','controles_fisicos','garantias','movimientos_inventario','recibos','stock_sucursal','clientes','productos','gastos_caja','proveedores'];
  v_cargar text[] := array['productos','clientes','stock_sucursal','recibos','recibo_items','recibo_pagos','cliente_movimientos','anulaciones','proveedores','gastos_caja','compras',
    'compra_items','mermas','controles_fisicos','control_fisico_items','garantias','movimientos_inventario','traspasos','traspaso_items'];
  v_t text; v_cols text; v_set text; v_n int; v_res jsonb := '{}'::jsonb; v_tab jsonb; v_seq text; v_max bigint; r record;
begin
  if not (public.tiene_acceso('Configuración>Respaldo y sin internet') and public.tiene_acceso('Configuración>Ver todas las sucursales')) then
    raise exception 'No tienes permiso para restaurar copias de seguridad.'; end if;
  if p_datos is null or p_datos->>'formato' is distinct from 'micromercado-datos' then raise exception 'El archivo no es una copia de seguridad de Micromercado.'; end if;
  if coalesce((p_datos->>'version')::int, 0) <> 2 then raise exception 'Esta copia es de una versión del sistema que no es compatible (versión %).', coalesce(p_datos->>'version', '?'); end if;
  v_tab := p_datos->'tablas';
  if v_tab is null or jsonb_typeof(v_tab) <> 'object' then raise exception 'La copia de seguridad está incompleta.'; end if;
  -- copias hechas antes de existir Proveedores: se cargan sin proveedores
  if v_tab->'proveedores' is null then v_tab := v_tab || jsonb_build_object('proveedores', '[]'::jsonb); end if;
  -- copias hechas antes de existir Caja: se cargan sin gastos
  if v_tab->'gastos_caja' is null then v_tab := v_tab || jsonb_build_object('gastos_caja', '[]'::jsonb); end if;
  foreach v_t in array v_cargar || array['sucursales','empresa'] loop
    if jsonb_typeof(v_tab->v_t) is distinct from 'array' then raise exception 'La copia de seguridad está incompleta: falta «%».', v_t; end if;
  end loop;
  if jsonb_array_length(v_tab->'sucursales') = 0 then raise exception 'La copia de seguridad no tiene sucursales.'; end if;
  -- mientras dura la restauración nadie más puede cambiar estos datos
  lock table public.productos, public.clientes, public.stock_sucursal, public.recibos, public.recibo_items, public.recibo_pagos,
    public.cliente_movimientos, public.anulaciones, public.proveedores, public.gastos_caja, public.compras, public.compra_items, public.mermas, public.controles_fisicos,
    public.control_fisico_items, public.garantias, public.movimientos_inventario, public.traspasos, public.traspaso_items,
    public.sucursales, public.empresa in access exclusive mode;
  foreach v_t in array v_borrar loop execute format('delete from public.%I', v_t); end loop;
  -- sucursales y empresa se actualizan (los usuarios dependen de ellas)
  foreach v_t in array array['sucursales','empresa'] loop
    select string_agg(format('%I', attname), ',' order by attnum), string_agg(format('%1$I = excluded.%1$I', attname), ',' order by attnum) filter (where attname <> 'id')
      into v_cols, v_set from pg_attribute where attrelid = format('public.%I', v_t)::regclass and attnum > 0 and not attisdropped;
    execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict (id) do update set %s', v_t, v_cols, v_cols, v_t, v_set) using v_tab->v_t;
  end loop;
  foreach v_t in array v_cargar loop
    execute format('insert into public.%I overriding system value select * from jsonb_populate_recordset(null::public.%I, $1)', v_t, v_t) using v_tab->v_t;
    execute format('select count(*) from public.%I', v_t) into v_n;
    if v_n <> jsonb_array_length(v_tab->v_t) then raise exception 'La verificación de «%» falló: se esperaban % y se cargaron %.', v_t, jsonb_array_length(v_tab->v_t), v_n; end if;
    v_res := v_res || jsonb_build_object(v_t, v_n);
  end loop;
  -- copias antiguas (sin registro de proveedores): se reconstruye con los nombres escritos en las compras
  insert into public.proveedores (nombre)
    select distinct on (lower(btrim(proveedor))) btrim(proveedor) from public.compra_items
     where proveedor_id is null and btrim(coalesce(proveedor, '')) <> '' order by lower(btrim(proveedor)), id desc
    on conflict do nothing;
  update public.compra_items ci set proveedor_id = p.id from public.proveedores p
   where ci.proveedor_id is null and btrim(coalesce(ci.proveedor, '')) <> '' and lower(btrim(ci.proveedor)) = lower(p.nombre);
  -- contadores para que los números siguientes continúen sin repetirse
  select coalesce(max(numero), 1000) into v_max from public.recibos;
  perform setval('public.recibo_numero_seq', v_max + 1, false);
  for r in select c.table_name, c.column_name from information_schema.columns c where c.table_schema = 'public' and c.table_name = any (v_cargar) and c.is_identity = 'YES' loop
    v_seq := pg_get_serial_sequence(format('public.%I', r.table_name), r.column_name);
    if v_seq is not null then
      execute format('select max(%I) from public.%I', r.column_name, r.table_name) into v_max;
      if v_max is null then perform setval(v_seq, 1, false); else perform setval(v_seq, v_max, true); end if;
    end if;
  end loop;
  if not exists (select 1 from public.sucursales where activa) then raise exception 'La copia no deja ninguna sucursal activa.'; end if;
  return v_res;
end $$;

-- ---------------------------------------------------------------------
-- 8. PERMISOS DE LAS FUNCIONES (solo usuarios con sesión iniciada)
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (array['proximo_recibo','registrar_venta','anular_recibo','modificar_anulacion',
             'guardar_compra','guardar_proveedor','registrar_gasto','anular_gasto','registrar_merma','registrar_abono','guardar_control_fisico','guardar_producto','importar_productos','importar_inventario','agregar_producto_sucursal','quitar_producto_sucursal','borrar_producto',
             'guardar_cliente','guardar_garantia','guardar_empresa','admin_crear_usuario','admin_actualizar_usuario','usuario_activo','tiene_acceso',
             'mi_sucursal','ve_todas','sucursal_trabajo','guardar_sucursal','traspasar_mercaderia','restaurar_respaldo','registrar_sync'])
  loop
    execute format('revoke all on function %s from public, anon', r.f);
    execute format('grant execute on function %s to authenticated', r.f);
  end loop;
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (array['crear_usuario_interno','validar_codigos_producto'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 9. CARPETA DE IMÁGENES (logo, fondo y fotos de productos)
-- ---------------------------------------------------------------------
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('imagenes', 'imagenes', true, 5242880, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
  drop policy if exists "imagenes_ver" on storage.objects;
  drop policy if exists "imagenes_subir" on storage.objects;
  drop policy if exists "imagenes_cambiar" on storage.objects;
  drop policy if exists "imagenes_borrar" on storage.objects;
  create policy "imagenes_ver" on storage.objects for select using (bucket_id = 'imagenes');
  create policy "imagenes_subir" on storage.objects for insert to authenticated with check (bucket_id = 'imagenes' and (public.tiene_acceso('Productos>Catálogo') or public.tiene_acceso('Configuración>Datos de la empresa')));
  create policy "imagenes_cambiar" on storage.objects for update to authenticated using (bucket_id = 'imagenes' and (public.tiene_acceso('Productos>Catálogo') or public.tiene_acceso('Configuración>Datos de la empresa')));
  create policy "imagenes_borrar" on storage.objects for delete to authenticated using (bucket_id = 'imagenes' and (public.tiene_acceso('Productos>Catálogo') or public.tiene_acceso('Configuración>Datos de la empresa')));
exception when others then
  raise notice 'AVISO: no se pudo crear la carpeta de imágenes automáticamente. Créala a mano: Storage > New bucket > nombre: imagenes > marcar "Public bucket".';
end $$;

-- ---------------------------------------------------------------------
-- 10. TU USUARIO ADMINISTRADOR (único usuario inicial)
-- ---------------------------------------------------------------------
do $$
declare v_mail text; v_clave text;
begin
  select v into v_mail from public._instalacion where k = 'admin_correo';
  select v into v_clave from public._instalacion where k = 'admin_clave';
  if v_mail is null or v_clave is null then
    raise notice 'Ya no hay datos de administrador pendientes (el administrador ya fue creado antes).';
  elsif exists (select 1 from public.perfiles where rol = 'Administrador') then
    raise notice 'Ya existe un administrador. No se creó otro.';
    delete from public._instalacion where k in ('admin_correo', 'admin_clave');
  else
    perform public.crear_usuario_interno(v_mail, v_clave, 'Administrador', public.claves_todas(), null);
    delete from public._instalacion where k in ('admin_correo', 'admin_clave');
    raise notice 'LISTO: administrador creado con el correo %.', v_mail;
  end if;
end $$;
