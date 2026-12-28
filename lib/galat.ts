/** Pelanggaran aturan bisnis; `balas()` di lib/api.ts mengubahnya jadi respons JSON. */
export class GalatAturan extends Error {
  status: number;
  galat?: Record<string, string>;
  constructor(status: number, pesan: string, galat?: Record<string, string>) {
    super(pesan);
    this.status = status;
    this.galat = galat;
  }
}

export const tidakDitemukan = (apa: string) => new GalatAturan(404, `${apa} tidak ditemukan.`);

/** Kode SQLSTATE Postgres dari error Drizzle/driver, beserta nama constraint-nya. */
export function galatDb(e: unknown) {
  const x = ((e as { cause?: unknown })?.cause ?? e) as { code?: string; constraint?: string; constraint_name?: string };
  return { kode: x?.code, batasan: x?.constraint ?? x?.constraint_name ?? "" };
}
