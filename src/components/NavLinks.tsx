"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <nav className="hidden items-center gap-1 md:flex">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-md px-3 py-2 text-sm font-semibold uppercase tracking-wide transition ${
              active(l.href) ? "text-gold" : "text-muted hover:text-gold-2"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <button className="btn-ghost btn-sm md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
        ☰
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-16 border-b border-line bg-bg p-3 md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`block rounded-md px-3 py-2 text-sm font-semibold uppercase ${
                active(l.href) ? "text-gold" : "text-muted"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
