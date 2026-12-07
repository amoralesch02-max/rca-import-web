"use client";

import AdminShell from "@/components/AdminShell";
import { compressImage } from "@/lib/compress-image";
import { supabase } from "@/lib/supabase";
import { uploadPreparedImage } from "@/lib/supabase-storage";
import {
  CheckCircle2,
  HardDrive,
  ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  TrendingDown,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Optimizador de fotos ya subidas.
 *
 * Las fotos nuevas se comprimen solas al subirlas, pero las antiguas siguen
 * pesando 1-2 MB cada una. Esta página las descarga, las pasa a WebP liviano
 * en el navegador (con la misma función que usa el panel al subir), sube la
 * versión nueva y actualiza el producto, la entrega o el banner.
 *
 * - Las fotos originales NO se borran: quedan en Supabase como respaldo.
 * - Se puede volver a ejecutar: las fotos ya optimizadas se saltan.
 */

const BUCKET_MARKER = "/storage/v1/object/public/rca-images/";
const ALREADY_LIGHT_BYTES = 600 * 1024;
const PARALLEL = 3;

type ColorOption = { images?: unknown; [key: string]: unknown };

type ProductRow = {
  id: number;
  name: string;
  image_url: string | null;
  color_options: ColorOption[] | null;
};

type SimpleRow = { id: number | string; image_url: string | null };

type Source = "Productos" | "Colores" | "Entregas" | "Banners";

type PhotoInfo = {
  url: string;
  path: string;
  folder: string;
  size: number | null;
  sources: Set<Source>;
  maxSide: number;
};

type LogEntry = { kind: "ok" | "skip" | "error"; text: string };

type RunStats = {
  processed: number;
  optimized: number;
  skipped: number;
  errors: number;
  bytesBefore: number;
  bytesAfter: number;
  rowsUpdated: number;
};

const EMPTY_STATS: RunStats = {
  processed: 0,
  optimized: 0,
  skipped: 0,
  errors: 0,
  bytesBefore: 0,
  bytesAfter: 0,
  rowsUpdated: 0,
};

function getStoragePath(url: string | null | undefined) {
  if (!url || typeof url !== "string") return null;
  const index = url.indexOf(BUCKET_MARKER);
  if (index === -1) return null;
  const path = url.slice(index + BUCKET_MARKER.length).split(/[?#]/)[0];

  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

function getFolder(path: string) {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "general" : path.slice(0, slash);
}

function getBaseName(path: string) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  // Quita el prefijo "fecha-uuid-" de la subida anterior para no repetirlo
  return name.replace(/^\d+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i, "") || "foto";
}

function isAlreadyLight(photo: PhotoInfo) {
  return (
    photo.path.toLowerCase().endsWith(".webp") &&
    photo.size !== null &&
    photo.size <= ALREADY_LIGHT_BYTES
  );
}

function formatMB(bytes: number) {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function colorImages(color: ColorOption) {
  return Array.isArray(color.images)
    ? color.images.filter((image): image is string => typeof image === "string")
    : [];
}

/** Limita cuántas fotos se procesan a la vez (para no saturar la memoria). */
function createLimiter(max: number) {
  let active = 0;
  const queue: (() => void)[] = [];

  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= max) {
      await new Promise<void>((resolve) => queue.push(resolve));
    }
    active += 1;
    try {
      return await task();
    } finally {
      active -= 1;
      queue.shift()?.();
    }
  };
}

export default function AdminOptimizarFotosPage() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [deliveries, setDeliveries] = useState<SimpleRow[]>([]);
  const [banners, setBanners] = useState<SimpleRow[]>([]);
  const [photos, setPhotos] = useState<Map<string, PhotoInfo>>(new Map());

  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [current, setCurrent] = useState("");
  const [stats, setStats] = useState<RunStats>(EMPTY_STATS);
  const [log, setLog] = useState<LogEntry[]>([]);

  const statsRef = useRef<RunStats>(EMPTY_STATS);

  useEffect(() => {
    async function checkSessionAndLoad() {
      const { data } = await supabase.auth.getSession();

      if (!data.session) {
        router.push("/admin/login");
        return;
      }

      setReady(true);
      await loadPhotos();
    }

    checkSessionAndLoad();
    // Solo al entrar a la página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Avisa si se intenta cerrar la pestaña en medio del proceso
  useEffect(() => {
    if (!running) return;

    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  async function loadPhotos() {
    setLoading(true);
    setLoadError("");

    const [productsRes, deliveriesRes, bannersRes] = await Promise.all([
      supabase.from("products").select("id, name, image_url, color_options").order("id"),
      supabase.from("customer_deliveries").select("id, image_url"),
      supabase.from("banners").select("id, image_url"),
    ]);

    const firstError = productsRes.error || deliveriesRes.error || bannersRes.error;

    if (firstError) {
      setLoadError(`No se pudieron cargar los datos: ${firstError.message}`);
      setLoading(false);
      return;
    }

    const productRows = (productsRes.data ?? []) as ProductRow[];
    const deliveryRows = (deliveriesRes.data ?? []) as SimpleRow[];
    const bannerRows = (bannersRes.data ?? []) as SimpleRow[];

    const found = new Map<string, PhotoInfo>();

    function add(url: string | null | undefined, source: Source) {
      const path = getStoragePath(url);
      if (!path || !url) return;

      const existing = found.get(url);
      if (existing) {
        existing.sources.add(source);
        return;
      }

      found.set(url, {
        url,
        path,
        folder: getFolder(path),
        size: null,
        sources: new Set([source]),
        maxSide: source === "Banners" ? 2000 : 1600,
      });
    }

    for (const product of productRows) {
      add(product.image_url, "Productos");
      for (const color of product.color_options ?? []) {
        for (const image of colorImages(color)) add(image, "Colores");
      }
    }
    for (const row of deliveryRows) add(row.image_url, "Entregas");
    for (const row of bannerRows) add(row.image_url, "Banners");

    // Peso actual de cada foto, leído del listado de Supabase por carpeta
    const folders = Array.from(new Set(Array.from(found.values()).map((p) => p.folder)));
    const sizes = new Map<string, number>();

    await Promise.all(
      folders.map(async (folder) => {
        const { data } = await supabase.storage
          .from("rca-images")
          .list(folder === "general" ? "" : folder, { limit: 1000 });

        for (const item of data ?? []) {
          const size = (item.metadata as { size?: number } | null)?.size;
          if (typeof size === "number") {
            sizes.set(folder === "general" ? item.name : `${folder}/${item.name}`, size);
          }
        }
      })
    );

    for (const photo of found.values()) {
      photo.size = sizes.get(photo.path) ?? null;
    }

    setProducts(productRows);
    setDeliveries(deliveryRows);
    setBanners(bannerRows);
    setPhotos(found);
    setLoading(false);
  }

  const summary = useMemo(() => {
    const all = Array.from(photos.values());
    const pending = all.filter((photo) => !isAlreadyLight(photo));
    const totalBytes = all.reduce((sum, photo) => sum + (photo.size ?? 0), 0);
    const pendingBytes = pending.reduce((sum, photo) => sum + (photo.size ?? 0), 0);

    return {
      total: all.length,
      pending: pending.length,
      light: all.length - pending.length,
      totalBytes,
      pendingBytes,
    };
  }, [photos]);

  function pushLog(entry: LogEntry) {
    setLog((previous) => [entry, ...previous].slice(0, 300));
  }

  function bumpStats(change: Partial<RunStats>) {
    const next = { ...statsRef.current };
    for (const key of Object.keys(change) as (keyof RunStats)[]) {
      next[key] += change[key] ?? 0;
    }
    statsRef.current = next;
    setStats(next);
  }

  async function runOptimization() {
    if (running) return;

    setRunning(true);
    setFinished(false);
    setLog([]);
    statsRef.current = EMPTY_STATS;
    setStats(EMPTY_STATS);

    const limit = createLimiter(PARALLEL);
    const results = new Map<string, Promise<string>>();

    /** Devuelve la URL nueva (o la misma si no hacía falta / falló). */
    function optimize(url: string | null | undefined, label: string): Promise<string | null> {
      if (!url) return Promise.resolve(url ?? null);

      const photo = photos.get(url);
      if (!photo) return Promise.resolve(url);

      const cached = results.get(url);
      if (cached) return cached;

      const promise = limit(async () => {
        if (isAlreadyLight(photo)) {
          bumpStats({ processed: 1, skipped: 1 });
          return url;
        }

        setCurrent(label);

        try {
          const response = await fetch(url, { cache: "no-store" });
          if (!response.ok) throw new Error(`no se pudo descargar (${response.status})`);

          const blob = await response.blob();
          const original = new File([blob], getBaseName(photo.path), {
            type: blob.type || "image/png",
          });

          const compressed = await compressImage(original, photo.maxSide);

          // Si no se gana al menos un 15 %, se deja la foto como está
          if (compressed === original || compressed.size > original.size * 0.85) {
            bumpStats({ processed: 1, skipped: 1 });
            pushLog({ kind: "skip", text: `${label}: ya estaba liviana (${formatMB(original.size)})` });
            return url;
          }

          const upload = await uploadPreparedImage(compressed, photo.folder);
          if (!upload.success) throw new Error(upload.error || "no se pudo subir");

          bumpStats({
            processed: 1,
            optimized: 1,
            bytesBefore: original.size,
            bytesAfter: compressed.size,
          });
          pushLog({
            kind: "ok",
            text: `${label}: ${formatMB(original.size)} → ${Math.round(compressed.size / 1024)} KB`,
          });
          return upload.url;
        } catch (error) {
          bumpStats({ processed: 1, errors: 1 });
          pushLog({
            kind: "error",
            text: `${label}: ${error instanceof Error ? error.message : "error desconocido"}`,
          });
          return url;
        }
      });

      results.set(url, promise);
      return promise;
    }

    // Productos: foto principal + fotos de cada color, y se guarda el producto
    for (const product of products) {
      const newImage = await optimize(product.image_url, product.name);

      const colors = product.color_options ?? [];
      const newColors = await Promise.all(
        colors.map(async (color) => {
          if (!Array.isArray(color.images)) return color;
          const name = typeof color.name === "string" ? color.name : "color";
          const images = await Promise.all(
            color.images.map((image) =>
              typeof image === "string" ? optimize(image, `${product.name} · ${name}`) : image
            )
          );
          return { ...color, images };
        })
      );

      const changed =
        newImage !== product.image_url ||
        JSON.stringify(newColors) !== JSON.stringify(colors);

      if (changed) {
        const { error } = await supabase
          .from("products")
          .update({ image_url: newImage, color_options: product.color_options ? newColors : null })
          .eq("id", product.id);

        if (error) {
          pushLog({ kind: "error", text: `No se pudo guardar ${product.name}: ${error.message}` });
        } else {
          bumpStats({ rowsUpdated: 1 });
        }
      }
    }

    // Entregas y banners: una sola foto por fila
    const simpleTables: { table: string; rows: SimpleRow[]; label: string }[] = [
      { table: "customer_deliveries", rows: deliveries, label: "Entrega" },
      { table: "banners", rows: banners, label: "Banner" },
    ];

    for (const { table, rows, label } of simpleTables) {
      await Promise.all(
        rows.map(async (row, index) => {
          const newUrl = await optimize(row.image_url, `${label} ${index + 1}`);
          if (!newUrl || newUrl === row.image_url) return;

          const { error } = await supabase.from(table).update({ image_url: newUrl }).eq("id", row.id);

          if (error) {
            pushLog({ kind: "error", text: `No se pudo guardar ${label.toLowerCase()} ${index + 1}: ${error.message}` });
          } else {
            bumpStats({ rowsUpdated: 1 });
          }
        })
      );
    }

    setCurrent("");
    setRunning(false);
    setFinished(true);
    await loadPhotos();
  }

  if (!ready) {
    return null;
  }

  const progress = summary.pending
    ? Math.min(100, Math.round((stats.processed / Math.max(1, summary.pending + summary.light)) * 100))
    : 0;
  const saved = stats.bytesBefore - stats.bytesAfter;

  return (
    <AdminShell
      title="Optimizar fotos"
      description="Pasa las fotos antiguas a un formato liviano (WebP) para que la tienda cargue más rápido, sobre todo en celular. Las fotos nuevas ya se optimizan solas al subirlas."
    >
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Fotos en la tienda" value={loading ? "…" : summary.total} icon={ImageIcon} color="text-[#0057A8]" bg="bg-blue-50" />
        <StatCard title="Peso actual" value={loading ? "…" : formatMB(summary.totalBytes)} icon={HardDrive} color="text-slate-700" bg="bg-slate-100" />
        <StatCard title="Por optimizar" value={loading ? "…" : summary.pending} icon={Sparkles} color="text-amber-600" bg="bg-amber-50" />
        <StatCard title="Ya livianas" value={loading ? "…" : summary.light} icon={CheckCircle2} color="text-green-700" bg="bg-green-50" />
      </section>

      {loadError && (
        <div className="mt-6 flex gap-3 rounded-2xl bg-red-50 p-4 text-sm font-bold text-[#E31B23]">
          <XCircle className="shrink-0" />
          {loadError}
        </div>
      )}

      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-lg font-black text-slate-950">
              {running ? "Optimizando fotos…" : finished ? "Listo" : "Optimizar todas las fotos"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {running
                ? "No cierres ni recargues esta pestaña hasta que termine. Puede tardar unos minutos."
                : summary.pending > 0
                  ? `Se optimizarán ${summary.pending} fotos (${formatMB(summary.pendingBytes)}). Los productos, entregas y banners se actualizan solos. Las fotos originales se conservan en Supabase como respaldo.`
                  : "Todas las fotos ya están optimizadas. Puedes volver a ejecutarlo cuando quieras: las que ya están livianas se saltan."}
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={loadPhotos}
              disabled={running || loading}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-[#0057A8] hover:text-[#0057A8] disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={runOptimization}
              disabled={running || loading || summary.pending === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#0057A8] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#004a8f] disabled:opacity-50"
            >
              {running ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {running ? "Optimizando…" : "Optimizar ahora"}
            </button>
          </div>
        </div>

        {(running || finished) && (
          <div className="mt-6">
            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0057A8] transition-[width] duration-300"
                style={{ width: `${finished ? 100 : progress}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-semibold text-slate-500">
              <span className="truncate">{running && current ? `Ahora: ${current}` : finished ? "Proceso terminado" : ""}</span>
              <span>
                {stats.optimized} optimizadas · {stats.skipped} saltadas
                {stats.errors > 0 && <span className="text-[#E31B23]"> · {stats.errors} con error</span>}
              </span>
            </div>
          </div>
        )}

        {finished && stats.optimized > 0 && (
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-green-50 p-4 text-sm text-green-800">
            <TrendingDown className="mt-0.5 shrink-0" size={18} />
            <p>
              <strong>{stats.optimized} fotos</strong> pasaron de {formatMB(stats.bytesBefore)} a{" "}
              {formatMB(stats.bytesAfter)}: <strong>{formatMB(saved)} menos</strong> (
              {Math.round((saved / Math.max(1, stats.bytesBefore)) * 100)} % más livianas). Se
              actualizaron {stats.rowsUpdated} registros.
            </p>
          </div>
        )}
      </section>

      {log.length > 0 && (
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-black uppercase tracking-widest text-slate-400">Detalle</h3>
          <ul className="mt-3 max-h-96 space-y-1.5 overflow-y-auto pr-1 text-sm">
            {log.map((entry, index) => (
              <li
                key={index}
                className={
                  entry.kind === "ok"
                    ? "text-slate-700"
                    : entry.kind === "skip"
                      ? "text-slate-400"
                      : "font-semibold text-[#E31B23]"
                }
              >
                {entry.kind === "ok" ? "✓ " : entry.kind === "skip" ? "· " : "✕ "}
                {entry.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </AdminShell>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  bg,
}: {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${bg} ${color}`}>
        <Icon size={20} />
      </div>
      <p className="mt-4 text-2xl font-black text-slate-950">{value}</p>
      <p className="mt-1 text-sm font-semibold text-slate-500">{title}</p>
    </div>
  );
}
