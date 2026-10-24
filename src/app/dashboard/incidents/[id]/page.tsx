import { db } from "@/db";
import { incidentEvents, incidents } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import IncidentDetail from "@/components/dashboard/IncidentDetail";

export const dynamic = "force-dynamic";

export default async function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const incidentId = Number(id);
  const [incident] = await db
    .select()
    .from(incidents)
    .where(and(eq(incidents.id, incidentId), eq(incidents.userId, user.id)));
  if (!incident) notFound();
  const events = await db
    .select()
    .from(incidentEvents)
    .where(eq(incidentEvents.incidentId, incidentId))
    .orderBy(incidentEvents.createdAt);

  return <IncidentDetail incident={incident} events={events} />;
}
