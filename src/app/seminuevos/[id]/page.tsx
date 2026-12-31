"use client";

import SeminuevoCard, {
  BatteryMeter,
  StatusPill,
} from "@/components/seminuevos/SeminuevoCard";
import {
  SeminuevosFooter,
  SeminuevosHeader,
} from "@/components/seminuevos/SeminuevosChrome";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import {
  formatSoles,
  getPublicSeminuevoById,
  getPublicSeminuevos,
  getSeminuevoCode,
  getSeminuevoTitle,
  isPlayableVideo,
  type Seminuevo,
} from "@/lib/supabase-seminuevos";
import { getWhatsappUrl } from "@/lib/store-settings";
import { useStoreSettings } from "@/lib/use-store-settings";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  PlayCircle,
  Share2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Media = { type: "photo" | "video"; src: string };

export default function SeminuevoDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const settings = useStoreSettings();

  const [item, setItem] = useState<Seminuevo | null>(null);
  const [others, setOthers] = useState<Seminuevo[]>([]);
  const [loading, setLoading] = useState(true);
  const [shareState, setShareState] = useState<"" | "copiado">("");

  useEffect(() => {
    let active = true;

    Promise.all([getPublicSeminuevoById(id), getPublicSeminuevos()]).then(
      ([found, all]) => {
        if (!active) return;
        setItem(found);
        setOthers(
          all.filter((entry) => entry.id !== id && entry.status !== "vendido").slice(0, 4)
        );
        setLoading(false);
      }
    );

    return () => {
      active = false;
    };
  }, [id]);

  const media = useMemo<Media[]>(() => {
    if (!item) return [];
    const list: Media[] = item.photos.map((src) => ({ type: "photo", src }));
    if (item.videoUrl && isPlayableVideo(item.videoUrl)) {
      list.push({ type: "video", src: item.videoUrl });
    }
    return list;
  }, [item]);

  if (loading) {
    return (
      <main>
        <SeminuevosHeader />
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:grid-cols-2">
          <div className="aspect-[4/5] animate-pulse rounded-3xl bg-[#e9e4d8]" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 animate-pulse rounded bg-[#e9e4d8]" />
            <div className="h-5 w-1/3 animate-pulse rounded bg-[#e9e4d8]" />
            <div className="h-32 animate-pulse rounded-3xl bg-[#e9e4d8]" />
          </div>
        </div>
      </main>
    );
  }

  if (!item) {
    return (
      <main>
        <SeminuevosHeader />
        <section className="mx-auto max-w-xl px-5 py-20 text-center">
          <p className="sn-display text-3xl font-bold">Este equipo ya no está publicado</p>
          <p className="mt-3 text-sm leading-6 text-[var(--sn-muted)]">
            Puede que ya se haya vendido. Mira los demás seminuevos con fotos reales.
          </p>
          <Link
            href="/seminuevos"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[var(--sn-ink)] px-6 py-3 text-sm font-semibold text-[var(--sn-paper)]"
          >
            <ArrowLeft size={16} />
            Ver todos los seminuevos
          </Link>
        </section>
        <SeminuevosFooter />
      </main>
    );
  }

  const title = getSeminuevoTitle(item);
  const code = getSeminuevoCode(item.id);
  const pageUrl = typeof window !== "undefined" ? window.location.href : "";
  const sold = item.status === "vendido";

  const whatsappUrl = getWhatsappUrl(
    settings.whatsappMain,
    [
      "Hola RCA IMPORT 👋, me interesa este seminuevo:",
      `${code} · ${title}${item.color ? ` · ${item.color}` : ""}`,
      `Precio: ${formatSoles(item.price)}`,
      pageUrl,
      "¿Sigue disponible?",
    ]
      .filter(Boolean)
      .join("\n")
  );

  async function handleShare() {
    const data = { title: `${title} · ${formatSoles(item!.price)}`, url: window.location.href };

    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(data.url);
      setShareState("copiado");
      setTimeout(() => setShareState(""), 1800);
    } catch {
      // el cliente canceló el menú de compartir
    }
  }

  const specs = [
    { label: "Capacidad", value: item.storage },
    { label: "Color", value: item.color },
    { label: "Estado estético", value: item.grade },
    { label: "Garantía", value: item.warranty },
    { label: "Incluye", value: item.includes },
  ].filter((spec) => spec.value);

  return (
    <main className="pb-24 md:pb-0">
      <SeminuevosHeader />

      <div className="mx-auto max-w-6xl px-5 pt-5">
        <Link
          href="/seminuevos"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sn-muted)] transition hover:text-[var(--sn-ink)]"
        >
          <ArrowLeft size={16} />
          Todos los seminuevos
        </Link>
      </div>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-5 md:grid-cols-[1.05fr_1fr] md:gap-10">
        <Gallery media={media} title={title} sold={sold} />

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <StatusPill status={item.status} />
              <span className="text-xs font-bold tracking-wide text-[var(--sn-muted)]">{code}</span>
            </div>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sn-line)] bg-[var(--sn-card)] px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--sn-ink)]"
            >
              <Share2 size={14} />
              {shareState ? "Enlace copiado" : "Compartir"}
            </button>
          </div>

          <h1 className="sn-display mt-3 text-3xl font-bold leading-tight md:text-4xl">
            {item.model}
          </h1>
          <p className="mt-1 text-base text-[var(--sn-muted)]">
            {[item.storage, item.color].filter(Boolean).join(" · ")}
          </p>

          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="sn-display text-4xl font-bold">{formatSoles(item.price)}</span>
            {item.oldPrice && (
              <span className="text-base text-[var(--sn-muted)] line-through">
                {formatSoles(item.oldPrice)}
              </span>
            )}
          </div>

          {item.batteryHealth !== null && (
            <div className="mt-5 flex items-center justify-between rounded-2xl border border-[var(--sn-line)] bg-[var(--sn-card)] px-4 py-3.5">
              <span className="text-sm font-semibold text-[var(--sn-muted)]">Condición de batería</span>
              <BatteryMeter value={item.batteryHealth} large />
            </div>
          )}

          {specs.length > 0 && (
            <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[var(--sn-line)] bg-[var(--sn-line)]">
              {specs.map((spec) => (
                <div key={spec.label} className="bg-[var(--sn-card)] px-4 py-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sn-muted)]">
                    {spec.label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold">{spec.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {item.checks.length > 0 && (
            <ul className="mt-5 grid gap-2">
              {item.checks.map((check) => (
                <li key={check} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--sn-accent-soft)] text-[var(--sn-accent-hover)]">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  {check}
                </li>
              ))}
            </ul>
          )}

          {item.details && (
            <div className="mt-5 rounded-2xl bg-[#efe9dc] px-4 py-3.5 text-sm leading-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--sn-muted)]">
                Observaciones
              </p>
              <p className="mt-1 whitespace-pre-line">{item.details}</p>
            </div>
          )}

          {item.videoUrl && !isPlayableVideo(item.videoUrl) && (
            <a
              href={item.videoUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[var(--sn-accent-hover)] hover:underline"
            >
              <PlayCircle size={16} />
              Ver video del equipo
              <ExternalLink size={14} />
            </a>
          )}

          <div className="mt-6 hidden md:block">
            <ContactButton sold={sold} whatsappUrl={whatsappUrl} />
          </div>

          <p className="mt-3 text-xs leading-5 text-[var(--sn-muted)]">
            Las fotos son del equipo exacto ({code}). Puedes verlo en tienda:{" "}
            {settings.address}.
          </p>
        </div>
      </section>

      {others.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-6">
          <div className="flex items-end justify-between gap-4 border-t border-[var(--sn-line)] pt-8">
            <h2 className="sn-display text-2xl font-bold">Otros equipos disponibles</h2>
            <Link href="/seminuevos" className="text-sm font-semibold text-[var(--sn-accent-hover)]">
              Ver todos →
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {others.map((entry) => (
              <SeminuevoCard key={entry.id} item={entry} />
            ))}
          </div>
        </section>
      )}

      {/* Barra fija en celular: precio + WhatsApp siempre a la mano */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--sn-line)] bg-[var(--sn-paper)]/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-[var(--sn-muted)]">{title}</p>
            <p className="sn-display text-lg font-bold leading-tight">{formatSoles(item.price)}</p>
          </div>
          <div className="ml-auto">
            <ContactButton sold={sold} whatsappUrl={whatsappUrl} compact />
          </div>
        </div>
      </div>

      <SeminuevosFooter />
    </main>
  );
}

function ContactButton({
  sold,
  whatsappUrl,
  compact = false,
}: {
  sold: boolean;
  whatsappUrl: string;
  compact?: boolean;
}) {
  if (sold) {
    return (
      <Link
        href="/seminuevos"
        className={`inline-flex items-center justify-center gap-2 rounded-full bg-[var(--sn-ink)] font-semibold text-[var(--sn-paper)] transition hover:bg-black ${
          compact ? "px-4 py-3 text-sm" : "h-14 w-full px-6 text-base"
        }`}
      >
        Vendido · ver otros
      </Link>
    );
  }

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[var(--sn-accent)] font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-[var(--sn-accent-hover)] ${
        compact ? "px-4 py-3 text-sm" : "h-14 w-full px-6 text-base"
      }`}
    >
      <WhatsAppIcon size={compact ? 16 : 19} />
      {compact ? "Lo quiero" : "Lo quiero · consultar por WhatsApp"}
    </a>
  );
}

function Gallery({ media, title, sold }: { media: Media[]; title: string; sold: boolean }) {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const touchStart = useRef<number | null>(null);
  const count = media.length;
  const current = media[Math.min(index, Math.max(0, count - 1))];

  const go = useCallback(
    (step: number) => {
      if (count < 2) return;
      setIndex((value) => (value + step + count) % count);
    },
    [count]
  );

  useEffect(() => {
    if (!zoomed) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setZoomed(false);
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    }

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [zoomed, go]);

  const swipe = {
    onTouchStart: (event: React.TouchEvent) => {
      touchStart.current = event.touches[0].clientX;
    },
    onTouchEnd: (event: React.TouchEvent) => {
      if (touchStart.current === null) return;
      const delta = event.changedTouches[0].clientX - touchStart.current;
      touchStart.current = null;
      if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
    },
  };

  if (!current) {
    return <div className="aspect-[4/5] rounded-3xl bg-[#e9e4d8]" />;
  }

  return (
    <div className="min-w-0">
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-[#1b1a17]"
        {...swipe}
      >
        {current.type === "photo" ? (
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="group block h-full w-full cursor-zoom-in"
            aria-label="Ampliar foto"
          >
            <img
              src={current.src}
              alt={`${title} · foto ${index + 1}`}
              className={`h-full w-full object-cover ${sold ? "grayscale" : ""}`}
            />
            <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
              <Maximize2 size={16} />
            </span>
          </button>
        ) : (
          <video
            key={current.src}
            src={current.src}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full bg-black object-contain"
          />
        )}

        {count > 1 && (
          <>
            <GalleryArrow side="left" onClick={() => go(-1)} />
            <GalleryArrow side="right" onClick={() => go(1)} />
            <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="sn-scroll mt-3 flex gap-2 overflow-x-auto">
          {media.map((entry, i) => (
            <button
              key={entry.src}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={entry.type === "video" ? "Ver video" : `Ver foto ${i + 1}`}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition md:h-20 md:w-20 ${
                i === index ? "border-[var(--sn-ink)]" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {entry.type === "photo" ? (
                <img src={entry.src} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-[var(--sn-ink)] text-white">
                  <PlayCircle size={24} />
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {zoomed && current.type === "photo" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95"
          onClick={() => setZoomed(false)}
          {...swipe}
        >
          <img
            src={current.src}
            alt={`${title} · foto ${index + 1}`}
            className="max-h-[92vh] max-w-[94vw] object-contain"
            onClick={(event) => event.stopPropagation()}
          />
          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="Cerrar"
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X size={22} />
          </button>
          {count > 1 && (
            <>
              <GalleryArrow side="left" onClick={() => go(-1)} stop />
              <GalleryArrow side="right" onClick={() => go(1)} stop />
              <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm font-semibold text-white/80">
                {index + 1} / {count}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function GalleryArrow({
  side,
  onClick,
  stop = false,
}: {
  side: "left" | "right";
  onClick: () => void;
  stop?: boolean;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={(event) => {
        if (stop) event.stopPropagation();
        onClick();
      }}
      aria-label={side === "left" ? "Anterior" : "Siguiente"}
      className={`absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[var(--sn-ink)] shadow-md backdrop-blur transition hover:bg-white ${
        side === "left" ? "left-3" : "right-3"
      }`}
    >
      <Icon size={20} />
    </button>
  );
}
