import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormUnggah } from "@/components/form-unggah";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { penggunaSaatIni } from "@/lib/auth";
import { formatUkuran } from "@/lib/format";
import { catatanUntukDiubah, semuaMatkul } from "@/lib/kueri";
import { daftarTahunAjaran } from "@/lib/unggah";

export const metadata: Metadata = { title: "Ubah Catatan", robots: { index: false } };

export default function UbahCatatanPage({ params }: PageProps<"/catatan/[id]/ubah">) {
  return (
    <HalamanKertas judul="Ubah catatan" sub="Mengganti berkas membuat catatan ditinjau admin lagi. Mengubah keterangannya saja tidak." kembali={{ href: "/catatan-saya", label: "Catatan saya" }}>
          <Suspense fallback={<Kerangka className="h-[560px] bg-lembar" />}>
            <Isi params={params} />
          </Suspense>
    </HalamanKertas>
  );
}

async function Isi({ params }: Pick<PageProps<"/catatan/[id]/ubah">, "params">) {
  await connection();
  const [{ id }, u] = await Promise.all([params, penggunaSaatIni()]);
  if (!u) return <MasukDulu lanjut={`/catatan/${id}/ubah`} teks="Masuk dengan akun yang mengunggah catatan ini untuk mengubahnya." />;
  const [c, daftar] = await Promise.all([catatanUntukDiubah(id, u.id), semuaMatkul()]);
  if (!c) notFound();

  const pilihan = daftar.map(({ slug, kode, nama, semester, prodi }) => ({ slug, kode, nama, semester, prodi }));
  // mata kuliahnya bisa sudah dinonaktifkan sejak catatan ini diunggah
  if (!pilihan.some((m) => m.slug === c.matkul.slug)) pilihan.push(c.matkul);
  return (
    <FormUnggah
      daftar={pilihan}
      tahunAjaran={[...new Set([...daftarTahunAjaran(new Date()), c.tahunAjaran])].filter(Boolean)}
      matkulAwal={c.matkul.slug}
      ubah={{
        id: c.id,
        versi: c.diperbarui.toISOString(),
        status: c.status,
        berkas: c.adaBerkas ? `${c.namaBerkasAsli || "berkas catatan"} (${formatUkuran(c.ukuranByte ?? 0)})` : "",
        isian: {
          judul: c.judul,
          semester: String(c.matkul.semester),
          matkul: c.matkul.slug,
          tahunAjaran: c.tahunAjaran,
          pertemuan: String(c.pertemuan),
          deskripsi: c.deskripsi,
          tag: c.tag.join(", "),
          pernyataanKaryaSendiri: false,
        },
      }}
    />
  );
}
