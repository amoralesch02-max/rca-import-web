"use client";

import WhatsAppIcon from "@/components/WhatsAppIcon";
import { getWhatsappUrl } from "@/lib/store-settings";
import { useStoreSettings } from "@/lib/use-store-settings";
import { ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";

/** Encabezado propio de la página de seminuevos (marca RCA IMPORT). */
export function SeminuevosHeader() {
  const settings = useStoreSettings();
  const whatsappUrl = getWhatsappUrl(
    settings.whatsappMain,
    "Hola RCA IMPORT 👋, vengo de su catálogo de seminuevos reales. Quisiera más información."
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--sn-line)] bg-[var(--sn-paper)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/seminuevos" className="flex min-w-0 items-center gap-2.5" aria-label="Seminuevos RCA IMPORT">
          <img
            src="/logo-mark.webp"
            alt="Logo RCA IMPORT"
            width={240}
            height={132}
            className="h-9 w-auto shrink-0"
          />
          <span className="min-w-0 leading-none">
            <span className="sn-display block truncate text-base font-bold">
              RCA IMPORT
            </span>
            <span className="mt-1 inline-flex items-center rounded-full bg-[var(--sn-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--sn-accent-hover)]">
              Seminuevos reales
            </span>
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="hidden items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-[var(--sn-muted)] transition hover:text-[var(--sn-ink)] sm:inline-flex"
          >
            Tienda principal
            <ArrowUpRight size={15} />
          </Link>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--sn-ink)] px-4 py-2.5 text-sm font-semibold text-[var(--sn-paper)] transition hover:bg-black"
          >
            <WhatsAppIcon size={16} />
            <span className="hidden min-[400px]:inline">Escríbenos</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

/** Pie de página propio de la página de seminuevos. */
export function SeminuevosFooter() {
  const settings = useStoreSettings();

  return (
    <footer className="border-t border-[var(--sn-line)] bg-[var(--sn-ink)] text-[var(--sn-paper)]">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5">
            <img src="/logo-mark.webp" alt="" width={240} height={132} className="h-auto w-full" />
          </span>
          <div>
            <p className="sn-display text-lg font-bold">RCA IMPORT · Seminuevos</p>
            <p className="text-sm text-white/60">{settings.slogan}</p>
          </div>
        </div>

        <div className="grid gap-2 text-sm text-white/75 md:justify-items-end">
          <p className="flex items-start gap-2 md:text-right">
            <MapPin size={16} className="mt-0.5 shrink-0 text-[#6ee7b7]" />
            {settings.address}
          </p>
          <Link href="/" className="font-semibold text-white transition hover:text-[#6ee7b7]">
            Ir a la tienda principal →
          </Link>
        </div>
      </div>
      <p className="border-t border-white/10 py-4 text-center text-xs text-white/40">
        © {new Date().getFullYear()} {settings.storeName}. Fotos y videos reales de cada equipo.
      </p>
    </footer>
  );
}
