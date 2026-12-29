import type { Metadata } from "next";
import { HalamanKertas } from "@/components/halaman-kertas";
import { FormLupaSandi } from "@/components/form-sandi";

export const metadata: Metadata = { title: "Lupa Sandi", description: "Buat sandi baru untuk akun Camat." };

export default function LupaSandiPage() {
  return (
    <HalamanKertas judul="Lupa sandi" sub="Isi email akunmu. Kami kirim tautan untuk membuat sandi baru." lebar="max-w-md">
          <FormLupaSandi />
    </HalamanKertas>
  );
}
