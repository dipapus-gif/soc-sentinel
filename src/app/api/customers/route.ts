import { db } from "@/db";
import { customers } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { customerFields, firstIssue, listCustomersWithStats } from "@/lib/customers";

export const dynamic = "force-dynamic";

const MAX_CUSTOMERS_PER_USER = 500;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await listCustomersWithStats(user.id);
  return Response.json({ customers: rows });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const parsed = customerFields.safeParse(body);
  if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });
  const d = parsed.data;

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(customers)
    .where(eq(customers.userId, user.id));
  if (count >= MAX_CUSTOMERS_PER_USER) {
    return Response.json({ error: `Customer limit reached (${MAX_CUSTOMERS_PER_USER}).` }, { status: 400 });
  }

  const [created] = await db
    .insert(customers)
    .values({
      userId: user.id,
      name: d.name,
      domain: d.domain ?? "",
      contactName: d.contactName ?? "",
      contactEmail: d.contactEmail ?? "",
      industry: d.industry ?? "",
      status: d.status ?? "active",
      notes: d.notes ?? "",
    })
    .returning();

  return Response.json({ customer: created }, { status: 201 });
}
