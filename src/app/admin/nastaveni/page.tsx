import { getSettings } from "@/lib/queries";
import { saveSettings } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";

export default async function AdminSettings() {
  const s = await getSettings();
  return (
    <>
      <h1 className="h-display text-3xl font-bold uppercase text-gold-2">Nastavení webu</h1>
      <div className="card card-pad">
        <ActionForm action={saveSettings} className="space-y-4">
          <div>
            <label className="label">Název ligy</label>
            <input name="leagueName" className="input" defaultValue={s.leagueName} />
          </div>
          <div>
            <label className="label">Podtitulek</label>
            <input name="tagline" className="input" defaultValue={s.tagline} />
          </div>
          <div>
            <label className="label">Úvodní text (představení ligy na hlavní stránce)</label>
            <textarea name="intro" className="input min-h-32" defaultValue={s.intro} />
          </div>
          <div>
            <label className="label">Odkaz na Discord server</label>
            <input name="discordUrl" className="input" defaultValue={s.discordUrl} placeholder="https://discord.gg/..." />
          </div>
          <div>
            <label className="label">Pravidla (stránka /pravidla)</label>
            <textarea name="rules" className="input min-h-48" defaultValue={s.rules} />
          </div>
          <SubmitButton>Uložit nastavení</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
