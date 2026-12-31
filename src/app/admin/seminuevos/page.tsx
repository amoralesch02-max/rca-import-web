"use client";

import AdminShell from "@/components/AdminShell";
import ConfirmModal from "@/components/ConfirmModal";
import { supabase } from "@/lib/supabase";
import {
  SEMINUEVO_GRADES,
  SEMINUEVO_STATUSES,
  SEMINUEVO_STATUS_LABELS,
  createSeminuevo,
  deleteSeminuevo,
  formatSoles,
  getAdminSeminuevos,
  getSeminuevoCode,
  getSeminuevoTitle,
  sortSeminuevos,
  updateSeminuevo,
  updateSeminuevoFields,
  type Seminuevo,
  type SeminuevoGrade,
  type SeminuevoInput,
  type SeminuevoStatus,
} from "@/lib/supabase-seminuevos";
import { uploadImageFile, uploadVideoFile } from "@/lib/supabase-storage";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShoppingBag,
  Smartphone,
  Star,
  Trash2,
  Upload,
  Video,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useState } from "react";

/** Revisiones sugeridas al crear un equipo (se pueden editar o borrar). */
const DEFAULT_CHECKS = [
  "Face ID / Touch ID operativo",
  "Cámaras y micrófonos revisados",
  "Libre de iCloud",
];

const STORAGE_SUGGESTIONS = ["64 GB", "128 GB", "256 GB", "512 GB", "1 TB"];

type FormState = {
  model: string;
  storage: string;
  color: string;
  batteryHealth: string;
  grade: SeminuevoGrade;
  price: string;
  oldPrice: string;
  details: string;
  checks: string;
  includes: string;
  warranty: string;
  photos: string[];
  videoUrl: string;
  status: SeminuevoStatus;
  visible: boolean;
  position: string;
};

function emptyForm(): FormState {
  return {
    model: "",
    storage: "",
    color: "",
    batteryHealth: "",
    grade: "Muy bueno",
    price: "",
    oldPrice: "",
    details: "",
    checks: DEFAULT_CHECKS.join("\n"),
    includes: "",
    warranty: "",
    photos: [],
    videoUrl: "",
    status: "disponible",
    visible: true,
    position: "1",
  };
}

const inputClass =
  "h-12 w-full rounded-2xl border border-slate-200 bg-[#f6f8fc] px-4 text-sm font-semibold outline-none transition placeholder:text-slate-400 focus:border-[#0057A8] focus:bg-white";

const STATUS_STYLES: Record<SeminuevoStatus, string> = {
  disponible: "bg-green-50 text-green-700",
  reservado: "bg-amber-50 text-amber-700",
  vendido: "bg-slate-100 text-slate-500",
};

export default function AdminSeminuevosPage() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<Seminuevo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | SeminuevoStatus>(
    "todos"
  );
  const [itemToDelete, setItemToDelete] = useState<Seminuevo | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    async function checkSessionAndLoad() {
      const { data } = await supabase.auth.getSession();

      if (!data.session) {
        router.push("/admin/login");
        return;
      }

      setReady(true);
      await loadItems();
    }

    checkSessionAndLoad();
    // Solo al entrar a la página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadItems() {
    setLoading(true);
    setItems(await getAdminSeminuevos());
    setLoading(false);
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function clearMessages() {
    setErrorMessage("");
    setSuccessMessage("");
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm());
    clearMessages();
  }

  function startEditing(item: Seminuevo) {
    clearMessages();
    setEditingId(item.id);
    setForm({
      model: item.model,
      storage: item.storage,
      color: item.color,
      batteryHealth: item.batteryHealth === null ? "" : String(item.batteryHealth),
      grade: item.grade,
      price: String(item.price),
      oldPrice: item.oldPrice === null ? "" : String(item.oldPrice),
      details: item.details,
      checks: item.checks.join("\n"),
      includes: item.includes,
      warranty: item.warranty,
      photos: item.photos,
      videoUrl: item.videoUrl,
      status: item.status,
      visible: item.visible,
      position: String(item.position),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handlePhotos(files: FileList | null) {
    if (!files || files.length === 0) return;

    clearMessages();
    const list = Array.from(files);
    setUploadingPhotos(list.length);

    const uploaded: string[] = [];
    const failed: string[] = [];

    // De a una, para no saturar la conexión del celular o la PC
    for (const file of list) {
      const result = await uploadImageFile(file, "seminuevos");

      if (result.success) {
        uploaded.push(result.url);
        setForm((current) => ({
          ...current,
          photos: [...current.photos, result.url],
        }));
      } else {
        failed.push(file.name);
      }

      setUploadingPhotos((count) => Math.max(0, count - 1));
    }

    if (failed.length > 0) {
      setErrorMessage(`No se pudieron subir: ${failed.join(", ")}`);
    } else {
      setSuccessMessage(
        `${uploaded.length} foto(s) subida(s). Recuerda guardar el equipo.`
      );
    }
  }

  async function handleVideo(file: File | null) {
    if (!file) return;

    clearMessages();
    setUploadingVideo(true);
    const result = await uploadVideoFile(file, "seminuevos/videos");
    setUploadingVideo(false);

    if (!result.success) {
      setErrorMessage(result.error || "No se pudo subir el video.");
      return;
    }

    update("videoUrl", result.url);
    setSuccessMessage("Video subido. Recuerda guardar el equipo.");
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setForm((current) => {
      const photos = [...current.photos];
      const target = index + direction;
      if (target < 0 || target >= photos.length) return current;
      [photos[index], photos[target]] = [photos[target], photos[index]];
      return { ...current, photos };
    });
  }

  function removePhoto(index: number) {
    setForm((current) => ({
      ...current,
      photos: current.photos.filter((_, i) => i !== index),
    }));
  }

  function buildInput(): SeminuevoInput | string {
    const price = Number(form.price);
    const oldPrice = form.oldPrice.trim() === "" ? null : Number(form.oldPrice);
    const battery =
      form.batteryHealth.trim() === "" ? null : Number(form.batteryHealth);
    const position = Number(form.position || "1");

    if (!form.model.trim()) return "Escribe el modelo del equipo.";
    if (!Number.isFinite(price) || price <= 0) return "Ingresa un precio válido.";
    if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice <= price)) {
      return "El precio anterior debe ser mayor que el precio actual (o déjalo vacío).";
    }
    if (battery !== null && (!Number.isInteger(battery) || battery < 0 || battery > 100)) {
      return "La batería debe ser un número entre 0 y 100.";
    }
    if (form.photos.length === 0) return "Sube al menos una foto real del equipo.";
    if (!Number.isFinite(position)) return "Ingresa una posición válida.";

    return {
      model: form.model,
      storage: form.storage,
      color: form.color,
      batteryHealth: battery,
      grade: form.grade,
      price,
      oldPrice,
      details: form.details,
      checks: form.checks.split("\n"),
      includes: form.includes,
      warranty: form.warranty,
      photos: form.photos,
      videoUrl: form.videoUrl,
      status: form.status,
      visible: form.visible,
      position,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();

    const input = buildInput();

    if (typeof input === "string") {
      setErrorMessage(input);
      return;
    }

    setSaving(true);
    const result = editingId
      ? await updateSeminuevo(editingId, input)
      : await createSeminuevo(input);
    setSaving(false);

    if (!result.success) {
      setErrorMessage(`No se pudo guardar: ${result.error}`);
      return;
    }

    const wasEditing = Boolean(editingId);
    resetForm();
    setSuccessMessage(wasEditing ? "Equipo actualizado." : "Equipo agregado al catálogo.");
    await loadItems();
  }

  async function quickUpdate(
    item: Seminuevo,
    fields: Partial<Pick<Seminuevo, "status" | "visible">>
  ) {
    clearMessages();
    setUpdatingId(item.id);
    const result = await updateSeminuevoFields(item.id, fields);
    setUpdatingId(null);

    if (!result.success) {
      setErrorMessage(`No se pudo actualizar: ${result.error}`);
      return;
    }

    setItems((current) =>
      sortSeminuevos(
        current.map((entry) => (entry.id === item.id ? { ...entry, ...fields } : entry))
      )
    );
  }

  async function confirmDelete() {
    if (!itemToDelete) return;

    setDeleting(true);
    const result = await deleteSeminuevo(itemToDelete.id);
    setDeleting(false);

    if (!result.success) {
      setErrorMessage(`No se pudo eliminar: ${result.error}`);
      setItemToDelete(null);
      return;
    }

    if (editingId === itemToDelete.id) resetForm();
    setItems((current) => current.filter((entry) => entry.id !== itemToDelete.id));
    setItemToDelete(null);
  }

  const stats = useMemo(
    () => ({
      total: items.length,
      disponible: items.filter((item) => item.status === "disponible").length,
      reservado: items.filter((item) => item.status === "reservado").length,
      vendido: items.filter((item) => item.status === "vendido").length,
    }),
    [items]
  );

  const modelSuggestions = useMemo(
    () => Array.from(new Set(items.map((item) => item.model))).sort(),
    [items]
  );

  const filteredItems =
    statusFilter === "todos"
      ? items
      : items.filter((item) => item.status === statusFilter);

  if (!ready) {
    return null;
  }

  const busy = saving || uploadingPhotos > 0 || uploadingVideo;

  return (
    <AdminShell
      title="Seminuevos reales"
      description="Equipos seminuevos con fotos y videos reales. Se muestran en una página aparte de la tienda (/seminuevos)."
    >
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Equipos" value={stats.total} icon={Smartphone} color="text-[#0057A8]" bg="bg-blue-50" />
        <StatCard title="Disponibles" value={stats.disponible} icon={CheckCircle2} color="text-green-700" bg="bg-green-50" />
        <StatCard title="Reservados" value={stats.reservado} icon={Clock} color="text-amber-600" bg="bg-amber-50" />
        <StatCard title="Vendidos" value={stats.vendido} icon={ShoppingBag} color="text-slate-600" bg="bg-slate-100" />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[0.62fr_1fr]">
        {/* ============ Formulario ============ */}
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm"
        >
          <p className="text-sm font-black uppercase tracking-[0.25em] text-[#E31B23]">
            {editingId ? `Editar ${getSeminuevoCode(editingId)}` : "Nuevo equipo"}
          </p>
          <h2 className="mt-3 text-2xl font-black">
            {editingId ? "Actualizar equipo" : "Agregar equipo seminuevo"}
          </h2>
          <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">
            Cada registro es un equipo físico. Sube sus fotos reales: la primera
            será la portada.
          </p>

          {errorMessage && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-red-50 p-4 text-sm font-bold text-[#E31B23]">
              <XCircle className="shrink-0" />
              <p>{errorMessage}</p>
            </div>
          )}

          {successMessage && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-700">
              <BadgeCheck className="shrink-0" />
              <p>{successMessage}</p>
            </div>
          )}

          <div className="mt-6 grid gap-4">
            <Field label="Modelo *">
              <input
                value={form.model}
                onChange={(event) => update("model", event.target.value)}
                placeholder="iPhone 14 Pro Max"
                list="sn-modelos"
                className={inputClass}
              />
              <datalist id="sn-modelos">
                {modelSuggestions.map((model) => (
                  <option key={model} value={model} />
                ))}
              </datalist>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Capacidad">
                <input
                  value={form.storage}
                  onChange={(event) => update("storage", event.target.value)}
                  placeholder="256 GB"
                  list="sn-capacidades"
                  className={inputClass}
                />
                <datalist id="sn-capacidades">
                  {STORAGE_SUGGESTIONS.map((storage) => (
                    <option key={storage} value={storage} />
                  ))}
                </datalist>
              </Field>

              <Field label="Color">
                <input
                  value={form.color}
                  onChange={(event) => update("color", event.target.value)}
                  placeholder="Morado oscuro"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Condición de batería (%)">
                <input
                  value={form.batteryHealth}
                  onChange={(event) => update("batteryHealth", event.target.value.replace(/\D/g, "").slice(0, 3))}
                  placeholder="89"
                  inputMode="numeric"
                  className={inputClass}
                />
              </Field>

              <Field label="Estado estético">
                <select
                  value={form.grade}
                  onChange={(event) => update("grade", event.target.value as SeminuevoGrade)}
                  className={inputClass}
                >
                  {SEMINUEVO_GRADES.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Precio (S/) *">
                <input
                  value={form.price}
                  onChange={(event) => update("price", event.target.value)}
                  placeholder="2900"
                  inputMode="decimal"
                  className={inputClass}
                />
              </Field>

              <Field label="Precio antes (opcional)">
                <input
                  value={form.oldPrice}
                  onChange={(event) => update("oldPrice", event.target.value)}
                  placeholder="3200"
                  inputMode="decimal"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Garantía">
                <input
                  value={form.warranty}
                  onChange={(event) => update("warranty", event.target.value)}
                  placeholder="30 días de garantía"
                  className={inputClass}
                />
              </Field>

              <Field label="Incluye">
                <input
                  value={form.includes}
                  onChange={(event) => update("includes", event.target.value)}
                  placeholder="Cable y case"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Revisiones (una por línea)">
              <textarea
                value={form.checks}
                onChange={(event) => update("checks", event.target.value)}
                rows={4}
                className={`${inputClass} h-auto py-3 leading-6`}
              />
            </Field>

            <Field label="Observaciones del equipo">
              <textarea
                value={form.details}
                onChange={(event) => update("details", event.target.value)}
                rows={3}
                placeholder="Ej.: pequeño rayón en el marco, pantalla impecable."
                className={`${inputClass} h-auto py-3 leading-6`}
              />
            </Field>

            {/* Fotos */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-black text-slate-700">Fotos reales *</p>
                <span className="text-xs font-semibold text-slate-400">
                  {form.photos.length} foto(s)
                </span>
              </div>

              <label
                className={`mt-2 flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 text-sm font-black text-white transition hover:bg-slate-800 ${
                  uploadingPhotos > 0 ? "pointer-events-none opacity-70" : ""
                }`}
              >
                <Camera size={18} />
                {uploadingPhotos > 0
                  ? `Subiendo… faltan ${uploadingPhotos}`
                  : "Subir fotos (puedes elegir varias)"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  multiple
                  className="hidden"
                  disabled={uploadingPhotos > 0}
                  onChange={(event) => {
                    handlePhotos(event.target.files);
                    event.target.value = "";
                  }}
                />
              </label>

              {form.photos.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {form.photos.map((photo, index) => (
                    <div
                      key={photo}
                      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-[#f6f8fc]"
                    >
                      <img
                        src={photo}
                        alt={`Foto ${index + 1}`}
                        className="aspect-square w-full object-cover"
                      />
                      {index === 0 && (
                        <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-[#0057A8] px-2 py-0.5 text-[10px] font-black text-white">
                          <Star size={10} /> Portada
                        </span>
                      )}
                      <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
                        <MiniButton label="Mover a la izquierda" onClick={() => movePhoto(index, -1)} disabled={index === 0}>
                          <ArrowLeft size={13} />
                        </MiniButton>
                        <MiniButton label="Quitar foto" onClick={() => removePhoto(index)} danger>
                          <X size={13} />
                        </MiniButton>
                        <MiniButton label="Mover a la derecha" onClick={() => movePhoto(index, 1)} disabled={index === form.photos.length - 1}>
                          <ArrowRight size={13} />
                        </MiniButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Video */}
            <div>
              <p className="text-sm font-black text-slate-700">Video real (opcional)</p>
              <div className="mt-2 grid gap-2">
                <input
                  value={form.videoUrl}
                  onChange={(event) => update("videoUrl", event.target.value)}
                  placeholder="Sube un video o pega un enlace (TikTok, YouTube…)"
                  className={inputClass}
                />
                <label
                  className={`flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-700 transition hover:border-[#0057A8] hover:text-[#0057A8] ${
                    uploadingVideo ? "pointer-events-none opacity-70" : ""
                  }`}
                >
                  <Video size={18} />
                  {uploadingVideo ? "Subiendo video…" : "Subir video (máx. 30 MB)"}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    disabled={uploadingVideo}
                    onChange={(event) => {
                      handleVideo(event.target.files?.[0] ?? null);
                      event.target.value = "";
                    }}
                  />
                </label>
                <p className="text-xs font-semibold leading-5 text-slate-400">
                  Tip: en el iPhone activa Ajustes → Cámara → Formatos → «Más
                  compatible» para que el video se vea en todos los celulares.
                  Graba de 15 a 30 segundos.
                </p>
                {form.videoUrl && (
                  <button
                    type="button"
                    onClick={() => update("videoUrl", "")}
                    className="justify-self-start text-xs font-black text-[#E31B23] hover:underline"
                  >
                    Quitar video
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estado de venta">
                <select
                  value={form.status}
                  onChange={(event) => update("status", event.target.value as SeminuevoStatus)}
                  className={inputClass}
                >
                  {SEMINUEVO_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {SEMINUEVO_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Posición">
                <input
                  value={form.position}
                  onChange={(event) => update("position", event.target.value.replace(/[^\d-]/g, ""))}
                  inputMode="numeric"
                  className={inputClass}
                />
              </Field>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-[#f6f8fc] p-4 transition hover:bg-slate-100">
              <span className="flex items-center gap-3 text-sm font-black text-slate-700">
                <Eye size={20} className={form.visible ? "text-[#0057A8]" : "text-slate-300"} />
                Mostrar en la página
              </span>
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(event) => update("visible", event.target.checked)}
                className="h-5 w-5 accent-[#0057A8]"
              />
            </label>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#0057A8] px-5 text-sm font-black text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {editingId ? <Save size={18} /> : <Plus size={18} />}
              {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Agregar equipo"}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="h-14 rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-700 transition hover:bg-slate-200"
            >
              {editingId ? "Cancelar edición" : "Limpiar"}
            </button>
          </div>
        </form>

        {/* ============ Lista ============ */}
        <section className="h-fit rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {(["todos", ...SEMINUEVO_STATUSES] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatusFilter(value)}
                className={`rounded-full px-4 py-2 text-xs font-black transition ${
                  statusFilter === value
                    ? "bg-slate-950 text-white"
                    : "bg-[#f6f8fc] text-slate-600 hover:bg-slate-100"
                }`}
              >
                {value === "todos" ? "Todos" : SEMINUEVO_STATUS_LABELS[value]}
              </button>
            ))}

            <div className="ml-auto flex gap-2">
              <a
                href="/seminuevos"
                target="_blank"
                rel="noopener"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 px-4 text-xs font-black text-slate-700 transition hover:border-[#0057A8] hover:text-[#0057A8]"
              >
                <ExternalLink size={15} />
                Ver página
              </a>
              <button
                type="button"
                onClick={loadItems}
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-slate-950 px-4 text-xs font-black text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                Recargar
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3">
            {loading ? (
              <div className="rounded-[1.5rem] border border-slate-200 p-10 text-center">
                <RefreshCw className="mx-auto mb-4 animate-spin text-[#0057A8]" size={36} />
                <p className="font-black">Cargando equipos...</p>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-[1.5rem] border border-dashed border-slate-300 p-10 text-center">
                <Upload className="mx-auto mb-3 text-slate-300" size={36} />
                <p className="font-black">Aún no hay equipos aquí</p>
                <p className="mt-1 text-sm font-semibold text-slate-500">
                  Agrega el primero con el formulario.
                </p>
              </div>
            ) : (
              filteredItems.map((item) => (
                <article
                  key={item.id}
                  className={`flex gap-4 rounded-[1.5rem] border p-3 transition ${
                    editingId === item.id ? "border-[#0057A8] bg-blue-50/40" : "border-slate-200"
                  } ${item.visible ? "" : "opacity-60"}`}
                >
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#f6f8fc]">
                    {item.photos[0] ? (
                      <img src={item.photos[0]} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Smartphone className="m-auto mt-8 text-slate-300" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-black text-slate-400">
                        {getSeminuevoCode(item.id)}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${STATUS_STYLES[item.status]}`}>
                        {SEMINUEVO_STATUS_LABELS[item.status]}
                      </span>
                      {!item.visible && (
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-black text-[#E31B23]">
                          Oculto
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate text-base font-black">
                      {getSeminuevoTitle(item)}
                    </h3>
                    <p className="truncate text-xs font-semibold text-slate-500">
                      {[item.color, item.batteryHealth !== null ? `Batería ${item.batteryHealth}%` : "", item.grade]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-1 text-sm font-black">{formatSoles(item.price)}</p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        value={item.status}
                        disabled={updatingId === item.id}
                        onChange={(event) =>
                          quickUpdate(item, { status: event.target.value as SeminuevoStatus })
                        }
                        aria-label="Cambiar estado de venta"
                        className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs font-black outline-none"
                      >
                        {SEMINUEVO_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {SEMINUEVO_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                      <IconButton icon={item.visible ? EyeOff : Eye} label={item.visible ? "Ocultar" : "Mostrar"} onClick={() => quickUpdate(item, { visible: !item.visible })} disabled={updatingId === item.id} />
                      <IconButton icon={Pencil} label="Editar" onClick={() => startEditing(item)} />
                      <a
                        href={`/seminuevos/${item.id}`}
                        target="_blank"
                        rel="noopener"
                        title="Ver en la página"
                        aria-label="Ver en la página"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:border-[#0057A8] hover:text-[#0057A8]"
                      >
                        <ExternalLink size={15} />
                      </a>
                      <IconButton icon={Trash2} label="Eliminar" onClick={() => setItemToDelete(item)} danger />
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </section>

      <ConfirmModal
        open={Boolean(itemToDelete)}
        title="Eliminar equipo"
        description={
          itemToDelete
            ? `¿Eliminar ${getSeminuevoCode(itemToDelete.id)} · ${getSeminuevoTitle(itemToDelete)}? Si ya se vendió, puedes marcarlo como «Vendido» en vez de borrarlo.`
            : ""
        }
        confirmText="Sí, eliminar"
        loading={deleting}
        danger
        onCancel={() => setItemToDelete(null)}
        onConfirm={confirmDelete}
      />
    </AdminShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-black text-slate-700">{label}</span>
      <div className="mt-2">{children}</div>
    </label>
  );
}

function MiniButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow transition disabled:opacity-30 ${
        danger ? "text-[#E31B23] hover:bg-red-50" : "text-slate-700 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function IconButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 transition disabled:opacity-50 ${
        danger
          ? "text-[#E31B23] hover:border-[#E31B23] hover:bg-red-50"
          : "text-slate-600 hover:border-[#0057A8] hover:text-[#0057A8]"
      }`}
    >
      <Icon size={15} />
    </button>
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
  value: number;
  icon: LucideIcon;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-[1.7rem] border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-3xl font-black text-slate-950">{value}</p>
        </div>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${bg}`}>
          <Icon className={color} size={24} />
        </div>
      </div>
    </div>
  );
}
