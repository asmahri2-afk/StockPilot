"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard, Package, ClipboardList, ArrowLeftRight, Truck, ShoppingCart,
  Wallet, BarChart3, History, Bot, Users, AlertTriangle, Smartphone, Menu, RefreshCw, Languages,
  Bell, Moon, Sun, Volume2, VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { isSoundEnabled, setSoundEnabled } from "@/lib/sounds";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { LangProvider, useLang } from "@/lib/i18n";
import { usePwaInstall } from "./pwa";
import InstallGuide from "./InstallGuide";
import DashboardSection from "./DashboardSection";
import MaterialsSection from "./MaterialsSection";
import OrdersSection from "./OrdersSection";
import MovementsSection from "./MovementsSection";
import SuppliersSection from "./SuppliersSection";
import PurchaseOrdersSection from "./PurchaseOrdersSection";
import ReportsSection from "./ReportsSection";
import BudgetSection from "./BudgetSection";
import AuditSection from "./AuditSection";
import AssistantSection from "./AssistantSection";
import UsersSection from "./UsersSection";
import SoundAlerts from "./SoundAlerts";

type Stats = {
  lowStockCount: number;
  pendingOrders: number;
  pendingPOs: number;
  alerts: { id: string; code: string; name: string; unit: string; quantity: number; minStock: number; type: string }[];
};

const NAV = [
  { id: "dashboard", label: "لوحة القيادة", icon: LayoutDashboard },
  { id: "alerts", label: "تنبيهات النواقص", icon: AlertTriangle, badgeKey: "lowStockCount" as const },
  { id: "materials", label: "المواد", icon: Package },
  { id: "orders", label: "الطلبات", icon: ClipboardList, badgeKey: "pendingOrders" as const },
  { id: "movements", label: "حركة المخزون", icon: ArrowLeftRight },
  { id: "suppliers", label: "الموردون", icon: Truck },
  { id: "purchase-orders", label: "أوامر الشراء", icon: ShoppingCart },
  { id: "budget", label: "الميزانية", icon: Wallet },
  { id: "reports", label: "التقارير", icon: BarChart3 },
  { id: "audit", label: "سجل التدقيق", icon: History },
  { id: "assistant", label: "المساعد الذكي", icon: Bot },
  { id: "users", label: "المستخدمون", icon: Users },
  { id: "install", label: "تثبيت التطبيق", icon: Smartphone },
];

export type TabId = (typeof NAV)[number]["id"];

function LanguageToggle() {
  const { lang, setLang } = useLang();
  return (
    <Button
      variant="outline"
      size="sm"
      className="no-print gap-1.5"
      onClick={() => setLang(lang === "ar" ? "fr" : "ar")}
      aria-label={lang === "ar" ? "Changer de langue — Français" : "تغيير اللغة — العربية"}
      title={lang === "ar" ? "Français" : "العربية"}
    >
      <Languages className="size-4" aria-hidden="true" />
      <span className="font-semibold">{lang === "ar" ? "FR" : "عربية"}</span>
    </Button>
  );
}

/* ── Dark / light toggle (الضوء) — persists to localStorage, applied pre-paint ── */
function ThemeToggle() {
  const { t } = useLang();
  const [dark, setDark] = useState(false);

  // Sync with the class applied by the pre-paint script in layout.tsx
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time theme bootstrap after hydration
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("stockpilot-theme", next ? "dark" : "light");
    } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#0a0a0a" : "#16a34a");
  };

  return (
    <Button
      variant="outline"
      size="icon"
      className="no-print size-8"
      onClick={toggle}
      aria-label={dark ? t("الوضع النهاري") : t("الوضع الليلي")}
      aria-pressed={dark}
      title={dark ? t("الوضع النهاري") : t("الوضع الليلي")}
    >
      {dark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
    </Button>
  );
}

/* ── Notifications bell — low stock, pending orders, sent purchase orders ── */
function NotificationsBell({ stats, onGo }: { stats: Stats | null; onGo: (id: TabId) => void }) {
  const { t, tv, fmt } = useLang();
  const [open, setOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const alerts = useMemo(() => stats?.alerts ?? [], [stats]);
  const pendingOrders = stats?.pendingOrders ?? 0;
  const pendingPOs = stats?.pendingPOs ?? 0;
  const total = alerts.length + pendingOrders + pendingPOs;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sound-preference bootstrap after hydration
    setSoundOn(isSoundEnabled());
  }, []);

  const go = (id: TabId) => {
    setOpen(false);
    onGo(id);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="no-print relative size-8"
          suppressHydrationWarning
          aria-label={`${t("التنبيهات")}${total > 0 ? ` (${total})` : ""}`}
          title={t("التنبيهات")}
        >
          <Bell className="size-4" aria-hidden="true" />
          {total > 0 && (
            <span className="absolute -top-1.5 -end-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground shadow">
              {total > 99 ? "+99" : total}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="no-print w-80 p-0" aria-describedby={undefined}>
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm font-bold">{t("التنبيهات")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                setSoundEnabled(next);
              }}
              aria-label={t("التنبيه الصوتي")}
              aria-pressed={soundOn}
              title={t("التنبيه الصوتي")}
            >
              {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            </Button>
            {total > 0 ? (
              <Badge variant="outline" className="rounded-full border-destructive/30 bg-destructive/10 text-destructive">{total}</Badge>
            ) : (
              <Badge variant="outline" className="rounded-full border-green-600/40 bg-green-50 text-green-700">✓</Badge>
            )}
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto scroll-thin">
          {total === 0 ? (
            <div className="px-4 py-8 text-center">
              <div className="mb-1 text-3xl" aria-hidden="true">✅</div>
              <div className="text-sm font-semibold">{t("لا توجد تنبيهات")}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{t("كل شيء على ما يرام ✅")}</div>
            </div>
          ) : (
            <>
              {alerts.slice(0, 6).map((a) => (
                <button
                  key={a.id}
                  onClick={() => go("alerts")}
                  className="flex w-full items-center gap-3 border-b px-4 py-2.5 text-start transition-colors hover:bg-accent/50"
                >
                  <span className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    a.type === "OUT" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
                  )}>
                    <AlertTriangle className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a.name}</span>
                    <span className="block text-[11px] text-muted-foreground" dir="auto">
                      {t("نواقص المخزون")} · {fmt.num(a.quantity)} / {fmt.num(a.minStock)} {tv(a.unit)}
                    </span>
                  </span>
                  <Badge variant="outline" className={cn(
                    "shrink-0 rounded-full",
                    a.type === "OUT" ? "border-red-300 bg-red-50 text-red-700" : "border-amber-300 bg-amber-50 text-amber-700"
                  )}>
                    {a.type === "OUT" ? t("نافد") : t("منخفض")}
                  </Badge>
                </button>
              ))}
              {pendingOrders > 0 && (
                <button
                  onClick={() => go("orders")}
                  className="flex w-full items-center gap-3 border-b px-4 py-2.5 text-start transition-colors hover:bg-accent/50"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                    <ClipboardList className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-semibold">{t("طلبات معلقة")}</span>
                  <Badge variant="outline" className="shrink-0 rounded-full border-orange-300 bg-orange-50 text-orange-700">{pendingOrders}</Badge>
                </button>
              )}
              {pendingPOs > 0 && (
                <button
                  onClick={() => go("purchase-orders")}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-start transition-colors hover:bg-accent/50"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <Truck className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-semibold">{t("{0} أمر شراء مرسل", [pendingPOs])}</span>
                  <Badge variant="outline" className="shrink-0 rounded-full border-blue-300 bg-blue-50 text-blue-700">{pendingPOs}</Badge>
                </button>
              )}
            </>
          )}
        </div>

        {total > 0 && (
          <button
            onClick={() => go("alerts")}
            className="w-full border-t px-4 py-2.5 text-center text-xs font-bold text-primary transition-colors hover:bg-accent/50"
          >
            {t("عرض الكل")}
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ── Refresh button with «منذ X / il y a X» last-update timer, as in the mock ── */
function RefreshButton({ spinning, onRefresh }: { spinning: boolean; onRefresh: () => void }) {
  const { t } = useLang();
  const [last, setLast] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time timer bootstrap after hydration
    setLast(Date.now());
    setNow(Date.now());
    const mark = () => setLast(Date.now());
    window.addEventListener("stats-updated", mark);
    window.addEventListener("stockpilot:refreshed", mark);
    const iv = window.setInterval(() => setNow(Date.now()), 5000);
    return () => {
      window.removeEventListener("stats-updated", mark);
      window.removeEventListener("stockpilot:refreshed", mark);
      window.clearInterval(iv);
    };
  }, []);

  let label: string | null = null;
  if (last !== null && now > 0) {
    const s = Math.max(0, Math.floor((now - last) / 1000));
    if (s < 5) label = t("الآن");
    else if (s < 60) label = t("منذ {0} ث", [s]);
    else if (s < 3600) label = t("منذ {0} د", [Math.floor(s / 60)]);
    else label = t("منذ {0} س", [Math.floor(s / 3600)]);
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="no-print gap-1.5 px-2.5"
      onClick={onRefresh}
      aria-label={t("تحديث البيانات")}
      title={t("تحديث البيانات")}
    >
      <RefreshCw className={cn("size-4", spinning && "animate-spin")} aria-hidden="true" />
      {label && (
        <span className="hidden min-w-11 text-center text-xs tabular-nums text-muted-foreground xs:inline sm:inline" suppressHydrationWarning>
          {label}
        </span>
      )}
    </Button>
  );
}

function Shell() {
  const { t, lang } = useLang();
  // Always start with "dashboard" on both server and client to avoid hydration mismatch;
  // sync with ?tab= from the URL right after mount.
  const [tab, setTab] = useState<TabId>("dashboard" as TabId);
  const [stats, setStats] = useState<Stats | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);
  const { toast } = useToast();
  const { canPrompt, installed, standalone, platform, inIframe, install } = usePwaInstall();

  const refreshStats = useCallback(() => {
    api<Stats>("/api/stats").then(setStats).catch(() => {});
  }, []);

  useEffect(() => {
    refreshStats();
    const onUpdate = () => refreshStats();
    window.addEventListener("stats-updated", onUpdate);
    return () => window.removeEventListener("stats-updated", onUpdate);
  }, [refreshStats]);

  // «Actualiser les données»: refetch header stats AND remount the active
  // section (key=tick) so every table/card reloads from the database.
  const doRefresh = useCallback(async () => {
    setRefreshing(true);
    setTick((x) => x + 1);
    try {
      setStats(await api<Stats>("/api/stats"));
    } catch {}
    setRefreshing(false);
    window.dispatchEvent(new Event("stockpilot:refreshed"));
    toast({ title: t("تم تحديث البيانات ✅") });
  }, [t, toast]);

  useEffect(() => {
    // Sync initial tab from the URL right after mount (post-hydration) so deep
    // links like /?tab=orders work. This intentionally runs exactly once; the
    // setState here is the standard URL->state bootstrap pattern, not a
    // render-cascading side effect.
    const t = new URLSearchParams(window.location.search).get("tab") as TabId | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time URL -> state bootstrap after hydration
    if (t && NAV.some((n) => n.id === t) && t !== "dashboard") setTab(t);
  }, []);

  const go = (id: TabId) => {
    setTab(id);
    setMenuOpen(false);
    window.history.replaceState(null, "", id === "dashboard" ? "/" : `/?tab=${id}`);
  };

  const navList = (
    <nav className="flex flex-col gap-1" aria-label={t("التنقل الرئيسي")}>
      {NAV.map(({ id, label, icon: Icon, badgeKey }) => (
        <button
          key={id}
          onClick={() => go(id as TabId)}
          aria-current={tab === id ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-right min-h-[44px]",
            tab === id
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-foreground/75 hover:bg-sidebar-accent hover:text-accent-foreground"
          )}
        >
          <Icon className="size-4.5 shrink-0" aria-hidden="true" />
          <span className="flex-1 text-start">{t(label)}</span>
          {badgeKey && stats && stats[badgeKey] > 0 && (
            <Badge
              variant="outline"
              className={cn(
                "rounded-full px-1.5 min-w-6 justify-center text-[11px] font-bold",
                tab === id ? "border-primary-foreground/40 text-primary-foreground" : "border-destructive/30 bg-destructive/10 text-destructive"
              )}
            >
              {stats[badgeKey]}
            </Badge>
          )}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sound watcher: out-of-stock & new-request cues */}
      <SoundAlerts />

      {/* Header */}
      <header className="no-print sticky top-0 z-40 border-b bg-card/90 backdrop-blur supports-[backdrop-filter]:bg-card/75">
        <div className="flex h-14 items-center gap-1.5 sm:gap-2.5 px-3 sm:px-6">
          {/* Mobile menu */}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" suppressHydrationWarning aria-label={t("فتح القائمة")}>
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side={lang === "fr" ? "left" : "right"} aria-describedby={undefined} className="w-72 overflow-y-auto scroll-thin">
              <SheetTitle className="sr-only">{t("قائمة التنقل")}</SheetTitle>
              <div className="mb-4 flex items-center gap-2.5 pt-2">
                <img src="/icons/icon-192.png" alt={t("أيقونة StockPilot")} className="size-9 rounded-xl" />
                <div>
                  <div className="text-sm font-bold leading-tight">StockPilot</div>
                  <div className="text-[9px] font-bold tracking-widest text-green-700">GOUGLOU LAHCEN</div>
                  <div className="text-[11px] text-muted-foreground">{t("المركب التربوي الأمين — العيون")}</div>
                </div>
              </div>
              {navList}
            </SheetContent>
          </Sheet>

          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 min-w-0" onClick={(e) => { e.preventDefault(); go("dashboard"); }}>
            <img src="/icons/icon-192.png" alt={t("أيقونة StockPilot — GOUGLOU LAHCEN")} className="size-8 rounded-lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold leading-tight truncate">StockPilot</span>
                <Badge variant="outline" className="hidden md:inline-flex shrink-0 rounded-full border-green-600/40 px-2 py-0 text-[9px] font-bold tracking-wide text-green-700 bg-green-50">
                  GOUGLOU LAHCEN
                </Badge>
              </div>
              <div className="hidden sm:block text-[11px] text-muted-foreground leading-tight">{t("النظام الذكي لتدبير مخزون المركب التربوي الأمين")}</div>
            </div>
          </Link>

          <div className="flex-1" />

          {/* Notifications bell */}
          <NotificationsBell stats={stats} onGo={go} />

          {/* Refresh data + last-update timer */}
          <RefreshButton spinning={refreshing} onRefresh={doRefresh} />

          {/* Language toggle */}
          <LanguageToggle />

          {/* Dark / light toggle */}
          <ThemeToggle />

          {/* Install button */}
          {!standalone && !installed && (
            <Button
              size="sm"
              className="no-print gap-1.5"
              onClick={() => (canPrompt ? install() : go("install"))}
              aria-label={t("تثبيت التطبيق")}
            >
              <Smartphone className="size-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">{t("تثبيت التطبيق")}</span>
            </Button>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="no-print hidden lg:flex w-64 shrink-0 flex-col border-l bg-sidebar">
          <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto scroll-thin p-3">
            {navList}
            <div className="mt-6 rounded-lg bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
              <div className="font-bold text-foreground/80 mb-1">StockPilot v2.0</div>
              <div className="mb-1.5 inline-block rounded-full bg-green-600/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-green-700">GOUGLOU LAHCEN</div>
              {t("المركب التربوي الأمين — العيون")} 🇲🇦
              <br />
              {t("النسخة التعليمية 2026")}
            </div>
          </div>
        </aside>

        {/* Main — key={tick} remounts the active section on «Actualiser les données» */}
        <main key={tick} className="flex-1 min-w-0 p-4 sm:p-6">
          {tab === "dashboard" && <DashboardSection inIframe={inIframe} />}
          {tab === "alerts" && <DashboardSection alertsOnly inIframe={inIframe} />}
          {tab === "materials" && <MaterialsSection />}
          {tab === "orders" && <OrdersSection />}
          {tab === "movements" && <MovementsSection />}
          {tab === "suppliers" && <SuppliersSection />}
          {tab === "purchase-orders" && <PurchaseOrdersSection />}
          {tab === "budget" && <BudgetSection />}
          {tab === "reports" && <ReportsSection />}
          {tab === "audit" && <AuditSection />}
          {tab === "assistant" && <AssistantSection />}
          {tab === "users" && <UsersSection />}
          {tab === "install" && (
            <InstallGuide
              canPrompt={canPrompt}
              installed={installed}
              standalone={standalone}
              platform={platform}
              inIframe={inIframe}
              install={install}
              full
            />
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="no-print mt-auto border-t bg-card/60">
        <div className="px-4 sm:px-6 py-3 text-center text-xs text-muted-foreground pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {t("StockPilot v2.0 — النظام الذكي لتدبير مخزون المركب التربوي الأمين بالعيون © 2026")}
          <span className="mx-1.5 text-green-700/70">•</span>
          <span className="font-bold text-green-700">{t("إعداد: GOUGLOU LAHCEN")}</span>
        </div>
      </footer>
    </div>
  );
}

export default function AppShell() {
  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  );
}

// hydration-safety check
