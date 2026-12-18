"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { seesAllProjects } from "@/lib/roles";

export async function setArchitectProjects(userId: string, formData: FormData) {
  const actor = await requireStaff();
  if (!seesAllProjects(actor.role)) throw new Error("Solo un administrador puede asignar arquitectos");

  const target = await prisma.user.findFirst({
    where: { id: userId, role: "ARQUITECTO", status: "APROBADO" },
    select: { id: true },
  });
  if (!target) throw new Error("Arquitecto no encontrado");

  const active = await prisma.project.findMany({ where: { status: "ACTIVO" }, select: { id: true } });
  const activeIds = new Set(active.map((p) => p.id));
  const wanted = new Set(
    formData.getAll("projectId").map(String).filter((id) => activeIds.has(id)),
  );

  // Solo toca proyectos activos: las asignaciones a archivados se conservan
  const current = await prisma.projectMember.findMany({
    where: { userId, projectId: { in: [...activeIds] } },
    select: { id: true, projectId: true },
  });
  const have = new Set(current.map((m) => m.projectId));

  await prisma.$transaction([
    prisma.projectMember.createMany({
      data: [...wanted]
        .filter((id) => !have.has(id))
        .map((projectId) => ({ projectId, userId, role: "COLABORADOR" as const })),
    }),
    prisma.projectMember.deleteMany({
      where: { id: { in: current.filter((m) => !wanted.has(m.projectId)).map((m) => m.id) } },
    }),
  ]);

  revalidatePath(`/team/${userId}`);
}