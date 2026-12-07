-- =============================================================
-- RCA IMPORT · Seguridad de reservas (diciembre 2026)
-- 1) Límite de intentos fallidos al consultar una reserva por código
--    (evita que alguien pruebe miles de códigos para sacar datos).
-- 2) La consulta pública ya no devuelve la ruta/URL del comprobante.
-- 3) Se quita el acceso público a la función antigua que no se usa.
-- La respuesta para estado-pedido y reserva-confirmada no cambia.
-- =============================================================

create table if not exists public.reservation_lookup_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  created_at timestamptz not null default now()
);

create index if not exists reservation_lookup_attempts_ip_time
  on public.reservation_lookup_attempts (ip, created_at desc);

alter table public.reservation_lookup_attempts enable row level security;
revoke all on public.reservation_lookup_attempts from anon, authenticated;

create or replace function public.get_public_reservation_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_headers json;
  v_ip text;
  v_fails integer;
  v_result jsonb;
begin
  if length(v_code) < 6 or length(v_code) > 40 then
    return null;
  end if;

  begin
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    v_headers := null;
  end;

  v_ip := btrim(split_part(coalesce(
    v_headers ->> 'cf-connecting-ip',
    v_headers ->> 'x-forwarded-for',
    v_headers ->> 'x-real-ip',
    ''), ',', 1));

  if v_ip <> '' then
    select count(*) into v_fails
    from reservation_lookup_attempts
    where ip = v_ip
      and created_at > now() - interval '15 minutes';

    if v_fails >= 15 then
      raise exception 'Demasiados intentos. Espera unos minutos e intenta nuevamente.'
        using errcode = 'P0001';
    end if;
  end if;

  select jsonb_build_object(
    'reservation', to_jsonb(r) - 'payment_proof_url' - 'payment_proof_path',
    'items', coalesce(
      (select jsonb_agg(to_jsonb(ri) order by ri.created_at asc)
         from reservation_items ri
        where ri.reservation_id = r.id),
      '[]'::jsonb)
  )
  into v_result
  from reservations r
  where r.id = v_code
  limit 1;

  if v_result is null then
    if v_ip <> '' then
      insert into reservation_lookup_attempts (ip) values (v_ip);
      delete from reservation_lookup_attempts
       where created_at < now() - interval '1 day';
    end if;
    return null;
  end if;

  return v_result;
end;
$function$;

grant execute on function public.get_public_reservation_by_code(text) to anon, authenticated;

-- Función antigua, no la usa la web: deja de ser pública.
revoke execute on function public.get_reservation_by_code(text) from public, anon, authenticated;
