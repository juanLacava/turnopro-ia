import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";

async function confirmAction(formData: FormData) {
  "use server";
  const id = formData.get("id") as string;
  const supabase = await createClient();
  await supabase.rpc("confirm_appointment", { p_appointment_id: id });
  revalidatePath("/dashboard");
}

async function cancelAction(formData: FormData) {
  "use server";
  const id = formData.get("id") as string;
  const supabase = await createClient();
  await supabase.rpc("cancel_appointment", {
    p_appointment_id: id,
    p_reason: "Cancelado desde panel",
  });
  revalidatePath("/dashboard");
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const { data: appointments } = await supabase
    .from("appointments")
    .select(`
      id, start_time, end_time, status, modality, source,
      patient:patients(full_name, phone),
      service:services(name),
      professional:professionals(full_name)
    `)
    .gte("start_time", today.toISOString())
    .lt("start_time", tomorrow.toISOString())
    .order("start_time");

  const { count: patientCount } = await supabase
    .from("patients")
    .select("*", { count: "exact", head: true });

  const { data: businessData } = await supabase
    .from("businesses")
    .select("slug, public_booking_enabled")
    .single();

  const confirmedCount = appointments?.filter((a) => a.status === "confirmed").length ?? 0;
  const pendingCount = appointments?.filter((a) => a.status === "pending").length ?? 0;

  return (
    <AppShell>
      <h2 className="text-2xl font-bold mb-6">
        Agenda — {today.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })}
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card label="Turnos hoy" value={appointments?.length ?? 0} />
        <Card label="Confirmados" value={confirmedCount} color="text-green-600" />
        <Card label="Pendientes" value={pendingCount} color="text-yellow-600" />
        <Card label="Pacientes totales" value={patientCount ?? 0} />
      </div>

      {businessData?.slug && businessData.public_booking_enabled && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-8 flex items-center justify-between">
          <div>
            <div className="text-sm font-medium">🔗 Link público para que tus pacientes reserven solos</div>
            <code className="text-xs text-blue-700">/r/{businessData.slug}</code>
          </div>
          <a
            href={`/r/${businessData.slug}`}
            target="_blank"
            rel="noopener"
            className="text-sm bg-white border border-blue-300 hover:bg-blue-100 px-3 py-1.5 rounded-lg"
          >
            Ver página
          </a>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h3 className="font-semibold">Turnos</h3>
          <a href="/appointments/new" className="text-sm bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg">
            + Nuevo turno
          </a>
        </div>
        <div className="divide-y divide-gray-200">
          {appointments && appointments.length > 0 ? (
            appointments.map((apt: any) => (
              <div key={apt.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">
                    {new Date(apt.start_time).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
                    <span className="ml-2">{apt.patient?.full_name ?? "Sin paciente"}</span>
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
                    apt.status === "confirmed" ? "bg-green-100 text-green-700"
                    : apt.status === "cancelled" ? "bg-gray-100 text-gray-500"
                    : apt.status === "completed" ? "bg-blue-100 text-blue-700"
                    : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {apt.status}
                </span>
                {apt.status === "pending" && (
                  <form action={confirmAction}>
                    <input type="hidden" name="id" value={apt.id} />
                    <button className="text-xs px-2 py-1 bg-green-600 hover:bg-green-700 text-white rounded">
                      Confirmar
                    </button>
                  </form>
                )}
                {apt.status !== "cancelled" && apt.status !== "completed" && (
                  <form action={cancelAction}>
                    <input type="hidden" name="id" value={apt.id} />
                    <button className="text-xs px-2 py-1 bg-gray-200 hover:bg-gray-300 rounded">
                      Cancelar
                    </button>
                  </form>
                )}
              </div>
            ))
          ) : (
            <div className="px-6 py-12 text-center text-gray-500">No hay turnos para hoy.</div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Card({ label, value, color = "" }: { label: string; value: number; color?: string }) {
  return (
    <div className="bg-white rounded-xl p-5 border border-gray-200">
      <div className="text-sm text-gray-500">{label}</div>
      <div className={`text-3xl font-bold mt-1 ${color}`}>{value}</div>
    </div>
  );
}
