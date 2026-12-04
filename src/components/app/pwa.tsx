"use client";

import { useCallback, useEffect, useState } from "react";

export function useEffectOnce(effect: () => void | (() => void)) {
  useEffect(effect, []);
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type Platform = "ios" | "android" | "desktop" | "unknown";

export function usePwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [platform, setPlatform] = useState<Platform>("unknown");
  const [inIframe, setInIframe] = useState(false);

  useEffectOnce(() => {
    const st =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setStandalone(st);
    // The app may be displayed inside the chat preview panel (an iframe).
    // Chrome/Edge never fire `beforeinstallprompt` for embedded frames, so we
    // detect it and guide the user to open the app in its own tab first.
    try {
      setInIframe(window.self !== window.top);
    } catch {
      // Cross-origin access threw => we are definitely embedded.
      setInIframe(true);
    }

    const ua = navigator.userAgent;
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/.test(ua);
    setPlatform(isIOS ? "ios" : isAndroid ? "android" : "desktop");

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  });

  const install = useCallback(async () => {
    if (!deferred) return "unavailable" as const;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setDeferred(null);
    return choice.outcome;
  }, [deferred]);

  const canPrompt = !!deferred && !standalone && !installed;

  return { canPrompt, installed, standalone, platform, inIframe, install };
}

export function ServiceWorkerRegister() {
  useEffectOnce(() => {
    if ("serviceWorker" in navigator) {
      // Dev mode flag: the SW reads it from its own script URL (see sw.js) and
      // disables HTML/JS caching so dev recompiles never hydrate stale code.
      const swUrl = process.env.NODE_ENV !== "production" ? "/sw.js?dev=1" : "/sw.js";
      navigator.serviceWorker.register(swUrl).then((reg) => {
        const isDev = process.env.NODE_ENV !== "production";
        const purge = () => reg.active?.postMessage({ type: isDev ? "PURGE_NEXT" : "MODE_PROD" });
        if (reg.active) purge();
        navigator.serviceWorker.addEventListener("controllerchange", purge);
      }).catch(() => {});
    }
  });
  return null;
}
