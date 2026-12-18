"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { deletableRoles } from "@/lib/roles";

async function setStatus(
  userId: string,
  from: "APROBADO" | "INACTIVO",
  to: "APROBADO" | "INACTIVO",
) {
  const actor = await requireStaff();
  if (actor.id === userId) throw new Error("No puedes cambiar tu propia cuenta");

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true },
  });
  if (!target || target.status !== from) throw new Error("La cuenta no está en el estado esperado");
  if (!deletableRoles(actor.role).includes(target.role)) {
    throw new Error("No tienes permiso para esta acción");
  }

  await prisma.user.update({ where: { id: userId, status: from }, data: { status: to } });
  if (to === "INACTIVO") await prisma.session.deleteMany({ where: { userId } });

  revalidatePath("/clients");
  revalidatePath("/team");
}

export async function removeClient(id: string) {
  await setStatus(id, "APROBADO", "INACTIVO");
  redirect("/clients");
}

export async function restoreClient(id: string) {
  await setStatus(id, "INACTIVO", "APROBADO");
  redirect("/clients");
}

export async function removeStaff(id: string) {
  await setStatus(id, "APROBADO", "INACTIVO");
  redirect("/team");
}

export async function restoreStaff(id: string) {
  await setStatus(id, "INACTIVO", "APROBADO");
  redirect("/team");
}