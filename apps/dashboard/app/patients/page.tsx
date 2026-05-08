import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let q = supabase
    .from("patients")
    .select(`
      id, full_name, phone, email, status, created_at,
      coverage:coverages(name)
    `)
    .order("created_at", { ascending: false });

  if (query) {
    q = q.or(`full_name.ilike.%${query}%,phone.ilike.%${query}%,email.ilike.%${query}%`);
  }

  const { data: patients } = await q;

  // Para cada paciente, contar turnos
  const patientIds = patients?.map((p) => p.id) ?? [];
  const { data: aptCounts } = patientIds.length
    ? await supabase
        .from("appointments")
        .select("patient_id, status")
        .in("patient_id", patientIds)
    : { data: [] };

  const counts: Record<string, { total: number; confirmed: number; cancelled: number }> = {};
  for (const a of aptCounts ?? []) {
    if (!counts[a.patient_id]) counts[a.patient_id] = { total: 0, confirmed: 0, cancelled: 0 };
    counts[a.patient_id].total++;
    if (a.status === "confirmed" || a.status === "completed") counts[a.patient_id].confirmed++;
    if (a.status === "cancelled" || a.status === "no_show") counts[a.patient_id].cancelled++;
  }

  return (
    <AppShell>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Pacientes</h2>
        <Link
          href="/patients/new"
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm"
        >
          + Nuevo paciente
        </Link>
      </div>

      <form className="mb-6">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Buscar por nombre, telefono o email..."
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </form>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {patients && patients.length > 0 ? (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr className="text-left text-xs uppercase text-gray-500 tracking-wider">
                <th className="px-6 py-3">Nombre</th>
                <th className="px-6 py-3">Teléfono</th>
                <th className="px-6 py-3">Cobertura</th>
                <th className="px-6 py-3 text-center">Turnos</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {patients.map((p: any) => {
                const c = counts[p.id] ?? { total: 0, confirmed: 0, cancelled: 0 };
                return (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-medium">{p.full_name}</div>
                      {p.email && <div className="text-xs text-gray-500">{p.email}</div>}
                    </td>
                    <td className="px-6 py-4 text-sm">{p.phone}</td>
                    <td className="px-6 py-4 text-sm">{p.coverage?.name ?? "—"}</td>
                    <td className="px-6 py-4 text-sm text-center">
                      <span className="inline-flex gap-2">
                        <span title="Total">{c.total}</span>
                        {c.cancelled > 0 && (
                          <span className="text-red-500" title="Cancelados">({c.cancelled} cancel)</span>
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/patients/${p.id}`}
                        className="text-blue-600 hover:underline text-sm"
                      >
                        Ver
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="px-6 py-12 text-center text-gray-500">
            {query ? `No hay pacientes que coincidan con "${query}"` : "Aún no hay pacientes."}
          </div>
        )}
      </div>

      <p className="text-xs text-gray-500 mt-4">
        {patients?.length ?? 0} paciente{patients?.length === 1 ? "" : "s"}
        {query && ` (filtrados)`}
      </p>
    </AppShell>
  );
}
