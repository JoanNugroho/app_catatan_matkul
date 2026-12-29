import { tolakLintasSitus } from "@/lib/api";
import { hapusSesi } from "@/lib/auth";

export async function POST(req: Request) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  await hapusSesi();
  return new Response(null, { status: 204 });
}
