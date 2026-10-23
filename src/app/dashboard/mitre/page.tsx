import MitreExplorer from "./MitreExplorer";
import { ALL_TECHNIQUES, MITRE_MATRIX } from "@/lib/mitre";

export default function MitrePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">MITRE ATT&CK® Matrix</h1>
        <p className="mt-1 text-sm text-slate-400">
          {MITRE_MATRIX.length} tactics · {ALL_TECHNIQUES.length} techniques. Click any technique for detection &amp; mitigation guidance.
        </p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <MitreExplorer />
      </div>
    </div>
  );
}
