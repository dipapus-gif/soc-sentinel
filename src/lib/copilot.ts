import { ALL_TECHNIQUES, findTechnique } from "./mitre";
import { PLAYBOOKS } from "./pentestPlaybooks";

export type CopilotMessage = { role: "user" | "assistant"; content: string };

// ---------------------------------------------------------------------------
// AI SOC Co-Pilot
// If OPENAI_API_KEY is configured in the environment we use it for richer,
// general-purpose answers (with a SOC-analyst system prompt). Otherwise we
// fall back to a deterministic, knowledge-grounded assistant built from the
// MITRE ATT&CK matrix and pentest playbooks bundled in this app, so the
// co-pilot always works out of the box with zero configuration.
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are "Sentinel", an AI SOC co-pilot embedded in a security operations platform.
You help security analysts triage alerts, map activity to MITRE ATT&CK techniques, draft incident reports,
explain vulnerabilities, and outline authorized penetration-testing / bug-bounty methodology.
You NEVER provide step-by-step instructions to attack systems the user does not own or have explicit
authorization to test, you refuse requests for malware/exploit code meant for unauthorized use, and you
always favor responsible-disclosure and defensive best practice. Keep answers concise, use bullet points,
and reference MITRE ATT&CK IDs (e.g. T1566) or OWASP categories when relevant.`;

export async function generateCopilotReply(
  history: CopilotMessage[],
  context?: { incidentSummary?: string; scanSummary?: string }
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const reply = await callOpenAI(apiKey, history, context);
      if (reply) return reply;
    } catch {
      // fall through to local engine
    }
  }
  return localCopilotEngine(history, context);
}

async function callOpenAI(
  apiKey: string,
  history: CopilotMessage[],
  context?: { incidentSummary?: string; scanSummary?: string }
): Promise<string | null> {
  const contextBlock = context
    ? `Context:\n${context.incidentSummary ? `Incident: ${context.incidentSummary}\n` : ""}${
        context.scanSummary ? `Scan: ${context.scanSummary}\n` : ""
      }`
    : "";

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT + (contextBlock ? `\n\n${contextBlock}` : "") },
        ...history.map((m) => ({ role: m.role, content: m.content })),
      ],
      temperature: 0.3,
      max_tokens: 700,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? null;
}

// ---------------------------------------------------------------------------
// Local deterministic knowledge engine (zero-config fallback)
// ---------------------------------------------------------------------------
function localCopilotEngine(history: CopilotMessage[], context?: { incidentSummary?: string; scanSummary?: string }): string {
  const last = history[history.length - 1]?.content?.toLowerCase().trim() ?? "";

  if (!last) {
    return "Hi, I'm Sentinel, your SOC AI co-pilot. Ask me to map an alert to MITRE ATT&CK, explain a vulnerability, draft incident notes, or suggest a pentest methodology (e.g. \"how do I test for SQL injection\").";
  }

  // MITRE technique lookup, e.g. "T1566" or "what is T1110"
  const techniqueMatch = last.match(/t\d{4}(\.\d{3})?/i);
  if (techniqueMatch) {
    const tech = findTechnique(techniqueMatch[0]);
    if (tech) {
      return [
        `**${tech.id} — ${tech.name}**`,
        tech.description,
        ``,
        `*Detection:* ${tech.detection}`,
        `*Mitigation:* ${tech.mitigation}`,
      ].join("\n");
    }
  }

  // Keyword search across MITRE techniques
  const mitreHit = ALL_TECHNIQUES.find((t) => last.includes(t.name.toLowerCase()));
  if (mitreHit) {
    return `**${mitreHit.id} — ${mitreHit.name}**\n${mitreHit.description}\n\n*Detection:* ${mitreHit.detection}\n*Mitigation:* ${mitreHit.mitigation}`;
  }

  // Pentest / bug bounty playbook keywords
  const playbookHit = PLAYBOOKS.find((p) => last.includes(p.id) || last.includes(p.title.toLowerCase().split(" ")[0]));
  if (playbookHit || /sql ?injection|sqli/.test(last)) {
    const pb = playbookHit ?? PLAYBOOKS.find((p) => p.id === "sqli")!;
    return [
      `**${pb.title}** (${pb.owaspCategory}, potential severity: ${pb.severityPotential})`,
      pb.summary,
      ``,
      ...pb.steps.map((s, i) => `${i + 1}. **${s.title}** — ${s.description} _(tools: ${s.tools.join(", ")})_`),
      ``,
      "⚠️ Only test systems you own or have explicit written authorization to assess.",
    ].join("\n");
  }

  if (/xss|cross.?site.?script/.test(last)) {
    const pb = PLAYBOOKS.find((p) => p.id === "xss")!;
    return [`**${pb.title}**`, pb.summary, ...pb.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.description}`)].join("\n");
  }

  if (/ransomware|encrypt.*impact/.test(last)) {
    return "Ransomware activity typically maps to **T1486 (Data Encrypted for Impact)**. Immediate actions:\n- Isolate affected hosts from the network (don't power off — preserve memory for forensics)\n- Identify patient zero and initial access vector (often T1566 Phishing or T1133 External Remote Services)\n- Check for shadow copy deletion (vssadmin) and disabled security tools (T1562)\n- Restore from offline/immutable backups\n- Notify stakeholders & legal/compliance; consider law enforcement engagement\n- Rotate all credentials that touched affected systems";
  }

  if (/phishing/.test(last)) {
    return "Phishing maps to **T1566 (Initial Access)**. Triage checklist:\n- Pull the email headers (SPF/DKIM/DMARC results, originating IP)\n- Check if any users clicked/entered credentials — force password reset + MFA re-registration if so\n- Detonate attachments/links in a sandbox\n- Block sender domain/IP and URL at the email gateway & proxy\n- Search mailbox logs for other recipients of the same message\n- Add IOCs (sender, domain, hash) to your threat intel feed";
  }

  if (/brute ?force|password spray/.test(last)) {
    return "Brute force / password spraying maps to **T1110 (Credential Access)**. Response steps:\n- Identify source IP(s) and targeted accounts from auth logs\n- Check for any successful logins mixed into the failed attempts (impossible travel / new device)\n- Enforce account lockout + MFA, block offending IP/ASN at the edge\n- Rotate credentials for any account with a suspicious success event";
  }

  if (/siem|splunk|wazuh/.test(last)) {
    return "For SIEM integration:\n- **Splunk**: use the HTTP Event Collector (HEC) token + your Splunk base URL in the SIEM Integrations page. I can help you draft an SPL search, e.g. `index=main sourcetype=auth action=failure | stats count by src_ip | where count > 20`.\n- **Wazuh**: connect via the Wazuh Indexer/API REST endpoint and API credentials. Ask me to help build a detection rule or a KQL/Lucene query against your indices.\nOnce connected, synced alerts will appear in the SIEM Alerts table and can be escalated into an Incident with one click.";
  }

  if (/incident report|write.*report|summarize.*incident/.test(last) || context?.incidentSummary) {
    return [
      "Here's a structured incident report outline you can fill in:",
      "**1. Executive Summary** — what happened, impact, current status.",
      "**2. Timeline** — key timestamps (detection, containment, eradication).",
      "**3. Root Cause / Initial Access Vector** — map to MITRE ATT&CK (e.g. T1566, T1190).",
      "**4. Affected Systems/Data**",
      "**5. Response Actions Taken**",
      "**6. Indicators of Compromise (IOCs)**",
      "**7. Recommendations** — detective & preventive controls to avoid recurrence.",
      context?.incidentSummary ? `\nBased on your incident: ${context.incidentSummary}` : "",
    ].join("\n");
  }

  if (/scan|vulnerab|nmap|port/.test(last)) {
    return "Use the **Vulnerability Scanner** module to run a safe TCP connect scan of common ports plus HTTP security-header, TLS, DNS (SPF/DMARC) and exposed-sensitive-file checks against a domain or IP you're authorized to test. I can help interpret the results — paste a scan summary here and I'll explain the risk and suggested remediation.";
  }

  if (/hello|hi there|^hi$|hey/.test(last)) {
    return "Hello! I'm Sentinel. I can help you: map alerts to MITRE ATT&CK, triage incidents, interpret scan results, plan authorized pentest/bug-bounty methodology, or write SIEM detection queries. What are you working on?";
  }

  return [
    "I can help with:",
    "- Mapping an alert/behavior to a **MITRE ATT&CK** technique (try \"what is T1566\" or \"explain ransomware\")",
    "- Explaining a vulnerability and remediation (e.g. \"how do I test for SQL injection\", \"explain SSRF\")",
    "- Drafting an **incident report** outline",
    "- Writing **Splunk/Wazuh** queries for detection",
    "- Interpreting your **vulnerability scan** results",
    "",
    "Tip: set an `OPENAI_API_KEY` environment variable to upgrade me to a full LLM for open-ended questions.",
  ].join("\n");
}
