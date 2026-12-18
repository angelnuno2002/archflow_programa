import type { UserRole } from "@/generated/prisma/enums";

export const ROLE_LABEL: Record<UserRole, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Administrador",
  ARQUITECTO: "Arquitecto",
  CLIENTE: "Cliente",
};

// Super admin y administrador ven y gestionan todos los proyectos
export function seesAllProjects(role: UserRole) {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

// Filtro de Prisma: qué proyectos puede ver cada rol
export function projectScope(userId: string, role: UserRole) {
  return seesAllProjects(role) ? {} : { members: { some: { userId } } };
}

// Qué solicitudes de registro puede resolver cada rol
export function approvableRoles(role: UserRole): UserRole[] {
  if (role === "SUPER_ADMIN") return ["ADMIN", "ARQUITECTO", "CLIENTE"];
  if (role === "ADMIN") return ["ARQUITECTO", "CLIENTE"];
  if (role === "ARQUITECTO") return ["CLIENTE"];
  return [];
}

// A quién puede eliminar y restaurar cada rol (se desactiva la cuenta, no se borran datos)
export function deletableRoles(role: UserRole): UserRole[] {
  if (role === "SUPER_ADMIN") return ["ADMIN", "ARQUITECTO", "CLIENTE"];
  if (role === "ADMIN") return ["ARQUITECTO", "CLIENTE"];
  return [];
}