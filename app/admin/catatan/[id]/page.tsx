import type { Metadata } from "next";
import { Suspense } from "react";
import { TinjauCatatan } from "@/components/tinjau-catatan";

export const metadata: Metadata = { title: "Tinjau catatan" };

export const instant = false; // lihat Penjaga di app/admin/layout.tsx

export default function AdminTinjauCatatanPage({ params }: PageProps<"/admin/catatan/[id]">) {
  return <Suspense>{params.then(({ id }) => <TinjauCatatan key={id} id={id} />)}</Suspense>;
}
