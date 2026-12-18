"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function ApprovalWatcher({ current }: { current: string }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;

    async function check() {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/me/status", { cache: "no-store" });
        if (!res.ok) return;
        const { status } = (await res.json()) as { status: string | null };
        if (stopped || !status || status === current) return;
        stopped = true;
        if (status === "APROBADO") router.replace("/dashboard");
        else router.refresh(); // rechazado o desactivado: actualiza el mensaje
      } catch {
        // sin conexión: se reintenta en el siguiente ciclo
      }
    }

    void check();
    const timer = setInterval(check, 5000);
    window.addEventListener("focus", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [current, router]);

  return null;
}