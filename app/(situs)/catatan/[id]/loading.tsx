import { Kerangka } from "@/components/kerangka";

export default function Memuat() {
  return (
    <div className="bg-canvas pb-20">
      <div className="mx-auto max-w-6xl px-5 pt-8">
        <Kerangka className="h-5 w-64 bg-lembar" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
          <Kerangka className="h-[720px] bg-lembar" />
          <Kerangka className="h-[380px] bg-lembar" />
        </div>
      </div>
    </div>
  );
}
