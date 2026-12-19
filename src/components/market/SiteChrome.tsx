import { Link } from "@tanstack/react-router";
import { Activity, History, LayoutDashboard } from "lucide-react";
import type { ReactNode } from "react";

const nav = [
  { to: "/", label: "الزخم", icon: Activity, exact: true },
  { to: "/history", label: "السجل", icon: History, exact: false },
  { to: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard, exact: false },
] as const;

export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" width={30} height={30} className="rounded-lg" />
            <span className="text-lg font-bold tracking-tight">مراقب السوق</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex" aria-label="التنقل الرئيسي">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact }}
                className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <span className="text-xs text-muted-foreground sm:hidden">زخم عقود الخيارات</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:pb-12 sm:pt-8">{children}</main>

      <footer className="hidden border-t py-6 text-center text-xs text-muted-foreground sm:block">
        مراقب السوق — معلومات للمتابعة فقط وليست توصية بالبيع أو الشراء.
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur-md sm:hidden"
        aria-label="التنقل الرئيسي"
      >
        <div className="grid grid-cols-3">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <item.icon className="size-5" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
