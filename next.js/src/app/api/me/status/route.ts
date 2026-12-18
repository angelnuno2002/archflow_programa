import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new Response(null, { status: 401 });

  const me = await prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
  return Response.json(
    { status: me?.status ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}