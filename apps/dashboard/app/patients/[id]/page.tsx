import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase
    .from("patients")
    .select(`
      id, full_name, phone, email, birth_date, notes, status, created_at,
      coverage:coverages(name),
      coverage_number
    `)
    .eq("id", id)
    .single();

  if (!patient) notFound();

  const { data: appointments } = await supabase
    .from("appointments")
    .select(`
      id, start_time, end_time, status, source, notes,
      service:services(name),
      professional:professionals(full_name)
    `)
    .eq("patient_id", id)
    .order("start_time", { ascending: false });

  const upcoming = appointments?.filter((a) => new Date(a.start_time) >= new Date()) ?? [];
  const past = appointments?.filter((a) => new Date(a.start_time) < new Date()) ?? [];

  return (
    <AppShell>
      <Link href="/patients" className="text-sm text-blue-600 hover:underline">
        ← Pacientes
      </Link>

      <div className="mt-3 mb-6 flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">{patient.full_name}</h2>
          <p className="text-gray-500">{patient.phone}</p>
        </div>
        <Link
          href={`/appointments/new?patient=${patient.id}`}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm"
        >
          + Nuevo turno
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <Info label="Email" value={patient.email ?? "—"} />
        <Info
          label="Cobertura"
          value={
            patient.coverage
              ? `${(patient.coverage as any).name}${patient.coverage_number ? ` · ${patient.coverage_number}` : ""}`
              : "Particular"
          }
        />
        <Info
          label="Fecha de nacimiento"
          value={patient.birth_date ? new Date(patient.birth_date).toLocaleDateString("es-AR") : "—"}
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold">Próximos turnos ({upcoming.length})</h3>
        </div>
        <div className="divide-y divide-gray-200">
          {upcoming.length > 0 ? (
            upcoming.map((a: any) => <AptRow key={a.id} apt={a} />)
          ) : (
            <div className="px-6 py-8 text-center text-gray-500">Sin turnos próximos.</div>
          )}
        </div>
      </div>

      {past.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 mt-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-700">Histórico ({past.length})</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {past.slice(0, 20).map((a: any) => <AptRow key={a.id} apt={a} />)}
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl p-4 border border-gray-200">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="font-medium mt-1">{value}</div>
    </div>
  );
}

function AptRow({ apt }: { apt: any }) {
  return (
    <div className="px-6 py-3 flex items-center justify-between">
      <div>
        <div className="font-medium">
          {new Date(apt.start_time).toLocaleString("es-AR", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
        <div className="text-sm text-gray-500">
          {apt.service?.name} · {apt.professional?.full_name}
          {apt.source !== "manual" && (
            <span className="ml-2 text-blue-500">via {apt.source}</span>
          )}
        </div>
      </div>
      <span
        className={`text-xs px-2 py-1 rounded-full ${
          apt.status === "confirmed" || apt.status === "completed" ? "bg-green-100 text-green-700"
          : apt.status === "cancelled" || apt.status === "no_show" ? "bg-gray-100 text-gray-500"
          : "bg-yellow-100 text-yellow-700"
        }`}
      >
        {apt.status}
      </span>
    </div>
  );
}
