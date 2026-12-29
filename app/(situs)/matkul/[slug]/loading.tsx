import { Kerangka } from "@/components/kerangka";

export default function Memuat() {
  return (
    <div className="halaman-malam">
      <div className="mx-auto max-w-[1320px] px-5 pt-10 pb-14 sm:px-8 sm:pt-14 sm:pb-20">
        <Kerangka className="h-5 w-40 bg-kertas/10" />
        <Kerangka className="mt-6 h-[330px] bg-kertas/10 lg:h-[450px]" />
      </div>
      <div className="bg-kertas">
        <div className="mx-auto max-w-[1320px] space-y-4 px-5 pt-14 pb-24 sm:px-8 sm:pt-20">
          <Kerangka className="h-11 w-56 bg-ink/10" />
          <Kerangka jumlah={3} className="h-[140px] bg-ink/10" />
        </div>
      </div>
    </div>
  );
}
