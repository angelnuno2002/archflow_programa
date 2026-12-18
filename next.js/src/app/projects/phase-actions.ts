"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/permissions";

const phaseSchema = z.object({
  name: z.string().trim().min(2, "El nombre necesita al menos 2 caracteres").max(80),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de entrega es obligatoria")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Fecha inválida"),
  folderId: z.string(),
});

// Mediodía UTC para que la fecha no se corra de día por la zona horaria
function parseDue(value: string) {
  return new Date(`${value}T12:00:00.000Z`);
}

function parseForm(formData: FormData) {
  const parsed = phaseSchema.safeParse({
    name: formData.get("name"),
    dueDate: formData.get("dueDate") ?? "",
    folderId: formData.get("folderId") ?? "",
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  return { ...parsed.data, folderId: parsed.data.folderId || null };
}

// El proyecto se deduce de la fase en la base de datos, nunca de lo que mande el navegador
async function phaseWithAccess(phaseId: string) {
  const phase = await prisma.phase.findUnique({ where: { id: phaseId } });
  if (!phase) throw new Error("Fase no encontrada");
  await requireMember(phase.projectId, ["ARQUITECTO"]);
  return phase;
}

async function checkFolder(projectId: string, folderId: string | null) {
  if (!folderId) return;
  const ok = await prisma.phaseFolder.findFirst({
    where: { id: folderId, projectId },
    select: { id: true },
  });
  if (!ok) throw new Error("Carpeta no válida");
}

async function nextOrder(projectId: string, folderId: string | null) {
  const last = await prisma.phase.aggregate({
    where: { projectId, folderId },
    _max: { order: true },
  });
  return (last._max.order ?? 0) + 1;
}

async function renumber(tx: Prisma.TransactionClient, projectId: string, folderId: string | null) {
  const rest = await tx.phase.findMany({
    where: { projectId, folderId },
    orderBy: [{ order: "asc" }, { id: "asc" }],
    select: { id: true, order: true },
  });
  for (const [i, p] of rest.entries()) {
    if (p.order !== i + 1) await tx.phase.update({ where: { id: p.id }, data: { order: i + 1 } });
  }
}

export async function addPhase(projectId: string, formData: FormData) {
  await requireMember(projectId, ["ARQUITECTO", "COLABORADOR"]);
  await requireMember(projectId, ["ARQUITECTO"]);
  const data = parseForm(formData);
  await checkFolder(projectId, data.folderId);

  await prisma.phase.create({
    data: {
      projectId,
      folderId: data.folderId,
      name: data.name,
      order: await nextOrder(projectId, data.folderId),
      dueDate: parseDue(data.dueDate),
    },
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function updatePhase(phaseId: string, formData: FormData) {
  const phase = await phaseWithAccess(phaseId);
  const data = parseForm(formData);
  await checkFolder(phase.projectId, data.folderId);

  if (data.folderId === phase.folderId) {
    await prisma.phase.update({
      where: { id: phaseId },
      data: { name: data.name, dueDate: parseDue(data.dueDate) },
    });
  } else {
    const order = await nextOrder(phase.projectId, data.folderId);
    await prisma.$transaction(async (tx) => {
      await tx.phase.update({
        where: { id: phaseId },
        data: { name: data.name, dueDate: parseDue(data.dueDate), folderId: data.folderId, order },
      });
      await renumber(tx, phase.projectId, phase.folderId);
    });
  }
  revalidatePath(`/projects/${phase.projectId}`);
}

export async function deletePhase(phaseId: string) {
  const phase = await phaseWithAccess(phaseId);

  await prisma.$transaction(async (tx) => {
    await tx.phase.delete({ where: { id: phaseId } });
    await renumber(tx, phase.projectId, phase.folderId);
  });
  revalidatePath(`/projects/${phase.projectId}`);
}

// Flechas: intercambia la fase con su vecina dentro de la misma carpeta
export async function movePhase(phaseId: string, direction: "up" | "down") {
  if (direction !== "up" && direction !== "down") throw new Error("Dirección inválida");
  const phase = await phaseWithAccess(phaseId);

  await prisma.$transaction(async (tx) => {
    const siblings = await tx.phase.findMany({
      where: { projectId: phase.projectId, folderId: phase.folderId },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const from = siblings.findIndex((p) => p.id === phaseId);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= siblings.length) return;

    [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
    for (const [i, p] of siblings.entries()) {
      await tx.phase.update({ where: { id: p.id }, data: { order: i + 1 } });
    }
  });
  revalidatePath(`/projects/${phase.projectId}`);
}

// Arrastrar: coloca la fase en una carpeta (o en la raíz), antes de otra fase o al final
export async function placePhase(phaseId: string, folderId: string | null, beforeId: string | null) {
  const phase = await phaseWithAccess(phaseId);
  await checkFolder(phase.projectId, folderId);

  await prisma.$transaction(async (tx) => {
    const others = await tx.phase.findMany({
      where: { projectId: phase.projectId, folderId, NOT: { id: phaseId } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const ids = others.map((p) => p.id);
    const at = beforeId ? ids.indexOf(beforeId) : -1;
    ids.splice(at === -1 ? ids.length : at, 0, phaseId);

    for (const [i, id] of ids.entries()) {
      await tx.phase.update({
        where: { id },
        data: id === phaseId ? { folderId, order: i + 1 } : { order: i + 1 },
      });
    }
    if (phase.folderId !== folderId) await renumber(tx, phase.projectId, phase.folderId);
  });
  revalidatePath(`/projects/${phase.projectId}`);
}