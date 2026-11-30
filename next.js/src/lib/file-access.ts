import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// Devuelve la membresía si el usuario tiene sesión, está aprobado y es del proyecto
export async function memberAccess(projectId: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  return prisma.projectMember.findFirst({
    where: { projectId, userId, user: { status: "APROBADO" } },
    select: { role: true, userId: true },
  });
}