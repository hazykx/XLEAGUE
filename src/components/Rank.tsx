/* eslint-disable @next/next/no-img-element */
import { rankCrest, rankLabel } from "@/lib/riot";
import { flagUrl, countryName } from "@/lib/profile";

type Acc = {
  soloTier: string | null;
  soloRank: string | null;
  soloLp: number | null;
  soloWins: number | null;
  soloLosses: number | null;
  flexTier: string | null;
  flexRank: string | null;
  flexLp: number | null;
  flexWins: number | null;
  flexLosses: number | null;
};

export function RankCrest({ tier, size = 20 }: { tier: string | null; size?: number }) {
  return <img src={rankCrest(tier)} alt={tier ?? "Unranked"} width={size} height={size} className="shrink-0" style={{ width: size, height: size }} />;
}

/** Malý štítek s rankem (např. v sestavě týmu) */
export function RankPill({ tier, div, lp }: { tier: string | null; div: string | null; lp?: number | null }) {
  if (!tier) return null;
  return (
    <span className="mono inline-flex items-center gap-1 text-[11px] text-fg/80">
      <RankCrest tier={tier} size={14} />
      {rankLabel(tier, div)}
      {lp != null && <span className="text-muted">{lp} LP</span>}
    </span>
  );
}

function Queue({ label, tier, div, lp, w, l }: { label: string; tier: string | null; div: string | null; lp: number | null; w: number | null; l: number | null }) {
  const games = (w ?? 0) + (l ?? 0);
  const wr = games ? Math.round(((w ?? 0) / games) * 100) : null;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-bg/50 p-3">
      <RankCrest tier={tier} size={40} />
      <div className="min-w-0 flex-1">
        <div className="mono text-[10px] uppercase tracking-[0.1em] text-muted">{label}</div>
        <div className="font-semibold">
          {rankLabel(tier, div)}
          {tier && <span className="mono ml-2 text-sm text-muted">{lp} LP</span>}
        </div>
      </div>
      {games > 0 && (
        <div className="mono text-right text-xs">
          <div className={wr! >= 50 ? "text-accent" : "text-red-300"}>{wr} % WR</div>
          <div className="text-muted">
            {games} her · {w}V {l}P
          </div>
        </div>
      )}
    </div>
  );
}

export function RankedBlock({ acc }: { acc: Acc }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Queue label="Solo/Duo" tier={acc.soloTier} div={acc.soloRank} lp={acc.soloLp} w={acc.soloWins} l={acc.soloLosses} />
      <Queue label="Flex" tier={acc.flexTier} div={acc.flexRank} lp={acc.flexLp} w={acc.flexWins} l={acc.flexLosses} />
    </div>
  );
}

export function Flag({ code, className = "h-4" }: { code: string | null; className?: string }) {
  if (!code) return null;
  return <img src={flagUrl(code)} alt={countryName(code)} title={countryName(code)} className={`${className} w-auto rounded-[3px]`} />;
}

export function SocialLinks({ twitch, kick }: { twitch: string | null; kick: string | null }) {
  if (!twitch && !kick) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {twitch && (
        <a href={`https://twitch.tv/${twitch}`} target="_blank" rel="noreferrer" className="btn btn-sm border border-[#9146ff]/50 bg-[#9146ff]/15 text-[#c9a8ff] hover:bg-[#9146ff]/25">
          <span className="h-2 w-2 rounded-full bg-[#9146ff]" /> Twitch · {twitch}
        </a>
      )}
      {kick && (
        <a href={`https://kick.com/${kick}`} target="_blank" rel="noreferrer" className="btn btn-sm border border-[#53fc18]/40 bg-[#53fc18]/10 text-[#8dff63] hover:bg-[#53fc18]/20">
          <span className="h-2 w-2 rounded-full bg-[#53fc18]" /> Kick · {kick}
        </a>
      )}
    </div>
  );
}
