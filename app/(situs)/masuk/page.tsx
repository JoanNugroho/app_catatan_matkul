import type { Metadata } from "next";
import { HalamanKertas } from "@/components/halaman-kertas";
import { FormAuth } from "@/components/form-auth";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke Camat untuk mengirim dan melaporkan catatan.",
};

export default function MasukPage() {
  return (
    <HalamanKertas judul="Masuk" sub="Masuk untuk mengirim catatan atau melaporkan catatan yang bermasalah." lebar="max-w-md">
          <FormAuth mode="masuk" />
    </HalamanKertas>
  );
}
