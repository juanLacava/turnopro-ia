import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";
import NewAppointmentForm from "./form";

export default async function NewAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ patient?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [
    { data: patients },
    { data: services },
    { data: professionals },
  ] = await Promise.all([
    supabase.from("patients").select("id, full_name, phone").order("full_name"),
    supabase.from("services").select("id, name, duration_minutes, price").eq("active", true),
    supabase.from("professionals").select("id, full_name, specialty").eq("active", true),
  ]);

  return (
    <AppShell>
      <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">
        ← Agenda
      </Link>
      <h2 className="text-2xl font-bold mt-3 mb-6">Nuevo turno</h2>

      <NewAppointmentForm
        patients={patients ?? []}
        services={services ?? []}
        professionals={professionals ?? []}
        defaultPatientId={params.patient}
      />
    </AppShell>
  );
}
