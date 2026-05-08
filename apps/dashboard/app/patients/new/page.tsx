import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";

async function createPatient(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("tenant_id, business_id")
    .eq("id", user.id)
    .single();

  if (!profile) return;

  const fullName = formData.get("full_name") as string;
  const phone = formData.get("phone") as string;
  const email = (formData.get("email") as string) || null;
  const birthDate = (formData.get("birth_date") as string) || null;
  const coverageId = (formData.get("coverage_id") as string) || null;
  const coverageNumber = (formData.get("coverage_number") as string) || null;
  const notes = (formData.get("notes") as string) || null;

  const { data: created, error } = await supabase
    .from("patients")
    .insert({
      tenant_id: profile.tenant_id,
      business_id: profile.business_id,
      full_name: fullName,
      phone,
      email,
      birth_date: birthDate,
      coverage_id: coverageId,
      coverage_number: coverageNumber,
      notes,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creando paciente:", error);
    return;
  }

  redirect(`/patients/${created.id}`);
}

export default async function NewPatientPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: coverages } = await supabase
    .from("coverages")
    .select("id, name")
    .eq("active", true)
    .order("name");

  return (
    <AppShell>
      <Link href="/patients" className="text-sm text-blue-600 hover:underline">
        ← Pacientes
      </Link>
      <h2 className="text-2xl font-bold mt-3 mb-6">Nuevo paciente</h2>

      <form action={createPatient} className="bg-white rounded-xl border border-gray-200 p-6 max-w-2xl space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Nombre completo *" name="full_name" required />
          <Field label="Teléfono *" name="phone" required placeholder="+5491155551234" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Email" name="email" type="email" />
          <Field label="Fecha de nacimiento" name="birth_date" type="date" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Cobertura</label>
            <select
              name="coverage_id"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— Particular —</option>
              {coverages?.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <Field label="Número de afiliado" name="coverage_number" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Notas (administrativas)</label>
          <textarea
            name="notes"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg"
          >
            Crear paciente
          </button>
          <Link
            href="/patients"
            className="px-5 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancelar
          </Link>
        </div>
      </form>
    </AppShell>
  );
}

function Field({
  label, name, type = "text", required = false, placeholder = "",
}: {
  label: string; name: string; type?: string; required?: boolean; placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <input
        type={type}
        name={name}
        required={required}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );
}
