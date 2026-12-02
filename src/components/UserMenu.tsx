"use client";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

export function UserMenu(props: { name: string; avatar: string; userId: string; isAdmin: boolean; inviteCount: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2 py-1.5 hover:border-accent/50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={props.avatar} alt="" className="h-7 w-7 rounded-full" />
        <span className="hidden max-w-32 truncate text-sm font-semibold sm:block">{props.name}</span>
        {props.inviteCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-bg">{props.inviteCount}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-lg border border-line bg-panel shadow-xl" onClick={() => setOpen(false)}>
          <Link href="/profil" className="block px-4 py-2.5 text-sm hover:bg-panel-2">Můj profil</Link>
          <Link href={`/hraci/${props.userId}`} className="block px-4 py-2.5 text-sm hover:bg-panel-2">Veřejný profil a statistiky</Link>
          <Link href="/muj-tym" className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-panel-2">
            Můj tým {props.inviteCount > 0 && <span className="badge-accent">{props.inviteCount} pozvánka</span>}
          </Link>
          {props.isAdmin && <Link href="/admin" className="block px-4 py-2.5 text-sm text-accent hover:bg-panel-2">Administrace</Link>}
          <button onClick={() => signOut({ callbackUrl: "/" })} className="block w-full border-t border-line px-4 py-2.5 text-left text-sm text-muted hover:bg-panel-2">Odhlásit se</button>
        </div>
      )}
    </div>
  );
}
