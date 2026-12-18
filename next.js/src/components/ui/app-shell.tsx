import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/lib/permissions";
import { getUserInfo } from "@/lib/user-info";
import { AppHeader } from "./app-header";
import { Logo } from "./logo";
import { requireSignedIn } from "@/lib/permissions";
import { deletableRoles } from "@/lib/roles";

async function Header() {
  const user = await requireSignedIn();
  const email = user.email ?? "";
  const info = await getUserInfo(user.id);


  return (
    <AppHeader
    email={email}
    tier={info.tier}
    showClients={info.isStaff}
    showRequests={info.isStaff}
    showTeam={deletableRoles(info.role).length > 0}
  />
);
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <Suspense
        fallback={
          <header className="border-b bg-white px-6 py-4">
            <Logo className="text-[#1f4b7b]" />
          </header>
        }
      >
        <Header />
      </Suspense>
      <main className="mx-auto w-full max-w-[110rem] space-y-8 p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}