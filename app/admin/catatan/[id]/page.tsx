import type { Metadata } from "next";
import { Suspense } from "react";
import { TinjauCatatan } from "@/components/tinjau-catatan";

export const metadata: Metadata = { title: "Tinjau catatan" };

export default function AdminTinjauCatatanPage({ params }: PageProps<"/admin/catatan/[id]">) {
  return <Suspense>{params.then(({ id }) => <TinjauCatatan key={id} id={id} />)}</Suspense>;
}
