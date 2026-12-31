-- =============================================================
-- RCA IMPORT · Catálogo de seminuevos con fotos y videos reales
-- Cada fila es UN equipo físico (único), con sus propias fotos.
-- Lectura pública solo de los visibles; todo lo demás, solo el admin.
-- =============================================================

create table if not exists public.seminuevos (
  id bigint generated always as identity primary key,
  model text not null,                      -- iPhone 14 Pro Max
  storage text not null default '',         -- 256 GB
  color text not null default '',           -- Morado oscuro
  battery_health integer check (battery_health between 0 and 100),
  grade text not null default 'Muy bueno'
    check (grade in ('Como nuevo', 'Excelente', 'Muy bueno', 'Bueno')),
  price numeric(10, 2) not null check (price >= 0),
  old_price numeric(10, 2) check (old_price >= 0),  -- precio antes (opcional)
  details text not null default '',         -- observaciones del equipo
  checks jsonb not null default '[]'::jsonb,   -- ["Face ID operativo", ...]
  includes text not null default '',        -- Caja, cable
  warranty text not null default '',        -- 30 días de garantía
  photos jsonb not null default '[]'::jsonb,   -- URLs, la primera es la portada
  video_url text not null default '',
  status text not null default 'disponible'
    check (status in ('disponible', 'reservado', 'vendido')),
  visible boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists seminuevos_listado
  on public.seminuevos (visible, status, position, created_at desc);

alter table public.seminuevos enable row level security;

drop policy if exists "Public read visible seminuevos" on public.seminuevos;
create policy "Public read visible seminuevos"
  on public.seminuevos for select
  to anon, authenticated
  using (visible = true or public.is_admin());

drop policy if exists "Admin insert seminuevos" on public.seminuevos;
create policy "Admin insert seminuevos"
  on public.seminuevos for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admin update seminuevos" on public.seminuevos;
create policy "Admin update seminuevos"
  on public.seminuevos for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin delete seminuevos" on public.seminuevos;
create policy "Admin delete seminuevos"
  on public.seminuevos for delete
  to authenticated
  using (public.is_admin());

grant select on public.seminuevos to anon, authenticated;
grant insert, update, delete on public.seminuevos to authenticated;
