import { createClient } from "@/lib/supabase/server";

export type Slot = { slot_start: string; slot_end: string };

export async function getAvailableSlots(opts: {
  businessId: string;
  professionalId: string;
  serviceId: string;
  fromIso: string;
  toIso: string;
}): Promise<Slot[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_business_id: opts.businessId,
    p_professional_id: opts.professionalId,
    p_service_id: opts.serviceId,
    p_from: opts.fromIso,
    p_to: opts.toIso,
  });
  if (error) throw error;
  return data ?? [];
}

export async function reserveAppointment(opts: {
  tenantId: string;
  businessId: string;
  patientId: string;
  professionalId: string;
  serviceId: string;
  startTimeIso: string;
  source?: string;
  notes?: string;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reserve_appointment", {
    p_tenant_id: opts.tenantId,
    p_business_id: opts.businessId,
    p_patient_id: opts.patientId,
    p_professional_id: opts.professionalId,
    p_service_id: opts.serviceId,
    p_start_time: opts.startTimeIso,
    p_source: opts.source ?? "simulated_chat",
    p_notes: opts.notes,
  });
  if (error) throw error;
  return data?.[0];
}

export async function findOrCreatePatient(opts: {
  tenantId: string;
  businessId: string;
  fullName: string;
  phone: string;
}) {
  const supabase = await createClient();

  // Buscar por telefono dentro del business
  const { data: existing } = await supabase
    .from("patients")
    .select("*")
    .eq("business_id", opts.businessId)
    .eq("phone", opts.phone)
    .single();

  if (existing) return existing;

  const { data: created, error } = await supabase
    .from("patients")
    .insert({
      tenant_id: opts.tenantId,
      business_id: opts.businessId,
      full_name: opts.fullName,
      phone: opts.phone,
    })
    .select()
    .single();

  if (error) throw error;
  return created;
}
