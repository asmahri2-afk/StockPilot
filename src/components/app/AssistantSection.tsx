"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send, User, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/client";
import { ASSISTANT_QUICK, ASSISTANT_WELCOME, useLang } from "@/lib/i18n";

type Msg = { role: "user" | "bot"; text: string };

/** Render simple markdown-ish bold (**x**) and newlines */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>
      )}
    </>
  );
}

export default function AssistantSection() {
  const { toast } = useToast();
  const { t, lang } = useLang();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "bot", text: ASSISTANT_WELCOME.ar },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Switch the welcome message when the language changes (only if it is still the first message).
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].role === "bot" ? [{ role: "bot", text: ASSISTANT_WELCOME[lang] }] : prev
    );
  }, [lang]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    setMessages((p) => [...p, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await api<{ reply: string }>("/api/assistant", { method: "POST", body: JSON.stringify({ message: q, lang }) });
      setMessages((p) => [...p, { role: "bot", text: res.reply }]);
    } catch (e) {
      toast({ title: t("خطأ"), description: (e as Error).message, variant: "destructive" });
      setMessages((p) => [...p, { role: "bot", text: t("عذراً، حدث خطأ في المعالجة. حاول مجدداً.") }]);
    } finally {
      setLoading(false);
    }
  };

  const quick = ASSISTANT_QUICK[lang];

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="text-center">
        <h1 className="text-xl font-bold flex items-center justify-center gap-2"><Bot className="size-5 text-primary" /> {t("المساعد الذكي")}</h1>
        <p className="text-sm text-muted-foreground">{t("يجيب فوراً من قاعدة بيانات المخزون الحقيقية")}</p>
      </div>

      <Card className="py-0 gap-0">
        <CardContent className="p-0">
          <div className="h-[52vh] min-h-72 overflow-y-auto scroll-thin p-4 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${m.role === "user" ? "bg-secondary" : "bg-primary text-primary-foreground"}`}>
                  {m.role === "user" ? <User className="size-4" /> : <Bot className="size-4" />}
                </span>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === "user" ? "bg-primary text-primary-foreground rounded-ss-sm" : "bg-secondary/70 rounded-se-sm"
                  }`}
                >
                  {m.role === "bot" ? <RichText text={m.text} /> : m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"><Bot className="size-4" /></span>
                <div className="rounded-2xl rounded-se-sm bg-secondary/70 px-4 py-3">
                  <span className="inline-flex gap-1">
                    <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0ms]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:150ms]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t p-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {quick.map((q) => (
                <button
                  key={q}
                  onClick={() => ask(q)}
                  disabled={loading}
                  className="rounded-full border bg-secondary/40 px-3 py-1 text-xs transition-colors hover:bg-secondary disabled:opacity-50 min-h-[28px]"
                >
                  <Sparkles className="me-1 inline size-3 text-primary" />
                  {q}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("اكتب سؤالك هنا… مثال: كم متوفر من الجافيل؟")}
                aria-label={t("سؤالك للمساعد")}
              />
              <Button type="submit" size="icon" disabled={loading || !input.trim()} aria-label={t("إرسال")}>
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
