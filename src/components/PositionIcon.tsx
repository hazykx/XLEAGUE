/* eslint-disable @next/next/no-img-element */
// Oficiální ikonky pozic z klienta LoL (přes CommunityDragon)
const BASE =
  "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-clash/global/default/assets/images/position-selector/positions";

const FILE: Record<string, string> = {
  TOP: "top",
  JUNGLE: "jungle",
  MID: "middle",
  ADC: "bottom",
  SUPPORT: "utility",
  FILL: "fill",
};

export function positionIconUrl(pos: string) {
  return `${BASE}/icon-position-${FILE[pos] ?? "fill"}.png`;
}

export function PositionIcon({ pos, className = "h-3.5 w-3.5" }: { pos: string; className?: string }) {
  return <img src={positionIconUrl(pos)} alt={pos} className={`${className} shrink-0 object-contain`} loading="lazy" />;
}
