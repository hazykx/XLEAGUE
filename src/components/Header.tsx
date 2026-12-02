import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { discordAvatar, userName } from "@/lib/format";
import { db } from "@/db";
import { teamInvites } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NavLinks } from "./NavLinks";
import { UserMenu } from "./UserMenu";

export async function Header({ leagueName }: { leagueName: string }) {
  const user = await getCurrentUser();
  let inviteCount = 0;
  if (user) {
    const inv = await db
      .select({ id: teamInvites.id })
      .from(teamInvites)
      .where(and(eq(teamInvites.userId, user.id), eq(teamInvites.status, "PENDING")));
    inviteCount = inv.length;
  }
  const links = [
    { href: "/", label: "Úvod" },
    { href: "/tymy", label: "Týmy" },
    { href: "/tabulka", label: "Tabulka" },
    { href: "/zapasy", label: "Zápasy" },
    { href: "/statistiky", label: "Statistiky" },
    { href: "/splity", label: "Archiv" },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-md border border-gold/50 bg-gradient-to-br from-gold/20 to-transparent h-display text-sm font-bold text-gold">
            {leagueName
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .slice(0, 3)
              .toUpperCase()}
          </span>
          <span className="hidden h-display text-lg font-bold uppercase text-gold-2 sm:block">{leagueName}</span>
        </Link>
        <NavLinks links={links} />
        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <UserMenu
              name={userName(user)}
              avatar={discordAvatar(user)}
              userId={user.id}
              isAdmin={user.role === "ADMIN"}
              inviteCount={inviteCount}
            />
          ) : (
            <Link href="/prihlaseni" className="btn-discord btn-sm">
              Přihlásit přes Discord
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
