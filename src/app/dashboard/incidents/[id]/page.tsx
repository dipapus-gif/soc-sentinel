import { db } from "@/db";
import { incidentEvents, incidents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import IncidentDetail from "@/components/dashboard/IncidentDetail";

export const dynamic = "force-dynamic";

export default async function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incidentId = Number(id);
  const [incident] = await db.select().from(incidents).where(eq(incidents.id, incidentId));
  if (!incident) notFound();
  const events = await db
    .select()
    .from(incidentEvents)
    .where(eq(incidentEvents.incidentId, incidentId))
    .orderBy(incidentEvents.createdAt);

  return <IncidentDetail incident={incident} events={events} />;
}
