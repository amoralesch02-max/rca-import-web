import { supabase } from "@/lib/supabase";

/**
 * Catálogo de seminuevos con fotos y videos REALES.
 * Cada registro es un equipo físico único (no un modelo genérico).
 * Tabla: public.seminuevos (ver supabase-seminuevos.sql).
 */

export const SEMINUEVO_GRADES = [
  "Como nuevo",
  "Excelente",
  "Muy bueno",
  "Bueno",
] as const;

export type SeminuevoGrade = (typeof SEMINUEVO_GRADES)[number];

export const SEMINUEVO_STATUSES = ["disponible", "reservado", "vendido"] as const;

export type SeminuevoStatus = (typeof SEMINUEVO_STATUSES)[number];

export const SEMINUEVO_STATUS_LABELS: Record<SeminuevoStatus, string> = {
  disponible: "Disponible",
  reservado: "Reservado",
  vendido: "Vendido",
};

export type Seminuevo = {
  id: number;
  model: string;
  storage: string;
  color: string;
  batteryHealth: number | null;
  grade: SeminuevoGrade;
  price: number;
  oldPrice: number | null;
  details: string;
  checks: string[];
  includes: string;
  warranty: string;
  photos: string[];
  videoUrl: string;
  status: SeminuevoStatus;
  visible: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type SeminuevoInput = Omit<
  Seminuevo,
  "id" | "createdAt" | "updatedAt"
>;

type SeminuevoRow = {
  id: number;
  model: string;
  storage: string | null;
  color: string | null;
  battery_health: number | null;
  grade: string | null;
  price: number | string;
  old_price: number | string | null;
  details: string | null;
  checks: unknown;
  includes: string | null;
  warranty: string | null;
  photos: unknown;
  video_url: string | null;
  status: string | null;
  visible: boolean;
  position: number | null;
  created_at: string;
  updated_at: string;
};

function toStringList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "")
    : [];
}

function parseGrade(value: unknown): SeminuevoGrade {
  return SEMINUEVO_GRADES.includes(value as SeminuevoGrade)
    ? (value as SeminuevoGrade)
    : "Muy bueno";
}

function parseStatus(value: unknown): SeminuevoStatus {
  return SEMINUEVO_STATUSES.includes(value as SeminuevoStatus)
    ? (value as SeminuevoStatus)
    : "disponible";
}

function mapRow(row: SeminuevoRow): Seminuevo {
  return {
    id: row.id,
    model: row.model,
    storage: row.storage ?? "",
    color: row.color ?? "",
    batteryHealth: row.battery_health,
    grade: parseGrade(row.grade),
    price: Number(row.price) || 0,
    oldPrice: row.old_price === null ? null : Number(row.old_price) || null,
    details: row.details ?? "",
    checks: toStringList(row.checks),
    includes: row.includes ?? "",
    warranty: row.warranty ?? "",
    photos: toStringList(row.photos),
    videoUrl: row.video_url ?? "",
    status: parseStatus(row.status),
    visible: row.visible,
    position: row.position ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(input: SeminuevoInput) {
  return {
    model: input.model.trim(),
    storage: input.storage.trim(),
    color: input.color.trim(),
    battery_health: input.batteryHealth,
    grade: input.grade,
    price: input.price,
    old_price: input.oldPrice,
    details: input.details.trim(),
    checks: input.checks.map((item) => item.trim()).filter(Boolean),
    includes: input.includes.trim(),
    warranty: input.warranty.trim(),
    photos: input.photos,
    video_url: input.videoUrl.trim(),
    status: input.status,
    visible: input.visible,
    position: input.position,
    updated_at: new Date().toISOString(),
  };
}

const STATUS_ORDER: Record<SeminuevoStatus, number> = {
  disponible: 0,
  reservado: 1,
  vendido: 2,
};

/** Disponibles primero, luego reservados y al final vendidos. */
export function sortSeminuevos(items: Seminuevo[]) {
  return [...items].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      a.position - b.position ||
      b.createdAt.localeCompare(a.createdAt)
  );
}

/** Nombre corto del equipo: "iPhone 14 Pro Max · 256 GB" */
export function getSeminuevoTitle(item: Pick<Seminuevo, "model" | "storage">) {
  return [item.model, item.storage].filter(Boolean).join(" · ");
}

/** Código visible del equipo para hablar por WhatsApp: SN-0012 */
export function getSeminuevoCode(id: number) {
  return `SN-${String(id).padStart(4, "0")}`;
}

export function formatSoles(value: number) {
  return `S/ ${value.toLocaleString("es-PE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

/** true si el enlace es un archivo de video que se puede reproducir aquí */
export function isPlayableVideo(url: string) {
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url) || url.includes("/rca-images/");
}

export async function getPublicSeminuevos() {
  const { data, error } = await supabase
    .from("seminuevos")
    .select("*")
    .eq("visible", true);

  if (error) {
    console.error("Error cargando seminuevos:", error.message);
    return [];
  }

  return sortSeminuevos((data as SeminuevoRow[]).map(mapRow));
}

export async function getPublicSeminuevoById(id: number) {
  if (!Number.isFinite(id) || id <= 0) {
    return null;
  }

  const { data, error } = await supabase
    .from("seminuevos")
    .select("*")
    .eq("id", id)
    .eq("visible", true)
    .maybeSingle();

  if (error) {
    console.error("Error cargando seminuevo:", error.message);
    return null;
  }

  return data ? mapRow(data as SeminuevoRow) : null;
}

export async function getAdminSeminuevos() {
  const { data, error } = await supabase.from("seminuevos").select("*");

  if (error) {
    console.error("Error cargando seminuevos (admin):", error.message);
    return [];
  }

  return sortSeminuevos((data as SeminuevoRow[]).map(mapRow));
}

export async function createSeminuevo(input: SeminuevoInput) {
  const { error } = await supabase.from("seminuevos").insert(toRow(input));

  return error
    ? { success: false, error: error.message }
    : { success: true, error: null };
}

export async function updateSeminuevo(id: number, input: SeminuevoInput) {
  const { error } = await supabase
    .from("seminuevos")
    .update(toRow(input))
    .eq("id", id);

  return error
    ? { success: false, error: error.message }
    : { success: true, error: null };
}

export async function updateSeminuevoFields(
  id: number,
  fields: Partial<Pick<Seminuevo, "status" | "visible" | "position">>
) {
  const { error } = await supabase
    .from("seminuevos")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", id);

  return error
    ? { success: false, error: error.message }
    : { success: true, error: null };
}

export async function deleteSeminuevo(id: number) {
  const { error } = await supabase.from("seminuevos").delete().eq("id", id);

  return error
    ? { success: false, error: error.message }
    : { success: true, error: null };
}
