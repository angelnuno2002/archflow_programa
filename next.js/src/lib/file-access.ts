import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { seesAllProjects } from "@/lib/roles";

export async function memberAccess(projectId: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true },
  });
  if (!me || me.status !== "APROBADO") return null;

  if (seesAllProjects(me.role)) {
    const exists = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    return exists ? { role: "ARQUITECTO" as const, userId } : null;
  }

  const assigned = await prisma.projectMember.findFirst({
    where: { projectId, userId },
    select: { id: true },
  });
  if (!assigned) return null;

  return { role: me.role === "CLIENTE" ? ("CLIENTE" as const) : ("ARQUITECTO" as const), userId };
}