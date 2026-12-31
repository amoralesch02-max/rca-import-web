"use client";

import {
  getPublicSeminuevos,
  type Seminuevo,
} from "@/lib/supabase-seminuevos";
import { ArrowUpRight, Camera } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Accesos a la página de Seminuevos reales desde la tienda principal.
 * El botón abre /seminuevos en OTRA pestaña del navegador.
 * Solo aparecen cuando hay al menos un equipo publicado (disponible o
 * reservado), para no mandar a nadie a una página vacía.
 */

const SEMINUEVOS_URL = "/seminuevos";
export const SEMINUEVOS_BUTTON_TEXT = "Ver seminuevos reales";

let previewPromise: Promise<Seminuevo[]> | null = null;

function useSeminuevosPreview() {
  const [items, setItems] = useState<Seminuevo[] | null>(null);

  useEffect(() => {
    let active = true;

    if (!previewPromise) {
      previewPromise = getPublicSeminuevos().then((all) =>
        all.filter((item) => item.status !== "vendido")
      );
    }

    previewPromise.then((list) => {
      if (active) setItems(list);
    });

    return () => {
      active = false;
    };
  }, []);

  return items;
}

function OpenButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={SEMINUEVOS_URL}
      target="_blank"
      rel="noopener"
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#0f9d6b] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/20 transition hover:bg-[#0b7f57] ${className}`}
    >
      {SEMINUEVOS_BUTTON_TEXT}
      <ArrowUpRight size={17} />
    </a>
  );
}

/** Bloque destacado del inicio, con fotos reales de los equipos. */
export function SeminuevosTeaser() {
  const items = useSeminuevosPreview();

  if (!items || items.length === 0) {
    return null;
  }

  const covers = items.map((item) => item.photos[0]).filter(Boolean).slice(0, 3);

  return (
    <section className="mx-auto max-w-7xl px-5 pb-10 md:px-6 md:pb-14">
      <div className="relative grid items-center gap-8 overflow-hidden rounded-3xl bg-[#16140f] p-7 text-[#f4f1ea] md:grid-cols-[1.1fr_1fr] md:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#0f9d6b]/25 blur-3xl"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6ee7b7]">
            <Camera size={13} />
            Fotos reales
          </span>
          <h2 className="mt-4 text-2xl font-bold leading-tight md:text-4xl">
            Seminuevos con fotos reales
          </h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/70">
            Mira cada equipo tal como lo vas a recibir: batería, estado y
            detalles, con sus propias fotos y video.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <OpenButton />
            <span className="text-xs text-white/50">
              {items.length} {items.length === 1 ? "equipo publicado" : "equipos publicados"} · se abre en otra pestaña
            </span>
          </div>
        </div>

        {covers.length > 0 && (
          <div className="relative mx-auto flex h-56 w-full max-w-sm items-center justify-center md:h-64">
            {covers.map((src, index) => (
              <img
                key={src}
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute h-48 w-36 rounded-2xl border-4 border-[#f4f1ea] object-cover shadow-2xl md:h-56 md:w-40"
                style={{
                  transform: `translateX(${(index - (covers.length - 1) / 2) * 70}px) rotate(${(index - (covers.length - 1) / 2) * 7}deg)`,
                  zIndex: index === Math.floor(covers.length / 2) ? 3 : 1,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Recuadro pequeño para la página de un producto seminuevo. */
export function SeminuevosInlineLink() {
  const items = useSeminuevosPreview();

  if (!items || items.length === 0) {
    return null;
  }

  return (
    <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-[#16140f] p-4 text-[#f4f1ea] sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-bold">¿Quieres ver el equipo real?</p>
        <p className="mt-0.5 text-xs leading-5 text-white/65">
          Mira nuestros seminuevos con fotos y video de cada equipo.
        </p>
      </div>
      <OpenButton className="shrink-0 px-5 py-2.5" />
    </div>
  );
}
