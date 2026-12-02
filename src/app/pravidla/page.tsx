import { getSettings } from "@/lib/queries";
import { PageHeader, Empty } from "@/components/ui";

export const metadata = { title: "Pravidla" };

export default async function RulesPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Pravidla" />
      <div className="container-page py-8">
        {s.rules ? <div className="card card-pad whitespace-pre-line leading-relaxed">{s.rules}</div> : <Empty>Pravidla zatím nebyla zveřejněna.</Empty>}
      </div>
    </>
  );
}
