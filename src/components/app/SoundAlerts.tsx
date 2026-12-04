"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { isSoundEnabled, playStockOutSound, playNewOrderSound, primeAudio } from "@/lib/sounds";

type Monitor = {
  alerts: { id: string; name: string; type: string }[];
  pendingOrders: string[];
};

/**
 * Stock-change watcher: announces NEW events only (never replays old ones).
 * • A material that just hit 0 (نفق)   → urgent sound + toast
 * • A new pending material request     → ding + toast
 * Sources: instant local "stats-updated" events, tab re-focus, and a 20s
 * poll that also catches changes made from another device/session.
 */
export default function SoundAlerts() {
  const { t } = useLang();
  const { toast } = useToast();
  const prev = useRef<Monitor | null>(null);

  useEffect(() => {
    let alive = true;

    const check = async (announce: boolean) => {
      try {
        const s = await api<Monitor>("/api/monitor");
        if (!alive) return;
        const p = prev.current;
        prev.current = s;
        if (!p || !announce) return;

        const prevOut = new Set(p.alerts.filter((a) => a.type === "OUT").map((a) => a.id));
        const newOut = s.alerts.filter((a) => a.type === "OUT" && !prevOut.has(a.id));
        const prevOrders = new Set(p.pendingOrders);
        const newOrders = s.pendingOrders.filter((id) => !prevOrders.has(id)).length;

        if (newOut.length > 0) {
          if (isSoundEnabled()) playStockOutSound();
          const names =
            newOut
              .slice(0, 3)
              .map((a) => a.name)
              .join("، ") + (newOut.length > 3 ? ` +${newOut.length - 3}` : "");
          toast({ title: t("نفق مادة من المخزون ⚠️"), description: names });
        }
        if (newOrders > 0) {
          if (isSoundEnabled()) playNewOrderSound();
          toast({ title: t("طلب مادة جديد 📋"), description: t("{0} طلب جديد بانتظار الموافقة", [newOrders]) });
        }
      } catch {}
    };

    // Baseline snapshot on mount (silent), then watch for changes.
    check(false);
    const iv = window.setInterval(() => check(true), 20000);
    const onStats = () => check(true);
    const onVisible = () => {
      if (document.visibilityState === "visible") check(true);
    };
    window.addEventListener("stats-updated", onStats);
    document.addEventListener("visibilitychange", onVisible);

    // Browsers block audio until the first user gesture — prime it.
    window.addEventListener("pointerdown", primeAudio, { once: true });
    window.addEventListener("keydown", primeAudio, { once: true });

    return () => {
      alive = false;
      window.clearInterval(iv);
      window.removeEventListener("stats-updated", onStats);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", primeAudio);
      window.removeEventListener("keydown", primeAudio);
    };
  }, [t, toast]);

  return null;
}
