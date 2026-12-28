import { Kerangka } from "@/components/kerangka";

export default function Memuat() {
  return (
    <div className="bg-canvas pb-20">
      <div className="mx-auto max-w-6xl px-5 pt-8">
        <Kerangka className="h-5 w-40 bg-white" />
        <Kerangka className="mt-4 h-[300px] bg-white sm:h-[326px]" />
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_300px]">
          <div className="space-y-3">
            <Kerangka className="h-8 w-40 bg-white" />
            <Kerangka className="h-11 bg-white" />
            <Kerangka jumlah={3} className="h-[140px] bg-white" />
          </div>
          <div className="space-y-5">
            <Kerangka className="h-[240px] bg-white" />
          </div>
        </div>
      </div>
    </div>
  );
}
