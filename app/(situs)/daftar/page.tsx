import type { Metadata } from "next";
import { HalamanKertas } from "@/components/halaman-kertas";
import { FormAuth } from "@/components/form-auth";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Buat akun Camat.",
};

export default function DaftarPage() {
  return (
    <HalamanKertas judul="Buat akun" sub="Gratis. Dengan akun kamu bisa membagikan catatan kuliahmu." lebar="max-w-md">
          <FormAuth mode="daftar" />
    </HalamanKertas>
  );
}
