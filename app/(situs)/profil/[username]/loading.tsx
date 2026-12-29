import { Kerangka } from "@/components/kerangka";

export default function Memuat() {
  return (
    <div className="halaman-malam">
      <div className="mx-auto max-w-[1320px] px-5 pt-10 pb-20 sm:px-8 sm:pt-14">
        <Kerangka className="h-[300px] bg-kertas/10" />
      </div>
      <div className="bg-kertas">
        <div className="mx-auto grid max-w-[1320px] gap-14 px-5 pt-14 pb-24 sm:px-8 sm:pt-20 lg:grid-cols-[1.6fr_1fr]">
          <Kerangka jumlah={2} className="h-[420px] bg-ink/10" />
        </div>
      </div>
    </div>
  );
}
