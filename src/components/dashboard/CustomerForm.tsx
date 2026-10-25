"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, UserPlus } from "lucide-react";

export type CustomerFormValues = {
  id?: number;
  name: string;
  domain: string;
  contactName: string;
  contactEmail: string;
  industry: string;
  status: string;
  notes: string;
};

const EMPTY: CustomerFormValues = {
  name: "",
  domain: "",
  contactName: "",
  contactEmail: "",
  industry: "",
  status: "active",
  notes: "",
};

const inputClass =
  "mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none";

export default function CustomerForm({ customer }: { customer?: CustomerFormValues }) {
  const router = useRouter();
  const editing = Boolean(customer?.id);
  const [values, setValues] = useState<CustomerFormValues>(customer ?? EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function set<K extends keyof CustomerFormValues>(key: K, value: CustomerFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setSaved(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setLoading(true);
    try {
      const { id: _id, ...payload } = values;
      void _id;
      const res = await fetch(editing ? `/api/customers/${customer!.id}` : "/api/customers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save the customer.");
        return;
      }
      if (editing) {
        setSaved(true);
        router.refresh();
      } else {
        router.push(`/dashboard/customers/${data.customer.id}`);
        router.refresh();
      }
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-center gap-2">
        <UserPlus className="h-5 w-5 text-emerald-400" />
        <h2 className="text-sm font-semibold text-white">{editing ? "Edit Customer" : "Add a Customer"}</h2>
      </div>

      <div>
        <label className="text-xs font-medium text-slate-400">Customer / company name</label>
        <input
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          required
          maxLength={120}
          placeholder="Acme Corp"
          className={inputClass}
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-400">Primary domain or URL</label>
        <input
          value={values.domain}
          onChange={(e) => set("domain", e.target.value)}
          maxLength={253}
          placeholder="acme.com"
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-medium text-slate-400">Contact name</label>
          <input
            value={values.contactName}
            onChange={(e) => set("contactName", e.target.value)}
            maxLength={120}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Contact email</label>
          <input
            type="email"
            value={values.contactEmail}
            onChange={(e) => set("contactEmail", e.target.value)}
            maxLength={200}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Industry</label>
          <input
            value={values.industry}
            onChange={(e) => set("industry", e.target.value)}
            maxLength={80}
            placeholder="Finance, Healthcare…"
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Status</label>
          <select value={values.status} onChange={(e) => set("status", e.target.value)} className={inputClass}>
            <option value="active">Active</option>
            <option value="prospect">Prospect</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>
      <div>
        <label className="text-xs font-medium text-slate-400">Notes</label>
        <textarea
          value={values.notes}
          onChange={(e) => set("notes", e.target.value)}
          maxLength={4000}
          rows={3}
          placeholder="Scope, authorization reference, contacts out of hours…"
          className={inputClass}
        />
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {saved && <p className="text-xs text-emerald-400">Saved.</p>}
      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Save className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
        {loading ? "Saving…" : editing ? "Save changes" : "Add customer"}
      </button>
    </form>
  );
}
