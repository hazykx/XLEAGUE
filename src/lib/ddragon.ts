const FALLBACK_VERSION = "15.24.1";
const CDN = "https://ddragon.leagueoflegends.com/cdn";

export type StaticData = {
  version: string;
  runes: Record<number, string>;
  spells: Record<number, string>;
  champions: Record<string, string>; // id -> zobrazované jméno
};

let cache: { at: number; data: StaticData } | null = null;

export async function getStaticData(): Promise<StaticData> {
  if (cache && Date.now() - cache.at < 1000 * 60 * 60 * 6) return cache.data;
  let version = FALLBACK_VERSION;
  const data: StaticData = { version, runes: {}, spells: {}, champions: {} };
  try {
    const versions: string[] = await fetch("https://ddragon.leagueoflegends.com/api/versions.json", {
      next: { revalidate: 21600 },
    }).then((r) => r.json());
    version = versions[0] ?? FALLBACK_VERSION;
    data.version = version;
    const [runes, spells, champs] = await Promise.all([
      fetch(`${CDN}/${version}/data/en_US/runesReforged.json`, { next: { revalidate: 21600 } }).then((r) => r.json()),
      fetch(`${CDN}/${version}/data/en_US/summoner.json`, { next: { revalidate: 21600 } }).then((r) => r.json()),
      fetch(`${CDN}/${version}/data/cs_CZ/champion.json`, { next: { revalidate: 21600 } }).then((r) => r.json()),
    ]);
    for (const tree of runes as { id: number; icon: string; slots: { runes: { id: number; icon: string }[] }[] }[]) {
      data.runes[tree.id] = tree.icon;
      for (const slot of tree.slots) for (const r of slot.runes) data.runes[r.id] = r.icon;
    }
    for (const s of Object.values(spells.data as Record<string, { key: string; id: string }>)) {
      data.spells[Number(s.key)] = s.id;
    }
    for (const c of Object.values(champs.data as Record<string, { id: string; name: string }>)) {
      data.champions[c.id] = c.name;
    }
    cache = { at: Date.now(), data };
  } catch {
    // bez internetu – ikonky z fallback verze
  }
  return data;
}

export const championIcon = (v: string, champ: string) => `${CDN}/${v}/img/champion/${champ}.png`;
export const itemIcon = (v: string, id: number) => `${CDN}/${v}/img/item/${id}.png`;
export const spellIcon = (v: string, spellId: string) => `${CDN}/${v}/img/spell/${spellId}.png`;
export const runeIcon = (path: string) => `${CDN}/img/${path}`;
