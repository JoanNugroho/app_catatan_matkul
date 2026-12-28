import { Kerangka } from "@/components/kerangka";

export default function Memuat() {
  return (
    <div className="bg-sand/60 px-3 py-8 sm:px-5 sm:py-12">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-white shadow-[0_40px_80px_-40px_rgba(60,40,10,.35)]">
        <div className="h-36 bg-ink sm:h-44" />
        <div className="grid gap-10 p-6 pt-24 sm:p-10 sm:pt-24 lg:grid-cols-[1.2fr_1fr]">
          <Kerangka className="h-[420px] bg-canvas" />
          <Kerangka className="h-[420px] bg-canvas" />
        </div>
      </div>
    </div>
  );
}
