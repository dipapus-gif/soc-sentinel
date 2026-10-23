"use client";

import { useState } from "react";
import { MITRE_MATRIX, type MitreTechnique } from "@/lib/mitre";
import { X } from "lucide-react";

export default function MitreExplorer() {
  const [selected, setSelected] = useState<MitreTechnique | null>(null);

  return (
    <div className="relative">
      <div className="overflow-x-auto pb-4">
        <div className="flex min-w-max gap-3">
          {MITRE_MATRIX.map((tactic) => (
            <div key={tactic.id} className="w-56 shrink-0">
              <div className="rounded-t-lg bg-emerald-500/10 px-3 py-2">
                <p className="text-xs font-semibold text-emerald-300">{tactic.id}</p>
                <p className="text-sm font-semibold text-white">{tactic.name}</p>
              </div>
              <div className="space-y-2 rounded-b-lg border border-t-0 border-white/10 bg-white/[0.02] p-2">
                {tactic.techniques.map((tech) => (
                  <button
                    key={tech.id}
                    onClick={() => setSelected(tech)}
                    className="w-full rounded-md border border-white/5 bg-white/[0.03] px-2.5 py-2 text-left text-xs transition hover:border-emerald-500/40 hover:bg-emerald-500/5"
                  >
                    <span className="block font-mono text-[10px] text-emerald-400">{tech.id}</span>
                    <span className="block text-slate-200">{tech.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setSelected(null)}>
          <div
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0b1120] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs text-emerald-400">{selected.id}</p>
                <h3 className="text-lg font-bold text-white">{selected.name}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-500 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-300">{selected.description}</p>
            <div className="mt-4 space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-400">Detection</p>
                <p className="mt-1 text-sm text-slate-300">{selected.detection}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">Mitigation</p>
                <p className="mt-1 text-sm text-slate-300">{selected.mitigation}</p>
              </div>
            </div>
            <a
              href={`https://attack.mitre.org/techniques/${selected.id.replace(".", "/")}/`}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-block text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              View on attack.mitre.org →
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
