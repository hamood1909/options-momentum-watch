import { FlaskConical } from "lucide-react";

import { SIGNAL_META, type Signal } from "@/lib/momentum";
import { SignalBadge } from "./SignalBadge";

/** Shown wherever demo rows are on screen, so they are never taken for real data. */
export function DemoNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/8 px-4 py-3 text-sm"
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 leading-relaxed">
        <span className="font-semibold text-primary">بيانات تجريبية للعرض فقط.</span> الأرقام
        والإشارات المعروضة ليست بيانات سوق حقيقية، وستُستبدل بالبيانات الفعلية بعد ربط مصدر بيانات عقود
        الخيارات.
      </p>
    </div>
  );
}

const order: Signal[] = ["strong_up", "medium_up", "medium_down", "strong_down"];

export function SignalLegend() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-muted-foreground sm:flex sm:flex-wrap sm:gap-x-6">
      {order.map((s) => (
        <li key={s} className="flex items-center gap-2">
          <SignalBadge signal={s} size="sm" />
          <span>{SIGNAL_META[s].label}</span>
        </li>
      ))}
    </ul>
  );
}

export function EmptyData() {
  return (
    <div className="rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
      <h2 className="text-lg font-semibold">لا توجد بيانات زخم بعد</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        ستظهر عقود CALL و PUT وإشارات الزخم هنا بعد ربط مصدر بيانات عقود الخيارات وبدء أول جلسة تداول.
      </p>
    </div>
  );
}
