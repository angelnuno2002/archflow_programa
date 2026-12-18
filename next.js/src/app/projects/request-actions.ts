"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/permissions";

const textSchema = z
  .string()
  .trim()
  .min(3, "Describe el cambio (mínimo 3 caracteres)")
  .max(2000, "Máximo 2000 caracteres");

// Solo los clientes del proyecto pueden pedir cambios
export async function createRequest(projectId: string, text: string) {
  const { user } = await requireMember(projectId, ["CLIENTE"]);

  const parsed = textSchema.safeParse(text);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;

  const created = await prisma.changeRequest.create({
    data: { projectId, authorId: user.id, text: parsed.data },
    select: { id: true },
  });
  return { id: created.id } as const;
}

export async function setRequestStatus(requestId: string, status: "ABIERTA" | "ATENDIDA") {
  const found = await prisma.changeRequest.findUnique({
    where: { id: requestId },
    select: { projectId: true },
  });
  if (!found) throw new Error("Solicitud no encontrada");

  await requireMember(found.projectId, ["ARQUITECTO", "COLABORADOR"]);

  await prisma.changeRequest.update({
    where: { id: requestId },
    data: { status, resolvedAt: status === "ATENDIDA" ? new Date() : null },
  });
  revalidatePath(`/projects/${found.projectId}`);
}