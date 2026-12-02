import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Administrace" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const links = [
    ["/admin", "Přehled"],
    ["/admin/splity", "Splity a zápasy"],
    ["/admin/tymy", "Týmy"],
    ["/admin/uzivatele", "Hráči"],
    ["/admin/nastaveni", "Nastavení webu"],
  ];
  return (
    <div className="container-page grid gap-6 py-8 lg:grid-cols-[220px_1fr] [&>*]:min-w-0">
      <aside className="card h-fit p-3 lg:sticky lg:top-24">
        <div className="h-display px-3 py-2 text-sm font-bold text-accent">Administrace</div>
        <nav className="flex flex-wrap gap-1 lg:flex-col">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-md px-3 py-2 text-sm text-muted hover:bg-panel-2 hover:text-fg">
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
