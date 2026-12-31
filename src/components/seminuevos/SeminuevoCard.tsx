import {
  SEMINUEVO_STATUS_LABELS,
  formatSoles,
  getSeminuevoCode,
  getSeminuevoTitle,
  type Seminuevo,
} from "@/lib/supabase-seminuevos";
import { Camera, PlayCircle } from "lucide-react";
import Link from "next/link";

/** Barra de condición de batería: verde ≥ 85 %, ámbar ≥ 75 %, rojo debajo. */
export function BatteryMeter({ value, large = false }: { value: number; large?: boolean }) {
  const color = value >= 85 ? "#0f9d6b" : value >= 75 ? "#d69e2e" : "#e53e3e";

  return (
    <span className="inline-flex items-center gap-2" title={`Condición de batería: ${value}%`}>
      <span
        className={`relative inline-flex items-center rounded-[4px] border-[1.5px] border-current p-[1.5px] ${
          large ? "h-4 w-9" : "h-3 w-7"
        }`}
        style={{ color: "var(--sn-ink)" }}
        aria-hidden="true"
      >
        <span
          className="block h-full rounded-[2px]"
          style={{ width: `${Math.max(6, value)}%`, background: color }}
        />
        <span className="absolute -right-[4px] top-1/2 h-1.5 w-[2px] -translate-y-1/2 rounded-r bg-current" />
      </span>
      <span className={large ? "text-base font-bold" : "text-xs font-bold"}>{value}%</span>
    </span>
  );
}

export function StatusPill({ status }: { status: Seminuevo["status"] }) {
  if (status === "disponible") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sn-accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--sn-accent-hover)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--sn-accent)]" />
        Disponible
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${
        status === "reservado" ? "bg-amber-100 text-amber-800" : "bg-[var(--sn-ink)] text-white"
      }`}
    >
      {SEMINUEVO_STATUS_LABELS[status]}
    </span>
  );
}

export default function SeminuevoCard({ item }: { item: Seminuevo }) {
  const sold = item.status === "vendido";

  return (
    <Link
      href={`/seminuevos/${item.id}`}
      className={`sn-card group flex flex-col overflow-hidden rounded-3xl border border-[var(--sn-line)] bg-[var(--sn-card)] transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/5 ${
        sold ? "opacity-70" : ""
      }`}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-[#e9e4d8]">
        {item.photos[0] && (
          <img
            src={item.photos[0]}
            alt={getSeminuevoTitle(item)}
            loading="lazy"
            decoding="async"
            className={`sn-card-photo h-full w-full object-cover ${sold ? "grayscale" : ""}`}
          />
        )}

        <div className="absolute left-3 top-3">
          <StatusPill status={item.status} />
        </div>

        <div className="absolute bottom-3 left-3 flex gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <Camera size={12} />
            {item.photos.length}
          </span>
          {item.videoUrl && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
              <PlayCircle size={12} />
              Video
            </span>
          )}
        </div>

        <span className="absolute bottom-3 right-3 rounded-full bg-white/85 px-2 py-1 text-[10px] font-bold tracking-wide text-[var(--sn-muted)] backdrop-blur">
          {getSeminuevoCode(item.id)}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="sn-display text-base font-bold leading-snug md:text-lg">
          {item.model}
        </h3>
        <p className="mt-0.5 text-xs font-medium text-[var(--sn-muted)]">
          {[item.storage, item.color].filter(Boolean).join(" · ")}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {item.batteryHealth !== null && <BatteryMeter value={item.batteryHealth} />}
          <span className="rounded-full border border-[var(--sn-line)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sn-muted)]">
            {item.grade}
          </span>
        </div>

        <div className="mt-auto flex items-baseline gap-2 pt-4">
          <span className="sn-display text-xl font-bold">{formatSoles(item.price)}</span>
          {item.oldPrice && (
            <span className="text-xs font-medium text-[var(--sn-muted)] line-through">
              {formatSoles(item.oldPrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
