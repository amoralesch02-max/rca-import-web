import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { buildMetadata } from "@/lib/site-metadata";
import "./seminuevos.css";

/** Tipografía propia de esta sección, distinta a la tienda principal. */
const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-sn",
  display: "swap",
});

export const metadata: Metadata = buildMetadata({
  title: "Seminuevos con fotos reales",
  shareTitle: "Seminuevos con fotos reales | RCA IMPORT",
  description:
    "iPhones seminuevos fotografiados tal como los vas a recibir: batería, estado y detalles a la vista. Consulta por WhatsApp en RCA IMPORT, Tacna.",
  path: "/seminuevos",
});

export default function SeminuevosLayout({ children }: { children: ReactNode }) {
  return <div className={`${display.variable} sn-page min-h-screen`}>{children}</div>;
}
