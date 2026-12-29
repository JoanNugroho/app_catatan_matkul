import type { Metadata } from "next";
import { FormLupaSandi } from "@/components/form-sandi";

export const metadata: Metadata = { title: "Lupa Sandi", description: "Buat sandi baru untuk akun Camat." };

export default function LupaSandiPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-md px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Lupa sandi</h1>
        <p className="mt-2 text-ink-soft">Isi email akunmu. Kami kirim tautan untuk membuat sandi baru.</p>
        <div className="mt-8">
          <FormLupaSandi />
        </div>
      </div>
    </div>
  );
}
