"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Patient = { id: string; full_name: string; phone: string };
type Service = { id: string; name: string; duration_minutes: number; price: number | null };
type Professional = { id: string; full_name: string; specialty: string | null };

export default function NewAppointmentForm({
  patients,
  services,
  professionals,
  defaultPatientId,
}: {
  patients: Patient[];
  services: Service[];
  professionals: Professional[];
  defaultPatientId?: string;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [patientId, setPatientId] = useState(defaultPatientId ?? "");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [professionalId, setProfessionalId] = useState(professionals[0]?.id ?? "");
  const [date, setDate] = useState(() => {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    return t.toISOString().split("T")[0];
  });

  const [slots, setSlots] = useState<{ slot_start: string; slot_end: string }[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cargar slots cuando cambia profesional/servicio/fecha
  useEffect(() => {
    if (!serviceId || !professionalId || !date) return;

    setLoadingSlots(true);
    setSelectedSlot("");

    (async () => {
      const businessQuery = await supabase.from("businesses").select("id").limit(1).single();
      if (!businessQuery.data) { setLoadingSlots(false); return; }

      const fromIso = new Date(`${date}T00:00:00-03:00`).toISOString();
      const toIso = new Date(`${date}T23:59:59-03:00`).toISOString();

      const { data, error } = await supabase.rpc("get_available_slots", {
        p_business_id: businessQuery.data.id,
        p_professional_id: professionalId,
        p_service_id: serviceId,
        p_from: fromIso,
        p_to: toIso,
      });

      if (error) {
        console.error(error);
        setSlots([]);
      } else {
        setSlots(data ?? []);
      }
      setLoadingSlots(false);
    })();
  }, [serviceId, professionalId, date, supabase]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patientId || !serviceId || !professionalId || !selectedSlot) {
      setError("Completá todos los campos");
      return;
    }

    setSubmitting(true);
    setError(null);

    const businessQuery = await supabase.from("businesses").select("id, tenant_id:id").limit(1).single();
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("tenant_id, business_id")
      .single();

    if (!profile) {
      setError("Sin permisos");
      setSubmitting(false);
      return;
    }

    const { data, error: rpcError } = await supabase.rpc("reserve_appointment", {
      p_tenant_id: profile.tenant_id,
      p_business_id: profile.business_id,
      p_patient_id: patientId,
      p_professional_id: professionalId,
      p_service_id: serviceId,
      p_start_time: selectedSlot,
      p_source: "manual",
    });

    if (rpcError) {
      setError(rpcError.message);
      setSubmitting(false);
      return;
    }

    const result = data?.[0];
    if (!result?.success) {
      setError(result?.error_message ?? "No se pudo reservar");
      setSubmitting(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 max-w-3xl space-y-5">
      <div>
        <label className="block text-sm font-medium mb-1">Paciente *</label>
        <select
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">— Seleccionar paciente —</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name} — {p.phone}
            </option>
          ))}
        </select>
        <a href="/patients/new" className="text-xs text-blue-600 hover:underline mt-1 inline-block">
          + Crear paciente nuevo
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Servicio *</label>
          <select
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.duration_minutes} min){s.price ? ` — $${s.price}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Profesional *</label>
          <select
            value={professionalId}
            onChange={(e) => setProfessionalId(e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Fecha *</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
          className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">
          Horario disponible *
          {loadingSlots && <span className="text-xs text-gray-500 ml-2">(buscando...)</span>}
        </label>

        {!loadingSlots && slots.length === 0 && (
          <p className="text-sm text-gray-500 italic">
            No hay horarios disponibles ese día. Probá otro día o profesional.
          </p>
        )}

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-64 overflow-y-auto">
          {slots.map((s) => {
            const time = new Date(s.slot_start).toLocaleTimeString("es-AR", {
              hour: "2-digit",
              minute: "2-digit",
            });
            const isSelected = selectedSlot === s.slot_start;
            return (
              <button
                type="button"
                key={s.slot_start}
                onClick={() => setSelectedSlot(s.slot_start)}
                className={`px-3 py-2 text-sm rounded-lg border transition ${
                  isSelected
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white border-gray-300 hover:border-blue-500"
                }`}
              >
                {time}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
          {error}
        </div>
      )}

      <div className="flex gap-3 pt-4">
        <button
          type="submit"
          disabled={submitting || !selectedSlot}
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg disabled:opacity-50"
        >
          {submitting ? "Reservando..." : "Reservar turno"}
        </button>
        <a href="/dashboard" className="px-5 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
          Cancelar
        </a>
      </div>
    </form>
  );
}
