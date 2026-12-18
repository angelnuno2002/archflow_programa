"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { signIn, signOut } from "@/lib/auth";

export async function logout() {
  await signOut({ redirectTo: "/login" });
}

export async function requestLoginLink(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  // El super admin puede entrar aunque todavía no exista en la base
  const isAdmin = !!process.env.ADMIN_EMAIL && email === process.env.ADMIN_EMAIL.toLowerCase();
  if (!isAdmin) {
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!exists) redirect("/login?error=NoRegistrado");
  }

  await signIn("resend", { email, redirectTo: "/dashboard" });
}