"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/permissions";

const nameSchema = z.string().trim().min(1, "Escribe un nombre").max(60, "Máximo 60 caracteres");

function parseName(formData: FormData) {
  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  return parsed.data;
}

async function folderWithAccess(folderId: string) {
  const folder = await prisma.phaseFolder.findUnique({ where: { id: folderId } });
  if (!folder) throw new Error("Carpeta no encontrada");
  await requireMember(folder.projectId, ["ARQUITECTO"]);
  return folder;
}

export async function createFolder(projectId: string, formData: FormData) {
  await requireMember(projectId, ["ARQUITECTO", "COLABORADOR"]);
  await requireMember(projectId, ["ARQUITECTO"]);
  await prisma.phaseFolder.create({ data: { projectId, name: parseName(formData) } });
  revalidatePath(`/projects/${projectId}`);
}

export async function renameFolder(folderId: string, formData: FormData) {
  const folder = await folderWithAccess(folderId);
  await prisma.phaseFolder.update({ where: { id: folderId }, data: { name: parseName(formData) } });
  revalidatePath(`/projects/${folder.projectId}`);
}

// Las subcarpetas y fases de la carpeta pasan al nivel de arriba
export async function deleteFolder(folderId: string) {
  const folder = await folderWithAccess(folderId);

  await prisma.$transaction(async (tx) => {
    await tx.phaseFolder.updateMany({
      where: { parentId: folderId },
      data: { parentId: folder.parentId },
    });

    const last = await tx.phase.aggregate({
      where: { projectId: folder.projectId, folderId: folder.parentId },
      _max: { order: true },
    });
    const moving = await tx.phase.findMany({
      where: { folderId },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    let next = last._max.order ?? 0;
    for (const p of moving) {
      next += 1;
      await tx.phase.update({ where: { id: p.id }, data: { folderId: folder.parentId, order: next } });
    }

    await tx.phaseFolder.delete({ where: { id: folderId } });
  });

  revalidatePath(`/projects/${folder.projectId}`);
}

export async function moveFolder(folderId: string, parentId: string | null) {
  const folder = await folderWithAccess(folderId);

  if (parentId) {
    const all = await prisma.phaseFolder.findMany({
      where: { projectId: folder.projectId },
      select: { id: true, parentId: true },
    });
    const parents = new Map(all.map((f) => [f.id, f.parentId]));
    if (!parents.has(parentId)) throw new Error("Carpeta no válida");

    // Sube por los padres del destino: si aparece esta carpeta, sería un ciclo
    for (let cur: string | null = parentId; cur; cur = parents.get(cur) ?? null) {
      if (cur === folderId) throw new Error("Una carpeta no puede ir dentro de sí misma");
    }
  }

  await prisma.phaseFolder.update({ where: { id: folderId }, data: { parentId } });
  revalidatePath(`/projects/${folder.projectId}`);
}