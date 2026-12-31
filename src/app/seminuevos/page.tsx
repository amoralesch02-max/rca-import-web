"use client";

import SeminuevoCard from "@/components/seminuevos/SeminuevoCard";
import {
  SeminuevosFooter,
  SeminuevosHeader,
} from "@/components/seminuevos/SeminuevosChrome";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import {
  getPublicSeminuevos,
  type Seminuevo,
} from "@/lib/supabase-seminuevos";
import { getWhatsappUrl } from "@/lib/store-settings";
import { useStoreSettings } from "@/lib/use-store-settings";
import { BatteryCharging, Camera, MessageCircle, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type SortKey = "recomendados" | "menor" | "mayor" | "bateria";

const SORT_LABELS: Record<SortKey, string> = {
  recomendados: "Recomendados",
  menor: "Menor precio",
  mayor: "Mayor precio",
  bateria: "Mejor batería",
};

const STATUS_RANK = { disponible: 0, reservado: 1, vendido: 2 } as const;

export default function SeminuevosPage() {
  const settings = useStoreSettings();
  const [items, setItems] = useState<Seminuevo[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [model, setModel] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sort, setSort] = useState<SortKey>("recomendados");

  useEffect(() => {
    let active = true;

    getPublicSeminuevos().then((data) => {
      if (!active) return;
      setItems(data);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  /** Chips de modelos, de los que tienen más equipos disponibles a menos */
  const models = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (item.status !== "vendido") {
        counts.set(item.model, (counts.get(item.model) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name);
  }, [items]);

  const visibleItems = useMemo(() => {
    const text = query.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (model && item.model !== model) return false;
      if (onlyAvailable && item.status !== "disponible") return false;
      if (!text) return true;
      return [item.model, item.storage, item.color, item.grade]
        .join(" ")
        .toLowerCase()
        .includes(text);
    });

    if (sort === "recomendados") return filtered;

    return [...filtered].sort((a, b) => {
      const byStatus = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (byStatus !== 0) return byStatus;
      if (sort === "menor") return a.price - b.price;
      if (sort === "mayor") return b.price - a.price;
      return (b.batteryHealth ?? -1) - (a.batteryHealth ?? -1);
    });
  }, [items, model, onlyAvailable, query, sort]);

  const availableCount = items.filter((item) => item.status === "disponible").length;
  const hasFilters = Boolean(query || model || onlyAvailable);

  const askUrl = getWhatsappUrl(
    settings.whatsappMain,
    "Hola RCA IMPORT 👋, quisiera saber qué iPhones seminuevos tienen disponibles hoy."
  );

  return (
    <main>
      <SeminuevosHeader />

      {/* ============ Portada ============ */}
      <section className="sn-hero border-b border-[var(--sn-line)]">
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-12 md:pb-14 md:pt-16">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--sn-line)] bg-[var(--sn-card)] px-3 py-1 text-xs font-semibold text-[var(--sn-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--sn-accent)]" />
            {loading
              ? "Cargando equipos…"
              : `${availableCount} ${availableCount === 1 ? "equipo disponible" : "equipos disponibles"}`}
          </p>

          <h1 className="sn-display mt-5 max-w-3xl text-4xl font-bold leading-[1.05] md:text-6xl">
            Seminuevos reales.{" "}
            <span className="text-[var(--sn-accent)]">Fotos reales.</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--sn-muted)] md:text-lg">
            Cada equipo está fotografiado tal como lo vas a recibir. Ves su
            batería, su estado y sus detalles antes de comprar: sin fotos de
            catálogo.
          </p>

          <ul className="mt-7 grid max-w-3xl gap-3 sm:grid-cols-3">
            {[
              { icon: Camera, text: "Fotos y video del equipo exacto" },
              { icon: BatteryCharging, text: "Batería y estado a la vista" },
              { icon: MessageCircle, text: "Atención directa por WhatsApp" },
            ].map((item) => (
              <li
                key={item.text}
                className="flex items-center gap-3 rounded-2xl border border-[var(--sn-line)] bg-[var(--sn-card)] px-4 py-3 text-sm font-semibold"
              >
                <item.icon size={18} className="shrink-0 text-[var(--sn-accent)]" />
                {item.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ============ Filtros ============ */}
      <section className="mx-auto max-w-6xl px-5 pt-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="flex h-12 flex-1 items-center gap-3 rounded-full border border-[var(--sn-line)] bg-[var(--sn-card)] px-5 focus-within:border-[var(--sn-ink)]">
            <Search size={18} className="shrink-0 text-[var(--sn-muted)]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Busca por modelo, capacidad o color"
              aria-label="Buscar seminuevos"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--sn-muted)]"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOnlyAvailable((value) => !value)}
              aria-pressed={onlyAvailable}
              className={`h-12 rounded-full border px-5 text-sm font-semibold transition ${
                onlyAvailable
                  ? "border-[var(--sn-accent)] bg-[var(--sn-accent)] text-white"
                  : "border-[var(--sn-line)] bg-[var(--sn-card)] hover:border-[var(--sn-ink)]"
              }`}
            >
              Solo disponibles
            </button>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              aria-label="Ordenar"
              className="h-12 rounded-full border border-[var(--sn-line)] bg-[var(--sn-card)] px-4 text-sm font-semibold outline-none focus:border-[var(--sn-ink)]"
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <option key={key} value={key}>
                  {SORT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {models.length > 1 && (
          <div className="sn-scroll -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
            {["", ...models].map((name) => (
              <button
                key={name || "todos"}
                type="button"
                onClick={() => setModel(name)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  model === name
                    ? "bg-[var(--sn-ink)] text-[var(--sn-paper)]"
                    : "bg-[var(--sn-card)] text-[var(--sn-muted)] ring-1 ring-[var(--sn-line)] hover:text-[var(--sn-ink)]"
                }`}
              >
                {name || "Todos"}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ============ Equipos ============ */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-6">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-3xl border border-[var(--sn-line)] bg-[var(--sn-card)]"
              >
                <div className="aspect-[4/5] animate-pulse bg-[#e9e4d8]" />
                <div className="space-y-2 p-4">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#e9e4d8]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[#e9e4d8]" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {visibleItems.map((item) => (
              <SeminuevoCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-[var(--sn-line)] bg-[var(--sn-card)] px-6 py-14 text-center">
            <p className="sn-display text-2xl font-bold">
              {hasFilters ? "No hay equipos con ese filtro" : "Pronto subiremos nuevos equipos"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--sn-muted)]">
              {hasFilters
                ? "Prueba con otro modelo o quita los filtros."
                : "Escríbenos y te contamos qué seminuevos tenemos hoy en tienda."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setModel("");
                    setOnlyAvailable(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--sn-line)] px-5 py-3 text-sm font-semibold transition hover:border-[var(--sn-ink)]"
                >
                  <X size={16} />
                  Quitar filtros
                </button>
              )}
              <a
                href={askUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--sn-accent)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--sn-accent-hover)]"
              >
                <WhatsAppIcon size={16} />
                Preguntar por WhatsApp
              </a>
            </div>
          </div>
        )}
      </section>

      <SeminuevosFooter />
    </main>
  );
}
