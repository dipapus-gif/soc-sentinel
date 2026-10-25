import { db } from "@/db";
import { customers, scans, type NewCustomer } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { customerPatchFields, firstIssue, parseId } from "@/lib/customers";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: "Not found" }, { status: 404 });

  const [customer] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, id), eq(customers.userId, user.id)));
  if (!customer) return Response.json({ error: "Not found" }, { status: 404 });

  const customerScans = await db
    .select()
    .from(scans)
    .where(and(eq(scans.customerId, id), eq(scans.userId, user.id)))
    .orderBy(desc(scans.createdAt))
    .limit(100);

  return Response.json({ customer, scans: customerScans });
}

export async function PATCH(req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = customerPatchFields.safeParse(body);
  if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });

  // Only change the fields that were actually sent.
  const d = parsed.data;
  const changes: Partial<NewCustomer> = {};
  if (d.name !== undefined) changes.name = d.name;
  if (d.domain !== undefined) changes.domain = d.domain;
  if (d.contactName !== undefined) changes.contactName = d.contactName;
  if (d.contactEmail !== undefined) changes.contactEmail = d.contactEmail;
  if (d.industry !== undefined) changes.industry = d.industry;
  if (d.status !== undefined) changes.status = d.status;
  if (d.notes !== undefined) changes.notes = d.notes;
  if (Object.keys(changes).length === 0) {
    return Response.json({ error: "Nothing to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(customers)
    .set({ ...changes, updatedAt: new Date() })
    .where(and(eq(customers.id, id), eq(customers.userId, user.id)))
    .returning();
  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });

  return Response.json({ customer: updated });
}

/** Deleting a customer keeps its scans (they become unassigned). */
export async function DELETE(_req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: "Not found" }, { status: 404 });

  const [deleted] = await db
    .delete(customers)
    .where(and(eq(customers.id, id), eq(customers.userId, user.id)))
    .returning({ id: customers.id });
  if (!deleted) return Response.json({ error: "Not found" }, { status: 404 });

  return Response.json({ ok: true });
}
