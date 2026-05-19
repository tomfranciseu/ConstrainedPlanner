import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { loadDashboardData } from "@/lib/api/server-load";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await loadDashboardData();

  return <DashboardShell initialData={initialData} />;
}
