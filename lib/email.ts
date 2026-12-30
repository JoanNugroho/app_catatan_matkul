/**
 * Kirim email lewat SMTP_URL. Kalau kosong saat pengembangan, isinya dicetak ke
 * terminal supaya tautan verifikasi dan reset tetap bisa dicoba.
 */
export const emailAktif = () => Boolean(process.env.SMTP_URL);

/**
 * Di server produksi tanpa SMTP_URL tautannya tidak akan pernah sampai, jadi verifikasi email tidak diwajibkan.
 * Kolom `emailTerverifikasi` tidak ikut diubah: begitu SMTP_URL diisi, verifikasinya wajib lagi.
 */
export const wajibVerifikasi = () => emailAktif() || process.env.NODE_ENV !== "production";

/** Alamat situs dari env, bukan dari header Host, supaya tautan di email tidak bisa dipalsukan. */
export const tautan = (jalur: string) => {
  const dasar =
    process.env.SITUS_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");
  return new URL(jalur, dasar).href;
};

export type Email = { ke: string; judul: string; teks: string };

/** Tidak pernah melempar: email gagal tidak boleh membatalkan aksi utamanya. */
export async function kirimEmail({ ke, judul, teks }: Email) {
  if (!emailAktif()) {
    if (process.env.NODE_ENV === "production") console.error("SMTP_URL belum diisi, email tidak terkirim.");
    else console.info(`\n[email] Kepada: ${ke}\n[email] ${judul}\n${teks}\n`);
    return;
  }
  try {
    const { createTransport } = await import("nodemailer");
    await createTransport(process.env.SMTP_URL).sendMail({
      from: process.env.EMAIL_DARI || "CatatanMatkul <no-reply@localhost>",
      to: ke,
      subject: judul,
      text: teks,
    });
  } catch (e) {
    console.error("Email gagal dikirim:", (e as Error).message);
  }
}
