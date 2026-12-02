/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { championIcon } from "@/lib/ddragon";

type TeamLike = { id: string; name: string; tag: string; logoUrl: string | null } | null | undefined;

export function TeamLogo({ team, size = 40, className = "" }: { team: TeamLike; size?: number; className?: string }) {
  if (team?.logoUrl)
    return (
      <img
        src={team.logoUrl}
        alt={team.name}
        width={size}
        height={size}
        className={`shrink-0 rounded-md object-contain ${className}`}
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-md border border-line bg-panel-2 font-bold text-gold ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(10, size / 3.2) }}
    >
      {team?.tag ?? "?"}
    </span>
  );
}

export function TeamName({ team, tagOnly = false }: { team: TeamLike; tagOnly?: boolean }) {
  if (!team) return <span className="text-muted">TBD</span>;
  return (
    <Link href={`/tymy/${team.id}`} className="font-semibold hover:text-gold">
      {tagOnly ? team.tag : team.name}
    </Link>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="border-b border-line bg-gradient-to-b from-panel/60 to-transparent">
      <div className="container-page flex flex-col gap-4 py-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="h-display text-3xl font-bold uppercase text-gold-2 sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="card card-pad text-center text-sm text-muted">{children}</div>;
}

export function ChampIcon({ v, champ, size = 32, name }: { v: string; champ: string; size?: number; name?: string }) {
  return (
    <img
      src={championIcon(v, champ)}
      alt={name ?? champ}
      title={name ?? champ}
      width={size}
      height={size}
      className="shrink-0 rounded-md border border-line"
      style={{ width: size, height: size }}
    />
  );
}

export function Avatar({ src, size = 32 }: { src: string; size?: number }) {
  return <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full" style={{ width: size, height: size }} />;
}
