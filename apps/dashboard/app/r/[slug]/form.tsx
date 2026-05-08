"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

type Service = { id: string; name: string; duration_minutes: number; price: number | null; description: string | null };
type Professional = { id: string; full_name: string; specialty: string | null };
type Slot = { slot_start: string; slot_end: string };

export default function PublicBookingForm({
  slug,
  businessId,
  services,
  professionals,
}: {
  slug: string;
  businessId: string;
  services: Service[];
  professionals: Professional[];
}) {
  const supabase = createClient();

  const [step, setStep] = useState<"select" | "form" | "done">("select");
  const [serviceId, setServiceId] = useState<string>(services[0]?.id ?? "");
  const [professionalId, setProfessionalId] = useState<string>(professionals[0]?.id ?? "");
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  });

  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationData, setConfirmationData] = useState<any>(null);

  useEffect(() => {
    if (!serviceId || !professionalId || !date) return;
    setLoadingSlots(true);
    setSelectedSlot("");

    (async () => {
      const fromIso = new Date(`${date}T00:00:00-03:00`).toISOString();
      const toIso = new Date(`${date}T23:59:59-03:00`).toISOString();

      const { data, error } = await supabase.rpc("get_available_slots", {
        p_business_id: businessId,
        p_professional_id: professionalId,
        p_service_id: serviceId,
        p_from: fromIso,
        p_to: toIso,
      });

      setSlots(error ? [] : data ?? []);
      setLoadingSlots(false);
    })();
  }, [serviceId, professionalId, date, businessId, supabase]);

  const selectedService = services.find((s) => s.id === serviceId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const { data, error: rpcError } = await supabase.rpc("public_book", {
      p_slug: slug,
      p_professional_id: professionalId,
      p_service_id: serviceId,
      p_start_time: selectedSlot,
      p_patient_name: name,
      p_patient_phone: phone,
      p_patient_email: email || null,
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

    setConfirmationData({
      service: selectedService,
      slot: selectedSlot,
      name,
    });
    setStep("done");
  }

  if (step === "done") {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
        <div className="text-5xl mb-4">✅</div>
        <h3 className="text-xl font-bold">¡Turno reservado!</h3>
        <p className="text-gray-600 mt-2">
          {confirmationData.name}, te esperamos el{" "}
          <strong>
            {new Date(confirmationData.slot).toLocaleString("es-AR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </strong>{" "}
          para {confirmationData.service.name}.
        </p>
        <p className="text-sm text-gray-500 mt-4">
          Te vamos a enviar un recordatorio. Si necesitás cancelar o reprogramar, contactanos.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h3 className="font-semibold">¿Qué necesitás?</h3>

        <div>
          <label className="block text-sm font-medium mb-2">Servicio</label>
          <div className="space-y-2">
            {services.map((s) => (
              <label
                key={s.id}
                className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer ${
                  serviceId === s.id ? "border-blue-600 bg-blue-50" : "border-gray-300 hover:border-gray-400"
                }`}
              >
                <div>
                  <input
                    type="radio"
                    name="service"
                    value={s.id}
                    checked={serviceId === s.id}
                    onChange={(e) => setServiceId(e.target.value)}
                    className="sr-only"
                  />
                  <div className="font-medium">{s.name}</div>
                  {s.description && <div className="text-xs text-gray-500">{s.description}</div>}
                  <div className="text-xs text-gray-500 mt-0.5">{s.duration_minutes} minutos</div>
                </div>
                {s.price && <div className="text-sm font-semibold">${s.price.toLocaleString("es-AR")}</div>}
              </label>
            ))}
          </div>
        </div>

        {professionals.length > 1 && (
          <div>
            <label className="block text-sm font-medium mb-1">Profesional</label>
            <select
              value={professionalId}
              onChange={(e) => setProfessionalId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                  {p.specialty && ` — ${p.specialty}`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h3 className="font-semibold">¿Cuándo?</h3>

        <div>
          <label className="block text-sm font-medium mb-1">Día</label>
          <input
            type="date"
            value={date}
            min={new Date().toISOString().split("T")[0]}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">
            Horario
            {loadingSlots && <span className="text-xs text-gray-500 ml-2">(buscando...)</span>}
          </label>
          {!loadingSlots && slots.length === 0 && (
            <p className="text-sm text-gray-500 italic">No hay horarios disponibles ese día.</p>
          )}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto">
            {slots.map((s) => {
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
                  {new Date(s.slot_start).toLocaleTimeString("es-AR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {selectedSlot && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <h3 className="font-semibold">Tus datos</h3>

          <div>
            <label className="block text-sm font-medium mb-1">Nombre completo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Teléfono *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+5491155551234"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
            <p className="text-xs text-gray-500 mt-1">Te lo usamos solo para confirmarte el turno.</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Email (opcional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          {error && (
            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg disabled:opacity-50"
          >
            {submitting ? "Reservando..." : "Confirmar turno"}
          </button>
        </div>
      )}
    </form>
  );
}
