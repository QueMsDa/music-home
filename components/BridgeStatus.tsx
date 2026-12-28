"use client";

import { useEffect, useState } from "react";

export default function BridgeStatus() {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    async function check() {
      try {
        const res = await fetch("/api/status");
        const data = await res.json();
        setOnline(data.online);
      } catch {
        setOnline(false);
      }
    }
    check();
    const id = setInterval(check, 10_000);
    return () => clearInterval(id);
  }, []);

  if (online === null) return null;

  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span
        className={`w-2 h-2 rounded-full ${
          online ? "bg-accent animate-pulse" : "bg-red-500"
        }`}
      />
      <span className={online ? "text-accent" : "text-red-400"}>
        Bridge {online ? "conectado" : "desconectado"}
      </span>
    </div>
  );
}
