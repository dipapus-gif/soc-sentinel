import { generateCopilotReply, type CopilotMessage } from "@/lib/copilot";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_MESSAGES = 20;
const MAX_CHARS = 4000;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  // If an OpenAI key is configured every reply costs money, so cap usage per account.
  const limit = await rateLimit(`copilot:${user.id}`, 40, 60 * 60);
  if (!limit.ok) return tooManyRequests(limit, "co-pilot requests");

  try {
    const body = await req.json();
    const messages: CopilotMessage[] = (Array.isArray(body.messages) ? body.messages : [])
      .filter(
        (m: unknown): m is CopilotMessage =>
          !!m &&
          typeof m === "object" &&
          ((m as CopilotMessage).role === "user" || (m as CopilotMessage).role === "assistant") &&
          typeof (m as CopilotMessage).content === "string"
      )
      .slice(-MAX_MESSAGES)
      .map((m: CopilotMessage) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
    if (messages.length === 0) {
      return Response.json({ reply: "Ask me anything about SOC operations, MITRE ATT&CK, or vulnerability triage." });
    }
    const context =
      body.context && typeof body.context === "object"
        ? {
            incidentSummary:
              typeof body.context.incidentSummary === "string" ? body.context.incidentSummary.slice(0, MAX_CHARS) : undefined,
            scanSummary:
              typeof body.context.scanSummary === "string" ? body.context.scanSummary.slice(0, MAX_CHARS) : undefined,
          }
        : undefined;
    const reply = await generateCopilotReply(messages, context);
    return Response.json({ reply });
  } catch {
    return Response.json({ reply: "Sorry, the co-pilot ran into an error processing that request." }, { status: 200 });
  }
}
