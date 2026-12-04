import { getDb } from "@/lib/store";
import { DemoHubView } from "@/components/DemoHubView";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await getDb();
  return (
    <DemoHubView
      initialSettings={db.settings}
      initialTables={db.tables}
      menuCount={db.menuItems.length}
    />
  );
}
