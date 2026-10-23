import { generateCopilotReply, type CopilotMessage } from "@/lib/copilot";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages: CopilotMessage[] = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      return Response.json({ reply: "Ask me anything about SOC operations, MITRE ATT&CK, or vulnerability triage." });
    }
    const reply = await generateCopilotReply(messages, body.context);
    return Response.json({ reply });
  } catch {
    return Response.json({ reply: "Sorry, the co-pilot ran into an error processing that request." }, { status: 200 });
  }
}
