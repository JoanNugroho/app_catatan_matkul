import { HalamanAdmin, Ringkasan } from "@/components/panel-admin";
import { StatistikAdmin } from "@/components/statistik-admin";

export default function AdminPage() {
  return (
    <HalamanAdmin judul="Ringkasan" sub="Yang perlu ditindaklanjuti hari ini, dan perkembangan situs 30 hari terakhir.">
      <Ringkasan />
      <StatistikAdmin />
    </HalamanAdmin>
  );
}
