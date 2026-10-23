import NewIncidentForm from "@/components/dashboard/NewIncidentForm";

export default function NewIncidentPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">New Incident Report</h1>
        <p className="mt-1 text-sm text-slate-400">Document a new security incident for investigation and tracking.</p>
      </div>
      <NewIncidentForm />
    </div>
  );
}
