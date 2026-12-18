"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function SessionWatcher() {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;

    async function check() {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/me/status", { cache: "no-store" });
        if (!res.ok) return; // 401: todavía no abriste el enlace
        const { status } = (await res.json()) as { status: string | null };
        if (stopped || !status) return;
        stopped = true;
        router.replace(status === "APROBADO" ? "/dashboard" : "/espera");
      } catch {
        // sin conexión: se reintenta en el siguiente ciclo
      }
    }

    const timer = setInterval(check, 3000);
    window.addEventListener("focus", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [router]);

  return null;
}