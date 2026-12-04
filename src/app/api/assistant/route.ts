import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, startOfMonth } from "@/lib/api-helpers";

type Lang = "ar" | "fr";

function fmt(n: number, dec = 0) {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const message: string = (body?.message ?? "").toString().trim();
  const lang: Lang = body?.lang === "fr" ? "fr" : "ar";
  if (!message) return bad(lang === "fr" ? "Écrivez une question" : "اكتب سؤالاً");

  const q = message.toLowerCase();
  const now = new Date();
  const mStart = startOfMonth(now);

  const reply = await answer(q, message, mStart, lang);
  return ok({ reply });
}

async function answer(q: string, raw: string, mStart: Date, lang: Lang): Promise<string> {
  const materials = await db.material.findMany({ orderBy: { code: "asc" } });

  // Try to find a material mentioned by name
  const mentioned = materials.find((m) => {
    const words = m.name.replace(/[()]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !["لل", "من", "على", "مع"].includes(w));
    const norm = raw.replace(/\s+/g, " ");
    return words.some((w) => norm.includes(w)) || norm.includes(m.name);
  });

  const has = (...patterns: RegExp[]) => patterns.some((p) => p.test(q));
  const fr = lang === "fr";
  const money = fr ? "DH" : "درهم";
  const unitOf = (u: string) => u; // units stay as stored (data)

  // French question routing (in addition to Arabic patterns)
  const frShortage = fr && /(rupture|manque|pénurie|épuisé|épuisée|manquant|alerte|bas)/.test(q);
  const frStockOf = fr && /(combien|quantité|disponible|stock)/.test(q);
  const frBudget = fr && /(budget|consommation du budget|crédit)/.test(q);
  const frValue = fr && /(valeur|vaut|montant du stock)/.test(q);
  const frOrders = fr && /(demande|commande interne)/.test(q) && !/(bon de commande|achat)/.test(q);
  const frPurchases = fr && /(achat|bon de commande)/.test(q);
  const frSuppliers = fr && /(fournisseur)/.test(q);
  const frTop = fr && /(plus consomm|consommation|top)/.test(q);
  const frMovements = fr && /(mouvement|entrée|sortie)/.test(q);
  const frHello = fr && /(bonjour|salut|hello|salam)/.test(q);

  if (mentioned && (has(/(كم|متبقي|متوفر|مخزون|كمية|نواقص|ناقص)/) || frStockOf)) {
    const st = mentioned.quantity === 0
      ? (fr ? "⚠️ Épuisé du stock" : "⚠️ نافد من المخزون")
      : mentioned.quantity <= mentioned.minStock
        ? (fr ? "🟠 Sous le seuil minimal" : "🟠 تحت الحد الأدنى")
        : (fr ? "✅ Situation normale" : "✅ وضعية عادية");
    const head = fr
      ? `📦 **${mentioned.name}** (${mentioned.code})\n- Quantité disponible : **${fmt(mentioned.quantity)} ${unitOf(mentioned.unit)}**\n- Seuil minimal : ${fmt(mentioned.minStock)} ${unitOf(mentioned.unit)}\n- Prix unitaire : ${fmt(mentioned.unitPrice, 2)} ${money}\n- Emplacement : ${mentioned.location ?? "non défini"}\n- Statut : ${st}`
      : `📦 **${mentioned.name}** (${mentioned.code})\n- الكمية المتوفرة: **${fmt(mentioned.quantity)} ${unitOf(mentioned.unit)}**\n- الحد الأدنى: ${fmt(mentioned.minStock)} ${unitOf(mentioned.unit)}\n- الوحدة: ${unitOf(mentioned.unit)} | الثمن الوحدوي: ${fmt(mentioned.unitPrice, 2)} درهم\n- الموقع: ${mentioned.location ?? "غير محدد"}\n- الحالة: ${st}`;
    return head;
  }

  if (has(/(نواقص|ناقص|تنبيه|نافد|نفد|تحت الحد|منخفض)/) || frShortage) {
    const low = materials.filter((m) => m.quantity <= m.minStock).sort((a, b) => a.quantity - b.quantity);
    if (low.length === 0) return fr ? "Aucune rupture actuellement, le stock est en bonne posture ✅" : "لا توجد نواقص حالياً، المخزون في وضعية جيدة ✅";
    const lines = low.map((m) => `• ${m.name}: **${fmt(m.quantity)} ${unitOf(m.unit)}** (${fr ? "seuil" : "الحد الأدنى"} ${fmt(m.minStock)}) ${m.quantity === 0 ? (fr ? "🔴 épuisé" : "🔴 نافد") : (fr ? "🟠 bas" : "🟠 منخفض")}`);
    return fr
      ? `🚨 **Alertes de stock (${low.length} article(s)) :**\n${lines.join("\n")}\n\nIl est recommandé de lancer des bons de commande pour les ruptures urgentes.`
      : `🚨 **تنبيهات المخزون (${low.length} مادة):**\n${lines.join("\n")}\n\nيُنصح بإطلاق أوامر شراء للنواقص العاجلة.`;
  }

  if (has(/(ميزانية|اعتمادات|استهلاك مالي)/) || frBudget) {
    const lines = await db.budgetLine.findMany({ orderBy: { allocated: "desc" } });
    const allocated = lines.reduce((s, b) => s + b.allocated, 0);
    const consumed = lines.reduce((s, b) => s + b.consumed, 0);
    const pct = allocated > 0 ? (consumed / allocated) * 100 : 0;
    const det = lines.map((b) => `• ${b.department}: ${fmt(b.consumed)} / ${fmt(b.allocated)} ${money} (${fmt((b.allocated > 0 ? b.consumed / b.allocated : 0) * 100, 1)}%)`);
    return fr
      ? `💰 **Budget annuel ${new Date().getFullYear()} :**\n- Alloué : **${fmt(allocated, 2)} ${money}**\n- Consommé : **${fmt(consumed, 2)} ${money}**\n- Taux de consommation : **${fmt(pct, 1)}%**\n\nPar département :\n${det.join("\n")}`
      : `💰 **الميزانية السنوية ${new Date().getFullYear()}:**\n- المخصص: **${fmt(allocated, 2)} درهم**\n- المستهلك: **${fmt(consumed, 2)} درهم**\n- نسبة الاستهلاك: **${fmt(pct, 1)}%**\n\nحسب الأقسام:\n${det.join("\n")}`;
  }

  if (has(/(قيمة المخزون|قيمة المخزنة|كم يساوي|قيمة المواد)/) || frValue) {
    const value = materials.reduce((s, m) => s + m.quantity * m.unitPrice, 0);
    const units = materials.reduce((s, m) => s + m.quantity, 0);
    return fr
      ? `🏷️ Valeur actuelle du stock : **${fmt(value, 2)} ${money}**\nTotal des unités en stock : **${fmt(units)}** unités réparties sur **${materials.length}** article(s).`
      : `🏷️ قيمة المخزون الحالية: **${fmt(value, 2)} درهم**\nإجمالي الوحدات المخزنة: **${fmt(units)}** وحدة موزعة على **${materials.length}** مادة.`;
  }

  if (has(/(طلب|طلبات|ديماند)/) || frOrders) {
    const orders = await db.order.findMany({ include: { items: true }, orderBy: { date: "desc" }, take: 50 });
    const pending = orders.filter((o) => o.status === "PENDING");
    const lines = pending.slice(0, 5).map((o) => `• ${o.number} — ${o.department} (${o.items.length} ${fr ? "article(s)" : "مادة"}) ${o.priority === "URGENT" ? (fr ? "🔴 urgent" : "🔴 عاجل") : ""}`);
    return fr
      ? `📋 **Demandes :**\n- En attente : **${pending.length}**\n- Approuvées : **${orders.filter((o) => o.status === "APPROVED").length}**\n- Livrées : **${orders.filter((o) => o.status === "DELIVERED").length}**\n\nDernières demandes en attente :\n${lines.join("\n") || "aucune"}`
      : `📋 **الطلبات:**\n- المعلقة: **${pending.length}**\n- الموافق عليها: **${orders.filter((o) => o.status === "APPROVED").length}**\n- المسلَّمة: **${orders.filter((o) => o.status === "DELIVERED").length}**\n\nأحدث الطلبات المعلقة:\n${lines.join("\n") || "لا يوجد"}`;
  }

  if (has(/(شراء|مشتريات|أوامر الشراء)/) || frPurchases) {
    const pos = await db.purchaseOrder.findMany({ include: { supplier: true }, orderBy: { orderDate: "desc" } });
    const month = pos.filter((p) => p.status !== "CANCELLED" && p.orderDate >= mStart);
    const total = month.reduce((s, p) => s + p.total, 0);
    const lines = month.slice(0, 5).map((p) => `• ${p.number} — ${p.supplier.name}: ${fmt(p.total, 2)} ${money} (${p.status === "RECEIVED" ? (fr ? "reçu" : "مُستلَم") : p.status === "SENT" ? (fr ? "envoyé" : "مُرسَل") : p.status})`);
    const monthName = mStart.toLocaleDateString(fr ? "fr-FR" : "ar-MA", { month: "long" });
    return fr
      ? `🛒 **Achats de ${monthName} :**\n- Total : **${fmt(total, 2)} ${money}** sur ${month.length} bon(s) de commande\n\n${lines.join("\n")}`
      : `🛒 **مشتريات ${monthName}:**\n- المجموع: **${fmt(total, 2)} درهم** من ${month.length} أمر شراء\n\n${lines.join("\n")}`;
  }

  if (has(/(مورد|موردين|الموردون)/) || frSuppliers) {
    const sups = await db.supplier.findMany({ include: { _count: { select: { materials: true } } } });
    const lines = sups.map((s) => `• ${s.name} — ${s.city ?? "—"} (${s._count.materials} ${fr ? "article(s)" : "مادة"})`);
    return fr
      ? `🤝 **Fournisseurs (${sups.length}) :**\n${lines.join("\n")}`
      : `🤝 **الموردون (${sups.length}):**\n${lines.join("\n")}`;
  }

  if (has(/(استهلاك|أكثر|الأكثر)/) || frTop) {
    const mvs = await db.movement.findMany({ where: { type: "OUT", date: { gte: mStart } }, include: { material: true } });
    const map = new Map<string, { name: string; qty: number; value: number; unit: string }>();
    for (const mv of mvs) {
      const c = map.get(mv.materialId) ?? { name: mv.material.name, qty: 0, value: 0, unit: mv.material.unit };
      c.qty += mv.quantity; c.value += mv.quantity * mv.material.unitPrice;
      map.set(mv.materialId, c);
    }
    const top = [...map.values()].sort((a, b) => b.value - a.value).slice(0, 5);
    if (top.length === 0) return fr ? "Aucune sortie enregistrée ce mois-ci." : "لا توجد حركات صرف مسجلة هذا الشهر بعد.";
    const lines = top.map((ti, i) => `${i + 1}. ${ti.name}: ${fmt(ti.qty)} ${unitOf(ti.unit)} ${fr ? "d'une valeur de" : "بقيمة"} ${fmt(ti.value, 2)} ${money}`);
    return fr
      ? `📊 **Les plus consommés ce mois :**\n${lines.join("\n")}`
      : `📊 **الأكثر استهلاكاً هذا الشهر:**\n${lines.join("\n")}`;
  }

  if (has(/(حركة|حركات|دخول|خروج|صرف)/) || frMovements) {
    const mvs = await db.movement.findMany({ include: { material: true }, orderBy: { date: "desc" }, take: 6 });
    const lines = mvs.map((mv) => `${mv.type === "IN" ? (fr ? "🟢 entrée" : "🟢 دخول") : (fr ? "🔴 sortie" : "🔴 إخراج")} — ${mv.material.name}: ${fmt(mv.quantity)} ${unitOf(mv.material.unit)} (${mv.date.toLocaleDateString(fr ? "fr-FR" : "ar-MA")})`);
    return fr
      ? `🔄 **Derniers mouvements de stock :**\n${lines.join("\n")}`
      : `🔄 **أحدث حركات المخزون:**\n${lines.join("\n")}`;
  }

  if (has(/(مرحبا|السلام|سلام|أهلا|صباح|مساء)/) || frHello) {
    return fr
      ? "Bienvenue 👋 Je suis l'Assistant intelligent de gestion des stocks du Complexe Éducatif Al Amine. Demandez-moi par exemple :\n- Combien de papier A4 disponible ?\n- Quelles sont les ruptures ?\n- Quel est le taux de consommation du budget ?\n- Quelle est la valeur du stock ?\n- Quels sont les achats de ce mois ?"
      : "مرحباً بك 👋 أنا المساعد الذكي لتدبير مخزون المركب التربوي الأمين. اسألني مثلاً:\n- كم متوفر من ورق A4؟\n- ما هي النواقص؟\n- كم نسبة استهلاك الميزانية؟\n- ما هي قيمة المخزون؟\n- ما هي مشتريات هذا الشهر؟";
  }

  if (mentioned) {
    const st = mentioned.quantity === 0 ? (fr ? "⚠️ épuisé" : "⚠️ نافد") : mentioned.quantity <= mentioned.minStock ? (fr ? "🟠 sous le seuil" : "🟠 تحت الحد الأدنى") : (fr ? "✅ normal" : "✅ عادي");
    return fr
      ? `📦 **${mentioned.name}**: ${fmt(mentioned.quantity)} ${unitOf(mentioned.unit)} disponible(s) — ${st}. (Seuil minimal : ${fmt(mentioned.minStock)})`
      : `📦 **${mentioned.name}**: ${fmt(mentioned.quantity)} ${unitOf(mentioned.unit)} متوفرة — ${st}. (الحد الأدنى: ${fmt(mentioned.minStock)})`;
  }

  return fr
    ? "Je n'ai pas bien compris la question 🤔 Essayez l'une de celles-ci :\n- Combien de [nom de l'article] disponible ?\n- Quelles sont les ruptures ?\n- Quelle est la valeur du stock ?\n- Quel est le taux de consommation du budget ?\n- Quels sont les achats de ce mois ?\n- Qui sont les fournisseurs ?"
    : "لم أفهم السؤال تماماً 🤔 جرّب واحد من هذه الأسئلة:\n- كم متوفر من [اسم المادة]؟\n- ما هي النواقص؟\n- ما هي قيمة المخزون؟\n- كم نسبة استهلاك الميزانية؟\n- ما هي مشتريات هذا الشهر؟\n- من هم الموردون؟";
}
