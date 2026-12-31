import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildMetadata, getShareImageUrl } from "@/lib/site-metadata";
import {
  formatSoles,
  getPublicSeminuevoById,
  getSeminuevoTitle,
} from "@/lib/supabase-seminuevos";

/** Vista previa al compartir el equipo: su foto real, nombre y precio. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const path = `/seminuevos/${id}`;
  const item = await getPublicSeminuevoById(Number(id));

  if (!item) {
    return buildMetadata({
      title: "Equipo no disponible",
      description: "Mira todos los seminuevos con fotos reales de RCA IMPORT.",
      path,
    });
  }

  const title = getSeminuevoTitle(item);
  const details = [
    item.color,
    item.batteryHealth !== null ? `Batería ${item.batteryHealth}%` : "",
    item.grade,
    item.status === "disponible" ? "Fotos reales del equipo" : item.status === "vendido" ? "Vendido" : "Reservado",
  ].filter(Boolean);

  return buildMetadata({
    title: `${title} seminuevo`,
    shareTitle: `${title} · ${formatSoles(item.price)}`,
    description: `${details.join(" · ")}. RCA IMPORT, Tacna.`,
    path,
    image: item.photos[0]
      ? { url: getShareImageUrl(item.photos[0]), alt: title }
      : undefined,
  });
}

export default function SeminuevoLayout({ children }: { children: ReactNode }) {
  return children;
}
