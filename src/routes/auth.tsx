import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "دخول المالك | مراقب السوق" },
      { name: "description", content: "تسجيل دخول مالك موقع مراقب السوق إلى لوحة التحكم." },
      { property: "og:title", content: "دخول المالك | مراقب السوق" },
      { property: "og:description", content: "تسجيل دخول مالك الموقع إلى لوحة التحكم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const emailSchema = z.string().trim().email().max(255);
const passwordSchema = z.string().min(8).max(72);

function AuthPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<"confirm" | "reset" | null>(null);

  useEffect(() => {
    if (!loading && session) void navigate({ to: "/dashboard" });
  }, [loading, session, navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      toast.error("اكتب بريداً إلكترونياً صحيحاً");
      return;
    }
    if (mode !== "forgot" && !passwordSchema.safeParse(password).success) {
      toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsedEmail.data,
          password,
        });
        if (error) toast.error("البريد أو كلمة المرور غير صحيحة، أو لم يُؤكَّد البريد بعد");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: parsedEmail.data,
          password,
          options: { emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) toast.error("تعذر إنشاء الحساب. حاول مرة أخرى.");
        else if (!data.session) setSent("confirm");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) toast.error("تعذر إرسال الرابط. حاول مرة أخرى.");
        else setSent("reset");
      }
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center">
        <MailCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-bold">تحقق من بريدك</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {sent === "confirm"
            ? "أرسلنا رابط تأكيد إلى بريدك. افتحه لتفعيل الحساب ثم سجّل الدخول."
            : "أرسلنا رابطاً لتعيين كلمة مرور جديدة إلى بريدك."}
        </p>
        <Button
          variant="outline"
          className="mt-5"
          onClick={() => {
            setSent(null);
            setMode("signin");
          }}
        >
          العودة لتسجيل الدخول
        </Button>
      </div>
    );
  }

  const title =
    mode === "signin" ? "دخول المالك" : mode === "signup" ? "إنشاء حساب المالك" : "استعادة كلمة المرور";

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border bg-card p-6">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {mode === "signup"
            ? "أول حساب يُنشأ يصبح مالك الموقع وله وحده لوحة التحكم."
            : mode === "forgot"
              ? "اكتب بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة."
              : "لوحة التحكم وإعدادات التنبيهات لمالك الموقع فقط. تصفح الزخم لا يحتاج تسجيلاً."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11"
            />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-2">
              <Label htmlFor="password">كلمة المرور</Label>
              <Input
                id="password"
                type="password"
                dir="ltr"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
            </div>
          )}
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {busy
              ? "لحظة…"
              : mode === "signin"
                ? "تسجيل الدخول"
                : mode === "signup"
                  ? "إنشاء الحساب"
                  : "إرسال الرابط"}
          </Button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
          {mode === "signin" ? (
            <>
              <button type="button" className="text-primary hover:underline" onClick={() => setMode("signup")}>
                إنشاء حساب المالك
              </button>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setMode("forgot")}
              >
                نسيت كلمة المرور؟
              </button>
            </>
          ) : (
            <button type="button" className="text-primary hover:underline" onClick={() => setMode("signin")}>
              لدي حساب — تسجيل الدخول
            </button>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-sm">
        <Link to="/" className="text-muted-foreground hover:text-foreground">
          العودة إلى الزخم
        </Link>
      </p>
    </div>
  );
}
