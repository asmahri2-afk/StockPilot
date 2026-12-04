"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Lang = "ar" | "fr";

/* ────────────────────────────────────────────────────────────────
   French dictionary — keys are the original Arabic UI strings.
   When lang = "ar" the key itself is displayed (byte-identical UI);
   when lang = "fr" the mapped value is displayed. {0},{1}… are
   interpolation placeholders.
   ──────────────────────────────────────────────────────────────── */
const FR: Record<string, string> = {
  // Brand / shell
  "النظام الذكي لتدبير مخزون مجمع مدارس الأماني": "Gestion intelligente des stocks du Complexe Éducatif Al Amine",
  "النظام الذكي لتدبير مخزون المركب التربوي الأمين": "Gestion intelligente des stocks du Complexe Éducatif Al Amine",
  "المركب التربوي الأمين — العيون": "Complexe Éducatif Al Amine — Laâyoune",
  "مجمع مدارس الأماني — العيون": "Complexe Éducatif Al Amine — Laâyoune",
  "النسخة التعليمية 2026": "Édition scolaire 2026",
  "تثبيت التطبيق": "Installer l'application",
  "تحديث البيانات": "Actualiser les données",
  // Header: notifications bell, refresh timer, dark/light toggle
  "التنبيهات": "Notifications",
  "لا توجد تنبيهات": "Aucune notification",
  "كل شيء على ما يرام ✅": "Tout est en ordre ✅",
  "عرض الكل": "Voir tout",
  "{0} نواقص مخزون": "{0} rupture(s) de stock",
  "الوضع الليلي": "Mode sombre",
  "الوضع النهاري": "Mode clair",
  "الآن": "À l'instant",
  "منذ {0} ث": "il y a {0} s",
  "منذ {0} د": "il y a {0} min",
  "منذ {0} س": "il y a {0} h",
  "تم تحديث البيانات ✅": "Données actualisées ✅",
  // Sound alerts (out-of-stock & new request cues)
  "التنبيه الصوتي": "Alerte sonore",
  "نفق مادة من المخزون ⚠️": "Rupture de stock d'un article ⚠️",
  "طلب مادة جديد 📋": "Nouvelle demande d'article 📋",
  "{0} طلب جديد بانتظار الموافقة": "{0} nouvelle(s) demande(s) en attente",
  "فتح القائمة": "Ouvrir le menu",
  "التنقل الرئيسي": "Navigation principale",
  "قائمة التنقل": "Menu de navigation",
  "StockPilot v2.0 — النظام الذكي لتدبير مخزون المركب التربوي الأمين بالعيون © 2026": "StockPilot v2.0 — Gestion intelligente des stocks du Complexe Éducatif Al Amine — Laâyoune © 2026",

  // Nav
  "لوحة القيادة": "Tableau de bord",
  "تنبيهات النواقص": "Alertes de stock",
  "المواد": "Articles",
  "الطلبات": "Demandes",
  "حركة المخزون": "Mouvements de stock",
  "الموردون": "Fournisseurs",
  "أوامر الشراء": "Bons de commande",
  "الميزانية": "Budget",
  "التقارير": "Rapports",
  "سجل التدقيق": "Journal d'audit",
  "المساعد الذكي": "Assistant intelligent",
  "المستخدمون": "Utilisateurs",

  // Common
  "إلغاء": "Annuler",
  "حفظ": "Enregistrer",
  "جارٍ الحفظ…": "Enregistrement…",
  "جارٍ التحميل…": "Chargement…",
  "جارٍ التسجيل…": "Enregistrement…",
  "الرقم": "N°",
  "إعادة المحاولة": "Réessayer",
  "خطأ": "Erreur",
  "تنبيه": "Attention",
  "تصدير CSV": "Exporter CSV",
  "طباعة / PDF": "Imprimer / PDF",
  "طباعة / حفظ PDF": "Imprimer / Enregistrer en PDF",
  "إجراءات": "Actions",
  "التاريخ": "Date",
  "الحالة": "Statut",
  "القسم": "Département",
  "الكمية": "Quantité",
  "الكمية *": "Quantité *",
  "المادة": "Article",
  "المادة *": "Article *",
  "النوع": "Type",
  "السبب": "Motif",
  "المستخدم": "Utilisateur",
  "المورد": "Fournisseur",
  "المورد *": "Fournisseur *",
  "المجموع": "Total",
  "ملاحظات": "Remarques",
  "الكل": "Tous",
  "دخول": "Entrée",
  "إخراج": "Sortie",
  "نافد": "Épuisé",
  "منخفض": "Bas",
  "متوفرة": "Disponible",
  "منخفضة": "Bas",
  "نافدة": "Épuisé",
  "عاجل": "Urgent",
  "عادية": "Normale",
  "عاجل 🔴": "Urgent 🔴",
  "الاسم": "Nom",
  "الهاتف": "Téléphone",
  "المدينة": "Ville",

  // Dashboard
  "مجمع مدارس الأماني — العيون · {0}": "Complexe Éducatif Al Amine — Laâyoune · {0}",
  "المركب التربوي الأمين — العيون · {0}": "Complexe Éducatif Al Amine — Laâyoune · {0}",
  "تصدير المواد CSV": "Exporter les articles (CSV)",
  "كيف أثبّت التطبيق؟": "Comment installer l'application ?",
  "المواد المسجلة": "Articles enregistrés",
  "{0} مورد": "{0} fournisseurs",
  "الوحدات المخزنة": "Unités en stock",
  "وحدة إجمالاً": "unités au total",
  "قيمة المخزون": "Valeur du stock",
  "بالثمن الوحدوي": "au prix unitaire",
  "مشتريات الشهر": "Achats du mois",
  "{0}٪ مقارنة بالشهر الماضي": "{0} % par rapport au mois dernier",
  "استهلاك الميزانية": "Consommation du budget",
  "{0} من {1}": "{0} sur {1}",
  "طلبات معلقة": "Demandes en attente",
  "{0} أمر شراء مرسل": "{0} bon(s) de commande envoyé(s)",
  "نواقص المخزون": "Ruptures de stock",
  "{0} نافد تماماً": "{0} totalement épuisé(s)",
  "مورد نشط": "fournisseur actif",
  "{0} مورد نشط": "{0} fournisseurs actifs",
  "قيمة المخزون حسب الفئة": "Valeur du stock par catégorie",
  "الميزانية حسب القسم": "Budget par département",
  "الإجمالي: {0} مستهلكة من {1} ({2})": "Total : {0} consommés sur {1} ({2})",
  "تنبيهات المخزون": "Alertes de stock",
  "لا توجد نواقص — المخزون في وضعية جيدة ✅": "Aucune pénurie — le stock est en bonne posture ✅",
  "{0} · الحد الأدنى {1} {2}": "{0} · seuil minimal {1} {2}",
  "الحد الأدنى {0} {1}": "seuil minimal {0} {1}",
  "منخفض: {0} {1}": "Bas : {0} {1}",
  "الأكثر استهلاكاً هذا الشهر": "Les plus consommés ce mois",
  "لا توجد حركات صرف هذا الشهر بعد.": "Aucune sortie enregistrée ce mois-ci.",
  "أحدث حركات المخزون": "Derniers mouvements de stock",
  "أحدث الطلبات": "Dernières demandes",
  "الرمز": "Code",
  "القيمة": "Valeur",
  "{0} درهم": "{0} DH",

  // Materials
  "إدارة المواد": "Gestion des articles",
  "{0} مادة · {1} وحدة · قيمة {2}": "{0} article(s) · {1} unité(s) · valeur {2}",
  "مادة جديدة": "Nouvel article",
  "ابحث بالاسم أو الرمز أو الموقع…": "Rechercher par nom, code ou emplacement…",
  "الفئة": "Catégorie",
  "كل الفئات": "Toutes les catégories",
  "كل الحالات": "Tous les statuts",
  "لا توجد نتائج مطابقة": "Aucun résultat correspondant",
  "الحد الأدنى": "Seuil min.",
  "الثمن": "Prix",
  "تعديل: {0}": "Modifier : {0}",
  "تعديل {0}": "Modifier {0}",
  "حذف {0}": "Supprimer {0}",
  "اسم المادة *": "Nom de l'article *",
  "مثال: ورق طباعة A4": "Ex. : Papier A4",
  "الوحدة": "Unité",
  "الثمن الوحدوي (درهم)": "Prix unitaire (DH)",
  "الموقع بالمخزن": "Emplacement au magasin",
  "مثال: A1": "Ex. : A1",
  "اختر المورد": "Choisir un fournisseur",
  "بحث عن مورد بالاسم…": "Rechercher un fournisseur par nom…",
  "بحث عن مورد": "Rechercher un fournisseur",
  "تم تعبئة المورد تلقائياً من المادة المختارة": "Fournisseur renseigné automatiquement depuis l'article choisi",
  "الموردون مصفّون حسب الفئة: {0}": "Fournisseurs filtrés selon la catégorie : {0}",
  "لا يوجد مورد مرتبط بهذه الفئة — تُعرض كل الموردين": "Aucun fournisseur lié à cette catégorie — tous les fournisseurs sont affichés",
  "بدون مورد": "Sans fournisseur",
  "حذف المادة؟": "Supprimer l'article ?",
  "سيتم حذف «{0}» نهائياً. لا يمكن الحذف إذا كانت مرتبطة بحركات أو طلبات.": "« {0} » sera définitivement supprimé. La suppression est impossible s'il est lié à des mouvements ou des demandes.",
  "تأكيد الحذف": "Confirmer la suppression",
  "تم التعديل ✅": "Modifié ✅",
  "تحديث بيانات: {0}": "Mise à jour : {0}",
  "تمت الإضافة ✅": "Ajouté ✅",
  "إضافة المادة: {0}": "Article ajouté : {0}",
  "تم الحذف 🗑️": "Supprimé 🗑️",
  "تعذّر الحذف": "Échec de la suppression",
  "اسم المادة مطلوب": "Le nom de l'article est requis",
  "صورة المنتوج": "Photo de l'article",
  "تغيير الصورة": "Changer la photo",
  "إضافة صورة": "Ajouter une photo",
  "إزالة الصورة": "Supprimer la photo",
  "تُضغط الصورة تلقائياً (256px) — jpg، png، webp": "L'image est compressée automatiquement (256 px) — jpg, png, webp",
  "اختر ملف صورة صالحاً": "Choisissez un fichier image valide",
  "تعذّر قراءة الصورة": "Impossible de lire l'image",

  // Orders
  "الطلبات الداخلية": "Demandes internes",
  "طلبات التجهيز من الأقسام — الموافقة، الرفض، والتسليم مع خصم المخزون تلقائياً.": "Demandes de fourniture des départements — approbation, refus et livraison avec déstockage automatique.",
  "طلب جديد": "Nouvelle demande",
  "معلقة": "En attente",
  "موافق عليها": "Approuvées",
  "مسلَّمة": "Livrées",
  "مرفوضة": "Refusées",
  "لا توجد طلبات في هذه الحالة": "Aucune demande dans ce statut",
  "موافقة": "Approuver",
  "رفض": "Refuser",
  "حذف الطلب {0}": "Supprimer la demande {0}",
  "تسليم وخصم المخزون": "Livrer et déstocker",
  "{0}: متوفر {1} {2}": "{0} : dispo {1} {2}",
  "متوفر {0} {1}": "dispo {0} {1}",
  "⚠️ المتوفر {0}": "⚠️ Disponible : {0}",
  "طلب تجهيز جديد": "Nouvelle demande de fourniture",
  "القسم *": "Département *",
  "مقدم الطلب *": "Demandeur *",
  "الاسم الكامل": "Nom complet",
  "الأولوية": "Priorité",
  "المواد المطلوبة": "Articles demandés",
  "اختر المادة": "Choisir un article",
  "اختيار الفئة": "Choisir une catégorie",
  "بحث عن مادة بالاسم أو الرمز…": "Rechercher un article par nom ou code…",
  "بحث عن مادة": "Rechercher un article",
  "مسح البحث": "Effacer la recherche",
  "لا نتائج مطابقة": "Aucun résultat",
  "{0} — متوفر {1} {2}": "{0} — dispo {1} {2}",
  "إزالة السطر": "Supprimer la ligne",
  "إضافة مادة": "Ajouter un article",
  "سبب الطلب أو تفاصيل إضافية…": "Motif de la demande ou détails supplémentaires…",
  "إرسال الطلب": "Envoyer la demande",
  "اسم مقدم الطلب مطلوب": "Le nom du demandeur est requis",
  "أضف مادة واحدة على الأقل مع كمية صحيحة": "Ajoutez au moins un article avec une quantité valide",
  "تم إنشاء الطلب ✅": "Demande créée ✅",
  "الطلب الآن في انتظار الموافقة": "La demande est en attente d'approbation",
  "تمت الموافقة ✅": "Approuvée ✅",
  "تم رفض الطلب": "Demande refusée",
  "تم التسليم وخصم المخزون 📦": "Livrée et déstockée 📦",
  "تم التحديث": "Mis à jour",
  "الطلب {0}": "Demande {0}",
  "تم تسليم المنتوج ✅": "Article livré ✅",
  "اكتمل تسليم الطلب {0} 🎉": "Livraison de la demande {0} terminée 🎉",
  "{0}: {1} — تم تسليم {2} من {3}": "{0} : {1} — {2} sur {3} livrés",
  "تم تسليم {0} من {1}": "{0} sur {1} livrés",
  "تسليم هذه المادة وخصمها من المخزون": "Livrer cet article et le déstocker",
  "تسليم": "Livrer",
  "تم التسليم": "Livré",
  "تسليم المواد المتبقية": "Livrer les articles restants",
  "تسليم كل المواد المتبقية في الطلب دفعة واحدة": "Livrer tous les articles restants de la demande en une fois",
  "عداد التسليم لكل سلك": "Compteur de livraison par cycle",
  "المدة من إنشاء الطلب حتى تسليمه — عداد حي للطلبات قيد المعالجة.": "Délai entre la création de la demande et sa livraison — compteur en direct pour les demandes en cours.",
  "متوسط التسليم": "Délai moyen",
  "{0} مسلَّمة": "{0} livrée(s)",
  "{0} قيد المعالجة": "{0} en cours",
  "قيد المعالجة منذ": "En cours depuis",
  "تم التسليم خلال": "Livrée en",
  "كل الأسلاك": "Tous les cycles",
  "سُلِّم بتاريخ {0}": "Livrée le {0}",

  // Movements
  "إدخال وإخراج البضائع — يُحدَّث المخزون وينشأ سجل التدقيق تلقائياً.": "Entrées et sorties de marchandises — le stock et le journal d'audit sont mis à jour automatiquement.",
  "حركة جديدة": "Nouveau mouvement",
  "لا توجد حركات مسجلة": "Aucun mouvement enregistré",
  "تسجيل حركة مخزون": "Enregistrer un mouvement",
  "نوع الحركة": "Type de mouvement",
  "🟢 دخول (توريد / إرجاع)": "🟢 Entrée (approvisionnement / retour)",
  "🔴 إخراج (صرف)": "🔴 Sortie (consommation)",
  "القسم (اختياري)": "Département (optionnel)",
  "بدون قسم": "Sans département",
  "السبب / المرجع": "Motif / référence",
  "مثال: صرف على قسم الابتدائي": "Ex. : Sortie pour le primaire",
  "تسجيل الحركة": "Enregistrer",
  "أدخل كمية صحيحة": "Saisissez une quantité valide",
  "تم إدخال البضاعة 🟢": "Marchandise entrée 🟢",
  "تم إخراج البضاعة 🔴": "Marchandise sortie 🔴",
  "وسيُحدَّث المخزون فوراً": "Le stock est mis à jour immédiatement",
  "تغيير كمية {0}": "Modifier la quantité de {0}",
  "تغيير كمية: {0}": "Modifier la quantité : {0}",
  "المخزون الحالي: {0} {1}": "Stock actuel : {0} {1}",
  "بعد الحركة: {0} {1}": "Après l'opération : {0} {1}",
  "المخزون غير كافٍ": "Stock insuffisant",

  // Suppliers
  "{0} مورد مسجل": "{0} fournisseur(s) enregistré(s)",
  "مورد جديد": "Nouveau fournisseur",
  "لا يوجد موردون بعد": "Aucun fournisseur pour le moment",
  "{0} مادة · {1} أمر شراء": "{0} article(s) · {1} bon(s) de commande",
  "اسم المورد *": "Nom du fournisseur *",
  "الشخص المسؤول": "Personne de contact",
  "البريد الإلكتروني": "E-mail",
  "حذف المورد؟": "Supprimer le fournisseur ?",
  "سيتم حذف «{0}». لا يمكن الحذف إذا كان مرتبطاً بمواد أو أوامر شراء.": "« {0} » sera supprimé. Suppression impossible s'il est lié à des articles ou des bons de commande.",
  "اسم المورد مطلوب": "Le nom du fournisseur est requis",

  // Purchase orders
  "توجيه الطلبات للموردين — عند الاستلام تُضاف الكميات للمخزون تلقائياً.": "Commandes vers les fournisseurs — à la réception, les quantités sont ajoutées au stock automatiquement.",
  "أمر شراء جديد": "Nouveau bon de commande",
  // فاتورة أمر الشراء — إرفاق/تحميل/تحيين
  "الفاتورة": "Facture",
  "فاتورة أمر الشراء {0}": "Facture du bon de commande {0}",
  "إرفاق": "Joindre",
  "إرفاق فاتورة": "Joindre une facture",
  "تحميل الفاتورة": "Télécharger la facture",
  "تحيين الفاتورة": "Mettre à jour la facture",
  "حذف الفاتورة": "Supprimer la facture",
  "لا توجد فاتورة مرفقة بهذا الأمر": "Aucune facture jointe à ce bon de commande",
  "فاتورة الشراء (اختياري)": "Facture d'achat (optionnel)",
  "أرفق الفاتورة أثناء الشراء — PDF أو صورة": "Joindre la facture lors de l'achat — PDF ou image",
  "تم إرفاق الفاتورة ✅": "Facture jointe ✅",
  "تم تحيين الفاتورة ✅": "Facture mise à jour ✅",
  "تم حذف الفاتورة 🗑️": "Facture supprimée 🗑️",
  "الفاتورة مرفقة ✓": "Facture jointe ✓",
  "فشل إرفاق الفاتورة": "Échec de la jointure de la facture",
  "تم إنشاء أمر الشراء لكن فشل إرفاق الفاتورة": "Bon créé mais échec de la jointure de la facture",
  "الملفات المسموحة: PDF أو صورة — الحد 8 ميغابايت": "Formats acceptés : PDF ou image — limite 8 Mo",
  "الملف كبير جداً (الحد 8 ميغابايت)": "Fichier trop volumineux (limite 8 Mo)",
  "نوع الملف غير مدعوم": "Type de fichier non pris en charge",
  "ملف الفاتورة": "Fichier de la facture",
  "الحجم": "Taille",
  "تاريخ الإرفاق": "Date de jointure",
  "ملف PDF": "Fichier PDF",
  "مُرسَلة": "Envoyés",
  "مُستلَمة": "Reçus",
  "مسودات": "Brouillons",
  "ملغاة": "Annulés",
  "لا توجد أوامر شراء في هذه الحالة": "Aucun bon de commande dans ce statut",
  "التسليم المتوقع": "Livraison prévue",
  "استلام": "Réceptionner",
  "إرسال": "Envoyer",
  "تاريخ التسليم المتوقع": "Date de livraison prévue",
  "إضافة سطر": "Ajouter une ligne",
  "المجموع: {0}": "Total : {0}",
  "الحالة عند الإنشاء": "Statut à la création",
  "إرسال مباشرة للمورد": "Envoyer directement au fournisseur",
  "حفظ كمسودة": "Enregistrer comme brouillon",
  "اختياري": "facultatif",
  "حفظ أمر الشراء": "Enregistrer le bon",
  "أضف مادة واحدة على الأقل": "Ajoutez au moins un article",
  "تم إنشاء أمر الشراء ✅": "Bon de commande créé ✅",
  "تم الاستلام — أُضيفت الكميات للمخزون 🟢": "Réceptionné — quantités ajoutées au stock 🟢",
  "أمر الشراء {0}": "Bon de commande {0}",

  // Budget
  "تتبع الاعتمادات المخصصة واستهلاكها حسب الأقسام.": "Suivi des crédits alloués et de leur consommation par département.",
  "إجمالي المخصص": "Total alloué",
  "إجمالي المستهلك": "Total consommé",
  "نسبة الاستهلاك": "Taux de consommation",
  "المستهلك: {0}": "Consommé : {0}",
  "من {0}": "sur {0}",
  "المتبقي: {0}": "Restant : {0}",
  "تعديل ميزانية: {0}": "Modifier le budget : {0}",
  "تعديل ميزانية {0}": "Modifier le budget {0}",
  "المخصص السنوي (درهم)": "Crédit annuel (DH)",
  "المستهلك (درهم)": "Consommé (DH)",
  "أدخل قيماً رقمية موجبة": "Saisissez des valeurs numériques positives",
  "تم تحديث الميزانية ✅": "Budget mis à jour ✅",

  // Reports
  "تقرير الحصيلة الشهرية للمخزون والاستهلاك — قابل للطباعة والتصدير.": "Bilan mensuel du stock et de la consommation — imprimable et exportable.",
  "المواد والمخزون": "Articles et stock",
  "حركات المخزون": "Mouvements de stock",
  "تقرير تدبير المخزون — {0}": "Rapport de gestion du stock — {0}",
  "عدد المواد": "Nombre d'articles",
  "الوحدات": "Unités",
  "الحصة": "Part",
  "أكثر 10 مواد استهلاكاً هذا الشهر (بالقيمة)": "Top 10 des articles les plus consommés ce mois (en valeur)",
  "لا توجد بيانات استهلاك هذا الشهر": "Aucune donnée de consommation ce mois-ci",
  "قيمة الاستهلاك": "Valeur consommée",
  "خلاصة": "Synthèse",
  "• مشتريات الشهر الحالي: ": "• Achats du mois en cours : ",
  "٪ مقارنة بالشهر الماضي: {0}": " % par rapport au mois dernier : {0}",
  "• المواد تحت الحد الأدنى: ": "• Articles sous le seuil minimal : ",
  " مادة تستوجب إعادة التموين.": " article(s) à réapprovisionner.",
  "• الميزانية: مستهلك ": "• Budget : ",
  " من أصل ": " consommés sur ",
  "تقرير آلي من StockPilot v2.0 — {0}": "Rapport automatique StockPilot v2.0 — {0}",
  "سري — للاستعمال الإداري": "Confidentiel — usage administratif",

  // Audit
  "كل الإجراءات تُسجَّل تلقائياً: من فعل ماذا ومتى.": "Toutes les actions sont journalisées automatiquement : qui a fait quoi et quand.",
  "تفريغ السجل": "Vider le journal",
  "تفريغ سجل التدقيق؟": "Vider le journal d'audit ?",
  "سيتم حذف جميع السجلات نهائياً. هذا الإجراء لا يمكن التراجع عنه.": "Tous les journaux seront définitivement supprimés. Cette action est irréversible.",
  "تأكيد التفريغ": "Confirmer la suppression",
  "التاريخ والوقت": "Date et heure",
  "الإجراء": "Action",
  "الكيان": "Entité",
  "التفاصيل": "Détails",
  "السجل فارغ": "Journal vide",
  "تم تفريغ السجل 🗑️": "Journal vidé 🗑️",

  // Assistant
  "يجيب فوراً من قاعدة بيانات المخزون الحقيقية": "Il répond instantanément à partir de la base de données réelle du stock",
  "سؤالك للمساعد": "Votre question à l'assistant",
  "اكتب سؤالك هنا… مثال: كم متوفر من الجافيل؟": "Écrivez votre question ici… ex. : Combien reste-t-il de stylos ?",
  "عذراً، حدث خطأ في المعالجة. حاول مجدداً.": "Désolé, une erreur est survenue. Veuillez réessayer.",

  // Users
  "المستخدمون والصلاحيات": "Utilisateurs et rôles",
  "إدارة حسابات العاملين وأدوارهم في النظام.": "Gestion des comptes du personnel et de leurs rôles dans le système.",
  "مستخدم جديد": "Nouvel utilisateur",
  "الدور": "Rôle",
  "تاريخ الإضافة": "Date d'ajout",
  "نشط": "Actif",
  "الاسم الكامل *": "Nom complet *",
  "حساب نشط": "Compte actif",
  "حذف المستخدم؟": "Supprimer l'utilisateur ?",
  "سيتم حذف حساب «{0}» نهائياً.": "Le compte « {0} » sera définitivement supprimé.",
  "الاسم مطلوب": "Le nom est requis",
  "تمت إضافة المستخدم ✅": "Utilisateur ajouté ✅",
  "تفعيل {0}": "Activer {0}",

  // Install guide
  "تثبيت تطبيق StockPilot": "Installer l'application StockPilot",
  "يعمل كتطبيق مستقل على الهاتف والحاسوب — دون متجر التطبيقات.": "Fonctionne comme une application autonome sur mobile et ordinateur — sans store.",
  "التطبيق مثبَّت بالفعل على هذا الجهاز ✅ — يمكنك استعماله من الشاشة الرئيسية كسائر التطبيقات.": "L'application est déjà installée sur cet appareil ✅ — utilisez-la depuis votre écran d'accueil comme les autres applications.",
  "تم قبول التثبيت! أكمل التثبيت من نافذة النظام إن ظهرت، ثم ابحث عن أيقونة StockPilot في شاشتك الرئيسية.": "Installation acceptée ! Complétez-la dans la fenêtre système si elle apparaît, puis cherchez l'icône StockPilot sur votre écran d'accueil.",
  "أُلغيت نافذة التثبيت. يمكنك المحاولة مجدداً في أي وقت من هذا الزر أو من قائمة المتصفح.": "La fenêtre d'installation a été annulée. Vous pouvez réessayer à tout moment via ce bouton ou le menu du navigateur.",
  "تثبيت StockPilot على هذا الجهاز": "Installer StockPilot sur cet appareil",
  "أيقونة StockPilot": "Icône StockPilot",
  "هواتف Android": "Téléphones Android",
  "افتح الرابط في كروم": "Ouvrez le lien dans Chrome",
  "تظهر أيقونة": "L'icône",
  "أو زر «تثبيت التطبيق» أعلى الصفحة.": "ou le bouton « Installer l'application » en haut de la page.",
  "أيقونة": "L'icône",
  "أسفل الشاشة (أو أعلاها على iPad).": "en bas de l'écran (ou en haut sur iPad).",
  "مرّر للأسفل واختر": "Faites défiler et choisissez",
  "«إضافة إلى الشاشة الرئيسية» ثم «إضافة».": "« Ajouter à l'écran d'accueil » puis « Ajouter ».",
  "يظهر أيقونة تثبيت": "Une icône d'installation",
  "داخل شريط العنوان على اليمين.": "apparaît dans la barre d'adresse, à droite.",
  "تظهر أيقونة {0} أو زر «تثبيت التطبيق» أعلى الصفحة.": "L'icône {0} ou le bouton « Installer l'application » apparaît en haut de la page.",
  "اضغط «تثبيت»": "Appuyez sur « Installer »",
  "إما من الزر الأخضر أعلى الصفحة، أو من قائمة ⋮ ثم «تثبيت التطبيق / إضافة إلى الشاشة الرئيسية».": "Soit via le bouton vert en haut de page, soit via le menu ⋮ puis « Installer l'application / Ajouter à l'écran d'accueil ».",
  "تظهر الأيقونة": "L'icône apparaît",
  "تظهر أيقونة StockPilot الخضراء في الشاشة الرئيسية مثل باقي التطبيقات، وتفتح بنافذة مستقلة ودون شريط المتصفح.": "L'icône verte de StockPilot apparaît sur l'écran d'accueil comme les autres applications, et s'ouvre dans sa propre fenêtre sans barre de navigateur.",
  "افتح الرابط في Safari": "Ouvrez le lien dans Safari",
  "مهم: يجب استعمال متصفح Safari لهذه الخطوة.": "Important : Safari est obligatoire pour cette étape.",
  "اضغط زر المشاركة": "Appuyez sur le bouton Partager",
  "الحاسوب (Windows / Mac / Linux)": "Ordinateur (Windows / Mac / Linux)",
  "افتح الرابط في كروم أو إيدج": "Ouvrez le lien dans Chrome ou Edge",
  "يظهر أيقونة تثبيت {0} داخل شريط العنوان على اليمين.": "Une icône d'installation {0} apparaît dans la barre d'adresse, à droite.",
  "اضغط أيقونة التثبيت": "Cliquez sur l'icône d'installation",
  "ثم أكّد بـ«تثبيت» — أو من قائمة المتصفح ⋮ ثم «تثبيت StockPilot».": "Puis confirmez avec « Installer » — ou via le menu ⋮ puis « Installer StockPilot ».",
  "تطبيق مستقل": "Application autonome",
  "يظهر StockPilot في قائمة ابدأ / Launchpad ويفتح بنافذته الخاصة مع أيقونته في شريط المهام.": "StockPilot apparaît dans le menu Démarrer / Launchpad et s'ouvre dans sa propre fenêtre avec son icône dans la barre des tâches.",
  "ماذا يعني تثبيت التطبيق؟": "Que signifie installer l'application ?",
  "وصول فوري بأيقونة واحدة من الشاشة الرئيسية أو سطح المكتب — دون كتابة الرابط كل مرة.": "Accès immédiat en une icône depuis l'écran d'accueil ou le bureau — sans retaper l'URL.",
  "نافذة مستقلة دون شريط عنوان، بواجهة مكيفة مع شاشة الهاتف.": "Fenêtre indépendante sans barre d'adresse, avec une interface adaptée aux mobiles.",
  "العمل دون اتصال (وضع محدود): تُعرض آخر الصفحات المخزنة عند انقطاع الشبكة.": "Fonctionne hors ligne (mode limité) : les dernières pages mises en cache s'affichent en cas de coupure réseau.",
  "اختصارات سريعة بالضغط المطوّل على الأيقونة: النواقص، المساعد الذكي، طلب جديد.": "Raccourcis par appui long sur l'icône : ruptures, assistant intelligent, nouvelle demande.",
  "الجهاز الحالي: {0}": "Appareil actuel : {0}",
  "هاتف Android": "téléphone Android",
  "حاسوب": "ordinateur",
  "غير محدد": "inconnu",
  "التثبيت المباشر متاح ✅": "Installation directe disponible ✅",
  "اتبع الخطوات اليدوية أعلاه": "Suivez les étapes manuelles ci-dessus",
  "خطوات تثبيت StockPilot على الهاتف والحاسوب": "Étapes pour installer StockPilot sur mobile et ordinateur",

  // Install guide — preview-frame & manual-fallback guidance
  "أنت تستعرض التطبيق داخل إطار معاينة مدمج": "Vous consultez l'application dans un cadre d'aperçu intégré",
  "التثبيت لا يعمل داخل الإطار — هذا قيد في المتصفحات نفسها. افتح التطبيق في تبويب مستقل أولاً (زر «فتح في تبويب جديد» أدناه)، ثم من هذا التبويب الجديد طبّق خطوات التثبيت.": "L'installation ne fonctionne pas dans le cadre — c'est une limitation des navigateurs eux-mêmes. Ouvrez d'abord l'application dans un onglet indépendant (bouton « Ouvrir dans un nouvel onglet » ci-dessous), puis appliquez les étapes d'installation depuis ce nouvel onglet.",
  "فتح في تبويب جديد": "Ouvrir dans un nouvel onglet",
  "لم يتفاعل المتصفح مع زر التثبيت المباشر": "Le navigateur n'a pas réagi au bouton d'installation directe",
  "التثبيت يبقى ممكناً يدوياً ببضع نقرات فقط: اتبع خطوات متصفحك أدناه (كروم/إيدج على الحاسوب، أو Safari على iPhone/Mac).": "L'installation reste possible manuellement en quelques clics : suivez les étapes de votre navigateur ci-dessous (Chrome/Edge sur ordinateur, ou Safari sur iPhone/Mac).",
  "سيُفتح مربع حوار التثبيت الرسمي للمتصفح.": "La boîte de dialogue d'installation officielle du navigateur s'ouvrira.",
  "ملاحظة: أنت داخل إطار معاينة — افتح التطبيق في تبويب مستقل أولاً (صندوق أصفر أعلاه).": "Remarque : vous êtes dans un cadre d'aperçu — ouvrez d'abord l'application dans un onglet indépendant (encadré jaune ci-dessus).",
  "إن لم يظهر مربع حوار التثبيت بعد الضغط، استعمل الخطوات اليدوية حسب متصفحك أدناه.": "Si aucune boîte de dialogue d'installation n'apparaît après le clic, utilisez les étapes manuelles de votre navigateur ci-dessous.",
  "مهم: في تبويب مستقل — وليس داخل إطار معاينة مدمج.": "Important : dans un onglet indépendant — pas dans un cadre d'aperçu intégré.",
  "تظهر في شريط العنوان — أو من القائمة ⋮ ثم «تثبيت StockPilot» (كروم) أو «تطبيقات ← تثبيت هذا الموقع كتطبيق» (إيدج).": "apparaît dans la barre d'adresse — ou via le menu ⋮ puis « Installer StockPilot » (Chrome) ou « Applications → Installer ce site comme application » (Edge).",
  "أكّد بـ«تثبيت»": "Confirmez avec « Installer »",
  "Safari على Mac: بدل الخطوات أعلاه استعمل قائمة «ملف ← إضافة إلى Dock». أما فايرفوكس فلا يدعم تثبيت التطبيقات — استعمل كروم أو إيدج.": "Safari sur Mac : au lieu des étapes ci-dessus, utilisez le menu « Fichier → Ajouter au Dock ». Firefox ne prend pas en charge l'installation d'applications — utilisez Chrome ou Edge.",
  "لم تظهر أيقونة التثبيت في شريط العنوان؟ — تحقق من التالي": "L'icône d'installation n'apparaît pas dans la barre d'adresse ? — Vérifiez ceci",
  "افتح الرابط في تبويب مستقل بالمتصفح نفسه — التثبيت مستحيل داخل إطار معاينة مدمج (مثل لوحة المعاينة هنا).": "Ouvrez le lien dans un onglet indépendant du même navigateur — l'installation est impossible dans un cadre d'aperçu intégré (comme le panneau d'aperçu ici).",
  "استعمل كروم أو إيدج على الحاسوب — هما المتصفحان المدعومان للتثبيت على Windows / Mac / Linux.": "Utilisez Chrome ou Edge sur ordinateur — ce sont les navigateurs qui prennent en charge l'installation sur Windows / Mac / Linux.",
  "تأكد أن الرابط يبدأ بـ https 🔒 وأن اتصالك بالشبكة يعمل.": "Vérifiez que le lien commence par https 🔒 et que votre connexion réseau fonctionne.",
  "أعد تحميل الصفحة (F5) وانتظر بضع ثوانٍ حتى يجهز المتصفح، ثم ابحث عن الأيقونة في شريط العنوان من جديد.": "Rechargez la page (F5), attendez quelques secondes que le navigateur soit prêt, puis cherchez à nouveau l'icône dans la barre d'adresse.",
  "إن كنت مثبّتاً التطبيق سابقاً على هذا الحاسوب فسيفتح مباشرة من قائمة ابدأ / Launchpad دون إعادة تثبيت.": "Si vous avez déjà installé l'application sur cet ordinateur, elle s'ouvre directement depuis le menu Démarrer / Launchpad sans réinstallation.",
  "أنت داخل إطار معاينة — افتح التطبيق في تبويب مستقل أولاً ⚠️": "Vous êtes dans un cadre d'aperçu — ouvrez d'abord l'application dans un onglet indépendant ⚠️",

  // Downloads & branding (GOUGLOU LAHCEN)
  "تحميل Excel": "Télécharger Excel",
  "ملف Excel منسّق بألوان وقيود جاهز للطباعة": "Fichier Excel mis en forme (couleurs et filtres) prêt à imprimer",
  "تقرير PDF رسمي بترويسة وتوقيعات": "Rapport PDF officiel avec en-tête et signatures",
  "إعداد: GOUGLOU LAHCEN": "Préparé par GOUGLOU LAHCEN",
  "Excel المواد": "Excel articles",
  "أيقونة StockPilot — GOUGLOU LAHCEN": "Icône StockPilot — GOUGLOU LAHCEN",
  "تنسيق موحّد لكل الملفات: ترويسة خضراء باسم المؤسسة، صف إعداد GOUGLOU LAHCEN، ألوان للحالات ومجاميع تلقائية.": "Format uniforme pour tous les fichiers : en-tête vert au nom de l'établissement, ligne « Préparé par GOUGLOU LAHCEN », couleurs pour les statuts et totaux automatiques.",

  // Status labels (via tv())
  "معلق": "En attente",
  "موافق عليه": "Approuvée",
  "مسلَّم": "Livrée",
  "مرفوض": "Refusée",
  "مسودة": "Brouillon",
  "مُرسَل": "Envoyé",
  "مُستلَم": "Reçu",
  "ملغى": "Annulé",
  "مدير النظام": "Administrateur",
  "أمين مخزن": "Magasinier",
  "مستعرض": "Lecteur",

  // Periodic reports (daily / monthly / yearly)
  "تقارير يومية وشهرية وسنوية بالألوان — تصدير واستيراد بمعايير جودة عالية.": "Rapports quotidiens, mensuels et annuels en couleurs — export et import de qualité professionnelle.",
  "استيراد Excel": "Importer Excel",
  "التقرير اليومي": "Rapport quotidien",
  "حركة اليوم: دخول، إخراج وطلبات": "Mouvements du jour : entrées, sorties et demandes",
  "اختر التاريخ": "Choisir la date",
  "التقرير الشهري": "Rapport mensuel",
  "حصيلة الشهر: حركة، مشتريات وميزانية": "Bilan du mois : mouvements, achats et budget",
  "اختر الشهر": "Choisir le mois",
  "التقرير السنوي": "Rapport annuel",
  "السنة كاملة شهراً بشهر": "Toute l'année, mois par mois",
  "اختر السنة": "Choisir l'année",
  "استيراد البيانات من Excel": "Importer des données depuis Excel",
  "استورد أو حدّث المواد دفعة واحدة — قالب جاهز بالألوان متوفر للتحميل.": "Importez ou mettez à jour les articles en lot — un modèle coloré prêt à l'emploi est téléchargeable.",
  "قالب الاستيراد": "Modèle d'import",
  "استيراد": "Importer",

  // Import dialog
  "استيراد المواد من Excel": "Importer les articles depuis Excel",
  "استورد أو حدّث المواد دفعة واحدة من ملف Excel — المواد الموجودة تُحدَّث والجديدة تُضاف تلقائياً.": "Importez ou mettez à jour les articles en une fois depuis un fichier Excel — les articles existants sont mis à jour, les nouveaux ajoutés automatiquement.",
  "تحميل قالب الاستيراد": "Télécharger le modèle d'import",
  "اختر ملف Excel (.xlsx)": "Choisir un fichier Excel (.xlsx)",
  "جارٍ الاستيراد…": "Import en cours…",
  "الأعمدة: الرمز، الاسم، الفئة، الوحدة، الكمية، الحد الأدنى، الثمن، الموقع، المورد": "Colonnes : Code, Désignation, Catégorie, Unité, Quantité, Seuil min., Prix, Emplacement, Fournisseur",
  "ملف": "Fichier",
  "أُنشئت": "Créés",
  "حُدّثت": "Mis à jour",
  "تم تجاهلها": "Ignorés",
  "أسطر بها مشاكل:": "Lignes problématiques :",
  "سطر {0}": "Ligne {0}",
  "سُجّلت العملية في سجل التدقيق": "Opération enregistrée dans le journal d'audit",
  "تم الاستيراد بنجاح ✅": "Import réussi ✅",
  "أُنشئت {0} وحُدّثت {1}": "{0} créé(s) et {1} mis à jour",
  "حدث خطأ غير متوقع": "Erreur inattendue",
};

/* Vocabulary maps for data values stored in the DB (Arabic) */
const VOCAB_FR: Record<string, string> = {
  // Categories
  "قرطاسية": "Papeterie",
  "مطبخ": "Cuisine",
  "رياضة": "Sport",
  "تنظيف": "Nettoyage",
  "إعلاميات": "Informatique",
  "مواد تربوية": "Matériel pédagogique",
  "هوية مؤسساتية": "Identité visuelle",
  "مكتبية": "Bureau",
  // Units
  "وحدة": "unité",
  "قطعة": "pièce",
  "علبة": "boîte",
  "رزمة": "rame",
  "قنينة": "bouteille",
  "كيلوغرام": "kg",
  "لفة": "rouleau",
  "صندوق": "carton",
  "متر": "mètre",
  // Departments
  "التمهيدي": "Préscolaire",
  "الابتدائي": "Primaire",
  "الثانوي": "Secondaire",
  "الإدارة": "Administration",
  "اللوجستيك": "Logistique",
  "الموارد البشرية": "Ressources humaines",
  "مخزن المطعم": "Magasin cantine",
  "الرياضة": "Sport",
  // Order status
  "معلق": "En attente",
  "موافق عليه": "Approuvée",
  "مسلَّم": "Livrée",
  "مرفوض": "Refusée",
  // PO status
  "مسودة": "Brouillon",
  "مُرسَل": "Envoyé",
  "مُستلَم": "Reçu",
  "ملغى": "Annulé",
  // Priority
  "عاجل": "Urgent",
  "عادية": "Normale",
  "منخفضة": "Basse",
  // Roles
  "مدير النظام": "Administrateur",
  "أمين مخزن": "Magasinier",
  "مستعرض": "Lecteur",
  // Audit actions
  "إنشاء": "Création",
  "تعديل": "Modification",
  "تحديث": "Mise à jour",
  "حذف": "Suppression",
  "إدخال": "Entrée",
  "إخراج": "Sortie",
  "تسجيل دخول": "Connexion",
  // Entities
  "مادة": "Article",
  "طلب": "Demande",
  "أمر شراء": "Bon de commande",
  "حركة مخزون": "Mouvement de stock",
  "مورد": "Fournisseur",
  "ميزانية": "Budget",
  "النظام": "Système",
};

export const ASSISTANT_QUICK: Record<Lang, string[]> = {
  ar: [
    "ما هي النواقص؟",
    "كم متوفر من ورق A4؟",
    "ما هي قيمة المخزون؟",
    "كم نسبة استهلاك الميزانية؟",
    "ما هي مشتريات هذا الشهر؟",
    "من هم الموردون؟",
  ],
  fr: [
    "Quelles sont les ruptures ?",
    "Combien de papier A4 disponible ?",
    "Quelle est la valeur du stock ?",
    "Quel est le taux de consommation du budget ?",
    "Quels sont les achats de ce mois ?",
    "Qui sont les fournisseurs ?",
  ],
};

export const ASSISTANT_WELCOME: Record<Lang, string> = {
  ar: "مرحباً بك 👋 أنا **المساعد الذكي** لتدبير مخزون المركب التربوي الأمين.\nاسألني عن النواقص، الكميات، الميزانية، المشتريات أو الموردين — بالدارجة أو الفصحى.",
  fr: "Bienvenue 👋 Je suis l'**Assistant intelligent** de gestion des stocks du Complexe Éducatif Al Amine.\nInterrogez-moi sur les ruptures, les quantités, le budget, les achats ou les fournisseurs.",
};

type Vars = (string | number)[];

function interp(s: string, vars?: Vars): string {
  if (!vars || vars.length === 0) return s;
  return s.replace(/\{(\d+)\}/g, (_, i) => String(vars[Number(i)] ?? ""));
}

type Fmt = {
  num: (n: number) => string;
  mad: (n: number, dec?: number) => string;
  pct: (n: number, dec?: number) => string;
  date: (d: string | Date) => string;
  dateTime: (d: string | Date) => string;
  longDate: (d: string | Date) => string;
  monthYear: (d: string | Date) => string;
  dur: (ms: number, withSeconds?: boolean) => string;
};

type LangCtx = {
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (l: Lang) => void;
  t: (ar: string, vars?: Vars) => string;
  tv: (value: string) => string;
  fmt: Fmt;
};

const Ctx = createContext<LangCtx>({
  lang: "ar",
  dir: "rtl",
  setLang: () => {},
  t: (ar) => ar,
  tv: (v) => v,
  fmt: makeFmt("ar"),
});

function makeFmt(lang: Lang): Fmt {
  const loc = lang === "fr" ? "fr-FR" : "ar-MA";
  const money = lang === "fr" ? "DH" : "درهم";
  const pctSign = lang === "fr" ? " %" : "٪";
  const dayUnit = lang === "fr" ? "j" : "ي";
  const p2 = (n: number) => String(n).padStart(2, "0");
  return {
    num: (n) => n.toLocaleString(loc),
    mad: (n, dec = 2) => `${n.toLocaleString(loc, { minimumFractionDigits: dec, maximumFractionDigits: dec })} ${money}`,
    pct: (n, dec = 1) => `${n.toLocaleString(loc, { minimumFractionDigits: dec, maximumFractionDigits: dec })}${pctSign}`,
    date: (d) => new Date(d).toLocaleDateString(loc, { day: "2-digit", month: "2-digit", year: "numeric" }),
    dateTime: (d) => new Date(d).toLocaleString(loc, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    longDate: (d) => new Date(d).toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    monthYear: (d) => new Date(d).toLocaleDateString(loc, { month: "long", year: "numeric" }),
    // Duration counter: «2ي 04:30:15» (ar) / «2j 04:30:15» (fr)
    dur: (ms, withSeconds = false) => {
      const total = Math.max(0, Math.floor(ms / 1000));
      const d = Math.floor(total / 86400), h = Math.floor((total % 86400) / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
      return `${d > 0 ? `${d}${dayUnit} ` : ""}${p2(h)}:${p2(m)}${withSeconds ? `:${p2(s)}` : ""}`;
    },
  };
}

const STORAGE_KEY = "stockpilot-lang";

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  // Restore the saved choice after mount (keeps SSR/hydration deterministic).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage -> state bootstrap after hydration
      if (saved === "fr" || saved === "ar") setLangState(saved);
    } catch {}
  }, []);

  // Apply language to the document and persist it.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fr" ? "ltr" : "rtl";
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {}
  }, [lang]);

  const value = useMemo<LangCtx>(() => {
    const fmt = makeFmt(lang);
    return {
      lang,
      dir: lang === "fr" ? "ltr" : "rtl",
      setLang: setLangState,
      t: (ar, vars) => interp(lang === "fr" ? (FR[ar] ?? ar) : ar, vars),
      tv: (v) => (lang === "fr" ? (VOCAB_FR[v] ?? v) : v),
      fmt,
    };
  }, [lang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}
