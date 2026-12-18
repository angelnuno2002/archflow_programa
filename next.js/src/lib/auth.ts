import NextAuth from "next-auth";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: {
    ...PrismaAdapter(prisma),
    // Si la sesión ya no existe, no falla
    deleteSession: async (sessionToken: string) => {
      await prisma.session.deleteMany({ where: { sessionToken } });
    },
  },
  session: { strategy: "database" },
  pages: { signIn: "/login", verifyRequest: "/login/Revisa-tu-correo" },
  providers: [
    Resend({
      from: process.env.EMAIL_FROM,
      async sendVerificationRequest({ identifier, url, provider }) {
        if (process.env.NODE_ENV === "development") {
          console.log(`\nEnlace de acceso para ${identifier}:\n${url}\n`);
          return;
        }
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: provider.from,
            to: identifier,
            subject: "Tu acceso a ArchFlow",
            html: `<p>Entra a ArchFlow: <a href="${url}">iniciar sesión</a></p>`,
          }),
        });
      },
    }),
  ],
  events: {
    async createUser({ user }) {
      if (user.email?.toLowerCase() === process.env.ADMIN_EMAIL?.toLowerCase()) {
        await prisma.user.update({ where: { id: user.id! }, data: { role: "SUPER_ADMIN", status: "APROBADO" } });
      }
    },
  },

  callbacks: {
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      if (!email) return false;
      if (email === process.env.ADMIN_EMAIL?.toLowerCase()) return true;
      return !!(await prisma.user.findUnique({ where: { email } }));
    },
    async session({ session, user }) {
      session.user.id = user.id;
      return session;
      
    },
  },
});

pages: {
  signIn: "/login";
  error: "/login";
  verifyRequest: "/login/revisa-tu-correo";
}