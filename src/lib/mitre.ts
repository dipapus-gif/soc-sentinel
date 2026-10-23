// Curated subset of the MITRE ATT&CK® Enterprise matrix.
// Source taxonomy: https://attack.mitre.org (tactic/technique IDs are the
// official MITRE identifiers). Trimmed to the most common techniques SOC
// analysts triage day-to-day so the matrix stays fast and self-contained.

export type MitreTechnique = {
  id: string;
  name: string;
  description: string;
  detection: string;
  mitigation: string;
};

export type MitreTactic = {
  id: string;
  name: string;
  description: string;
  techniques: MitreTechnique[];
};

export const MITRE_MATRIX: MitreTactic[] = [
  {
    id: "TA0043",
    name: "Reconnaissance",
    description: "Adversary is trying to gather information to plan future operations.",
    techniques: [
      {
        id: "T1595",
        name: "Active Scanning",
        description: "Adversaries scan victim IP blocks and ports to gather information for targeting (e.g. nmap-style sweeps).",
        detection: "Alert on high-volume connection attempts across sequential ports/hosts from a single source.",
        mitigation: "Use firewalls/IDS to rate-limit and flag scanning behaviour; minimize exposed services.",
      },
      {
        id: "T1589",
        name: "Gather Victim Identity Information",
        description: "Collecting employee names, emails, and credentials prior to an attack (OSINT).",
        detection: "Monitor for credential stuffing / password-spray attempts following data broker leaks.",
        mitigation: "Reduce public exposure of org charts and enforce MFA.",
      },
    ],
  },
  {
    id: "TA0042",
    name: "Resource Development",
    description: "Adversary is trying to establish resources they can use to support operations.",
    techniques: [
      {
        id: "T1583",
        name: "Acquire Infrastructure",
        description: "Adversaries buy, lease or rent infrastructure (VPS, domains) for staging payloads or C2.",
        detection: "Correlate newly registered domains (NRDs) contacting your network.",
        mitigation: "Block/flag traffic to newly registered or low-reputation domains.",
      },
      {
        id: "T1588",
        name: "Obtain Capabilities",
        description: "Adversaries obtain malware, exploits, or tools rather than develop them in-house.",
        detection: "Threat intel feeds tracking malware-as-a-service / exploit kits.",
        mitigation: "Keep signatures and threat intel feeds current.",
      },
    ],
  },
  {
    id: "TA0001",
    name: "Initial Access",
    description: "Adversary is trying to get into your network.",
    techniques: [
      {
        id: "T1566",
        name: "Phishing",
        description: "Malicious emails/links/attachments used to gain a foothold.",
        detection: "Email gateway detections, user-reported phishing, suspicious OAuth consent grants.",
        mitigation: "Email filtering, attachment sandboxing, security awareness training, DMARC/DKIM/SPF.",
      },
      {
        id: "T1190",
        name: "Exploit Public-Facing Application",
        description: "Exploitation of an internet-facing app (e.g. SQL injection, RCE) to gain access.",
        detection: "WAF alerts, unexpected child processes from web server, anomalous DB queries.",
        mitigation: "Patch management, WAF, input validation / parameterized queries, regular pentesting.",
      },
      {
        id: "T1133",
        name: "External Remote Services",
        description: "Abuse of VPN, RDP, or SaaS remote access to gain initial entry.",
        detection: "Impossible travel / unusual geo logins on VPN & RDP.",
        mitigation: "MFA on all remote access, disable unused VPN/RDP accounts.",
      },
      {
        id: "T1078",
        name: "Valid Accounts",
        description: "Use of stolen/compromised legitimate credentials to access systems.",
        detection: "Impossible travel, login from new device/ASN, privilege use anomalies.",
        mitigation: "MFA, credential rotation, conditional access policies.",
      },
    ],
  },
  {
    id: "TA0002",
    name: "Execution",
    description: "Adversary is trying to run malicious code.",
    techniques: [
      {
        id: "T1059",
        name: "Command and Scripting Interpreter",
        description: "Abuse of PowerShell, bash, Python, or JavaScript to execute commands.",
        detection: "PowerShell script block logging, unusual parent-child process trees.",
        mitigation: "Constrained language mode, application allow-listing, script logging.",
      },
      {
        id: "T1203",
        name: "Exploitation for Client Execution",
        description: "Exploiting a vulnerability in client software (browser, office apps) to execute code.",
        detection: "EDR exploit-guard alerts, crash telemetry correlated with code execution.",
        mitigation: "Patch client software, enable exploit protection / ASLR / DEP.",
      },
    ],
  },
  {
    id: "TA0003",
    name: "Persistence",
    description: "Adversary is trying to maintain their foothold.",
    techniques: [
      {
        id: "T1098",
        name: "Account Manipulation",
        description: "Modifying permissions, adding keys, or creating backdoor accounts.",
        detection: "Alert on new admin accounts, added app passwords/API keys.",
        mitigation: "Periodic access reviews, just-in-time admin access.",
      },
      {
        id: "T1547",
        name: "Boot or Logon Autostart Execution",
        description: "Registry run keys, startup folders, or scheduled tasks used to persist.",
        detection: "Monitor registry run-key and startup folder modifications.",
        mitigation: "Application allow-listing, EDR autoruns monitoring.",
      },
    ],
  },
  {
    id: "TA0004",
    name: "Privilege Escalation",
    description: "Adversary is trying to gain higher-level permissions.",
    techniques: [
      {
        id: "T1068",
        name: "Exploitation for Privilege Escalation",
        description: "Exploiting OS/software vulnerabilities to gain SYSTEM/root privileges.",
        detection: "EDR kernel exploit alerts, unexpected privilege token changes.",
        mitigation: "Timely patching, least privilege, kernel exploit mitigations.",
      },
      {
        id: "T1055",
        name: "Process Injection",
        description: "Injecting code into legitimate processes to evade defenses and gain privileges.",
        detection: "Memory scanning, unusual remote thread creation (CreateRemoteThread).",
        mitigation: "EDR behavioral detection, credential guard, exploit protection.",
      },
    ],
  },
  {
    id: "TA0005",
    name: "Defense Evasion",
    description: "Adversary is trying to avoid being detected.",
    techniques: [
      {
        id: "T1070",
        name: "Indicator Removal",
        description: "Clearing event logs, deleting files, or timestomping to hide activity.",
        detection: "Alert on event log clear events (4104/1102) and log gaps.",
        mitigation: "Forward logs to a central SIEM in near real-time; protect log integrity.",
      },
      {
        id: "T1027",
        name: "Obfuscated Files or Information",
        description: "Encoding/encrypting payloads and scripts to bypass signature detection.",
        detection: "Entropy analysis, YARA rules, sandbox detonation.",
        mitigation: "Behavioral/EDR detection rather than signature-only AV.",
      },
      {
        id: "T1562",
        name: "Impair Defenses",
        description: "Disabling AV/EDR, firewall rules, or security logging.",
        detection: "Alert when security tooling services stop unexpectedly.",
        mitigation: "Tamper protection on EDR/AV, alert on service state changes.",
      },
    ],
  },
  {
    id: "TA0006",
    name: "Credential Access",
    description: "Adversary is trying to steal account names and passwords.",
    techniques: [
      {
        id: "T1110",
        name: "Brute Force",
        description: "Password spraying / brute forcing accounts (incl. against SSH, RDP, web logins).",
        detection: "Multiple failed auth attempts across accounts from one source (SIEM correlation rule).",
        mitigation: "Account lockout thresholds, MFA, CAPTCHA, rate limiting.",
      },
      {
        id: "T1003",
        name: "OS Credential Dumping",
        description: "Dumping LSASS, SAM, or /etc/shadow to harvest credentials.",
        detection: "EDR alerts on LSASS access (e.g. Mimikatz patterns).",
        mitigation: "Credential Guard, restrict debug privileges, LSA protection.",
      },
      {
        id: "T1552",
        name: "Unsecured Credentials",
        description: "Credentials found in files, config, env vars, source code, or SQL injection extracting DB creds.",
        detection: "Secret-scanning in repos, DLP for credential patterns.",
        mitigation: "Secrets management (vault), never hardcode credentials, parameterized SQL queries.",
      },
    ],
  },
  {
    id: "TA0007",
    name: "Discovery",
    description: "Adversary is trying to figure out your environment.",
    techniques: [
      {
        id: "T1046",
        name: "Network Service Discovery",
        description: "Internal nmap-style scanning to enumerate live hosts and services post-compromise.",
        detection: "Internal IDS alerts on east-west port scanning behaviour.",
        mitigation: "Network segmentation, internal firewalls, deception/honeypots.",
      },
      {
        id: "T1087",
        name: "Account Discovery",
        description: "Enumerating local/domain accounts (e.g. via net user, LDAP queries).",
        detection: "Unusual volume of LDAP/AD queries from a single host.",
        mitigation: "Limit directory enumeration permissions, deploy honey accounts.",
      },
    ],
  },
  {
    id: "TA0008",
    name: "Lateral Movement",
    description: "Adversary is trying to move through your environment.",
    techniques: [
      {
        id: "T1021",
        name: "Remote Services",
        description: "Using RDP, SSH, SMB, or WinRM to move between systems with valid/stolen credentials.",
        detection: "Unusual RDP/SMB session graphs, logons at odd hours between unrelated hosts.",
        mitigation: "Network segmentation, restrict admin shares, Just-In-Time access.",
      },
      {
        id: "T1570",
        name: "Lateral Tool Transfer",
        description: "Copying attacker tools across systems via SMB shares or admin tools.",
        detection: "File writes of known offensive tools (psexec, mimikatz) to admin shares.",
        mitigation: "Disable unused admin shares, application allow-listing.",
      },
    ],
  },
  {
    id: "TA0009",
    name: "Collection",
    description: "Adversary is trying to gather data of interest.",
    techniques: [
      {
        id: "T1119",
        name: "Automated Collection",
        description: "Scripts that automatically harvest files, emails, or DB records.",
        detection: "Unusual mass file read/access patterns on file shares or databases.",
        mitigation: "DLP, anomaly-based UEBA, database activity monitoring.",
      },
      {
        id: "T1114",
        name: "Email Collection",
        description: "Harvesting mailbox content via forwarding rules or direct access (e.g. after BEC).",
        detection: "Alert on newly created mail forwarding rules to external domains.",
        mitigation: "Restrict auto-forwarding, review mailbox rule changes.",
      },
    ],
  },
  {
    id: "TA0011",
    name: "Command and Control",
    description: "Adversary is trying to communicate with compromised systems to control them.",
    techniques: [
      {
        id: "T1071",
        name: "Application Layer Protocol",
        description: "Using HTTP(S)/DNS to blend C2 traffic with normal traffic.",
        detection: "Beaconing detection (regular interval callbacks), JA3/TLS fingerprinting, DNS tunneling detection.",
        mitigation: "Egress filtering, TLS inspection, DNS security controls.",
      },
      {
        id: "T1105",
        name: "Ingress Tool Transfer",
        description: "Downloading additional tools/payloads onto a compromised host.",
        detection: "EDR alerts on unexpected downloads via certutil, curl, PowerShell.",
        mitigation: "Application allow-listing, egress proxy filtering.",
      },
    ],
  },
  {
    id: "TA0010",
    name: "Exfiltration",
    description: "Adversary is trying to steal data.",
    techniques: [
      {
        id: "T1041",
        name: "Exfiltration Over C2 Channel",
        description: "Stealing data over the existing command and control channel.",
        detection: "Large outbound data transfer anomalies correlated with known C2 beacons.",
        mitigation: "DLP, egress monitoring, bandwidth anomaly alerts.",
      },
      {
        id: "T1567",
        name: "Exfiltration Over Web Service",
        description: "Using cloud storage (e.g. Dropbox, Mega, Telegram) to exfiltrate data.",
        detection: "Alert on uploads to unsanctioned cloud storage domains.",
        mitigation: "CASB / web proxy category blocking, DLP policies.",
      },
    ],
  },
  {
    id: "TA0040",
    name: "Impact",
    description: "Adversary is trying to manipulate, interrupt, or destroy systems and data.",
    techniques: [
      {
        id: "T1486",
        name: "Data Encrypted for Impact",
        description: "Ransomware encrypting files/systems for extortion.",
        detection: "Mass file modification/rename rate anomaly, shadow copy deletion (vssadmin).",
        mitigation: "Offline/immutable backups, EDR ransomware canaries, least privilege.",
      },
      {
        id: "T1498",
        name: "Network Denial of Service",
        description: "Volumetric or protocol DDoS attacks against availability.",
        detection: "NetFlow anomaly detection, sudden traffic spikes to a single destination.",
        mitigation: "DDoS scrubbing/CDN, rate limiting, anycast.",
      },
    ],
  },
];

export const ALL_TECHNIQUES: MitreTechnique[] = MITRE_MATRIX.flatMap((t) => t.techniques);

export function findTechnique(id: string): MitreTechnique | undefined {
  return ALL_TECHNIQUES.find((t) => t.id.toLowerCase() === id.toLowerCase());
}
