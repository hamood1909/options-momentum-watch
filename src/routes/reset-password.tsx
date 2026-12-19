import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "تعيين كلمة مرور جديدة | مراقب السوق" },
      { name: "description", content: "تعيين كلمة مرور جديدة لحساب مالك مراقب السوق." },
      { property: "og:title", content: "تعيين كلمة مرور جديدة | مراقب السوق" },
      { property: "og:description", content: "تعيين كلمة مرور جديدة لحساب المالك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState(false);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    setChecked(true);
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8 || password.length > 72) {
      toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("تعذر تغيير كلمة المرور. افتح الرابط من بريدك مرة أخرى.");
      return;
    }
    toast.success("تم تغيير كلمة المرور");
    void navigate({ to: "/dashboard" });
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-6">
      <h1 className="text-2xl font-bold">تعيين كلمة مرور جديدة</h1>
      {checked && !recovery ? (
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          افتح هذه الصفحة من الرابط الذي وصلك على بريدك لتعيين كلمة مرور جديدة.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="new-password">كلمة المرور الجديدة</Label>
            <Input
              id="new-password"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11"
            />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={busy || !recovery}>
            {busy ? "لحظة…" : "حفظ كلمة المرور"}
          </Button>
        </form>
      )}
    </div>
  );
}
