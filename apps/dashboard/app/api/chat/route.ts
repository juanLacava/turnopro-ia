import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { classifyMessage, generateReply } from "@/lib/ai/groq";
import {
  findOrCreatePatient,
  getAvailableSlots,
  reserveAppointment,
} from "@/lib/scheduling/availability";

type Message = { role: "user" | "assistant"; content: string };

const TZ = "America/Argentina/Buenos_Aires";

function normalizeDate(input: string | null | undefined): string | null {
  if (!input) return null;
  // Si ya es YYYY-MM-DD, devolverlo
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  // Mapear palabras comunes
  const lower = input.toLowerCase().trim();
  const today = new Date();
  if (lower === "hoy") return today.toISOString().split("T")[0];
  if (lower === "manana" || lower === "mañana") {
    const t = new Date(today); t.setDate(t.getDate() + 1);
    return t.toISOString().split("T")[0];
  }
  // Intentar parsear como fecha
  const d = new Date(input);
  if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
  return null;
}

function isoFromLocalDate(dateStr: string, timeStr = "08:00"): string | null {
  const d = new Date(`${dateStr}T${timeStr}:00-03:00`);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatSlotShort(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export async function POST(req: Request) {
  try {
  const { message, history = [] } = (await req.json()) as {
    message: string;
    history: Message[];
  };

  if (!message?.trim()) {
    return NextResponse.json({ error: "Mensaje vacio" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("tenant_id, business_id")
    .eq("id", user.id)
    .single();

  if (!profile?.business_id) {
    return NextResponse.json({ error: "Sin consultorio" }, { status: 400 });
  }

  // Cargar contexto real del consultorio (precios, servicios, profesional)
  const { data: business } = await supabase
    .from("businesses")
    .select("name, address, timezone")
    .eq("id", profile.business_id)
    .single();

  const { data: services } = await supabase
    .from("services")
    .select("id, name, duration_minutes, price, is_urgency")
    .eq("business_id", profile.business_id)
    .eq("active", true);

  const { data: professionals } = await supabase
    .from("professionals")
    .select("id, full_name, specialty")
    .eq("business_id", profile.business_id)
    .eq("active", true);

  const professional = professionals?.[0];

  // 1. Clasificar
  const classification = await classifyMessage(message, history);

  // 2. Urgencia / handoff
  if (
    classification.risk_level === "high" ||
    classification.intent === "urgencia"
  ) {
    return NextResponse.json({
      reply:
        "Detecte que tu situacion puede ser urgente. Te derivo con el consultorio para que te respondan lo antes posible. Si es muy grave, comunicate por telefono al consultorio directamente.",
      classification,
      action: { type: "handoff" },
    });
  }

  // 3. Detectar confirmacion sobre un slot ya propuesto
  const lower = message.trim().toLowerCase();
  const confirmRegex = /^(si|sí|dale|listo|perfecto|confirmo|confirma|confirmalo|confirmamelo|confirmar|ok|okey|claro|bueno|va|genial)\b/i;
  const isConfirmation =
    confirmRegex.test(lower) ||
    classification.intent === "confirmar_turno";

  // Buscar el ultimo turno propuesto en el historial
  let proposedAction: any = null;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.role === "assistant") {
      const match = m.content.match(/__PROPUESTA__(\{[\s\S]*?\})__/);
      if (match) {
        try {
          proposedAction = JSON.parse(match[1]);
          break;
        } catch {}
      }
    }
  }

  // Si hay confirmacion + propuesta valida -> reservar
  if (isConfirmation && proposedAction?.slot_iso && proposedAction?.patient_name && proposedAction?.phone) {
    try {
      const patient = await findOrCreatePatient({
        tenantId: profile.tenant_id,
        businessId: profile.business_id,
        fullName: proposedAction.patient_name,
        phone: proposedAction.phone,
      });

      const result = await reserveAppointment({
        tenantId: profile.tenant_id,
        businessId: profile.business_id,
        patientId: patient.id,
        professionalId: professional!.id,
        serviceId: proposedAction.service_id,
        startTimeIso: proposedAction.slot_iso,
        source: "simulated_chat",
      });

      if (result?.success) {
        return NextResponse.json({
          reply: `Listo ${proposedAction.patient_name}! Tu turno para ${proposedAction.service_name} quedo reservado para el ${formatSlotShort(proposedAction.slot_iso)}. Te vamos a enviar un recordatorio. Cualquier cosa avisame.`,
          classification,
          action: { type: "reserved", appointment_id: result.appointment_id },
        });
      } else {
        return NextResponse.json({
          reply: `Disculpa, no pude reservar el turno: ${result?.error_message ?? "el horario ya no esta disponible"}. ¿Probamos con otro horario?`,
          classification,
          action: { type: "reserve_failed", error: result?.error_code },
        });
      }
    } catch (e: any) {
      return NextResponse.json({
        reply: `Hubo un error tecnico al reservar: ${e.message}. Intentalo de nuevo en un momento.`,
        classification,
        action: { type: "error" },
      });
    }
  }

  // 4. Si pide turno con datos suficientes -> buscar slot y proponerlo
  let actionData: any = null;
  let proposalToken = "";

  if (
    classification.intent === "pedir_turno" &&
    classification.extracted.preferred_date
  ) {
    const serviceName = (classification.extracted.service ?? "consulta").toLowerCase();
    const matchedService =
      services?.find((s) => s.name.toLowerCase() === serviceName) ?? services?.[0];

    const dateStr = normalizeDate(classification.extracted.preferred_date);

    if (matchedService && professional && dateStr) {
      const fromIso = isoFromLocalDate(dateStr, "08:00");
      const toIso = isoFromLocalDate(dateStr, "21:00");

      if (!fromIso || !toIso) {
        // Fecha invalida, no buscar slots
        actionData = { type: "invalid_date", raw: classification.extracted.preferred_date };
      } else {

      const slots = await getAvailableSlots({
        businessId: profile.business_id,
        professionalId: professional.id,
        serviceId: matchedService.id,
        fromIso,
        toIso,
      });

      let chosenSlot = slots[0];
      if (classification.extracted.preferred_time && slots.length > 0) {
        const targetHour = parseInt(
          classification.extracted.preferred_time.split(":")[0],
          10
        );
        const exact = slots.find(
          (s) => new Date(s.slot_start).getHours() === targetHour
        );
        if (exact) chosenSlot = exact;
      }

      actionData = {
        type: "slot_offered",
        slots: slots.slice(0, 5).map((s) => formatSlotShort(s.slot_start)),
        suggested: chosenSlot ? formatSlotShort(chosenSlot.slot_start) : null,
        service_name: matchedService.name,
      };

      // Token interno para que la IA pueda confirmar despues
      if (
        chosenSlot &&
        classification.extracted.patient_name &&
        classification.extracted.phone
      ) {
        proposalToken = `__PROPUESTA__${JSON.stringify({
          slot_iso: chosenSlot.slot_start,
          service_id: matchedService.id,
          service_name: matchedService.name,
          patient_name: classification.extracted.patient_name,
          phone: classification.extracted.phone,
        })}__`;
      }
      } // cierra else (fechas validas)
    }
  }

  // 5. Construir contexto real para la IA (precios, servicios, slot propuesto)
  const servicesContext = services
    ?.map((s) => `- ${s.name}: ${s.duration_minutes} min, $${s.price ?? "consultar"}`)
    .join("\n");

  let contextNotes = `Consultorio: ${business?.name}.
Direccion: ${business?.address}.
Profesional: ${professional?.full_name} (${professional?.specialty}).

Servicios y precios reales (NUNCA inventes otros):
${servicesContext}

Horarios: Lun-Vie 9-13 y 15-20.`;

  if (actionData?.suggested) {
    contextNotes += `\n\nIMPORTANTE: hay un slot disponible: ${actionData.suggested} para ${actionData.service_name}.
Si tenes nombre y telefono del paciente, propone ese horario y pedi confirmacion ("¿confirmas?"). Si falta nombre o telefono, pedilo primero.`;
  } else if (actionData?.slots?.length) {
    contextNotes += `\n\nSlots disponibles ese dia: ${actionData.slots.join(" / ")}.`;
  }

  const reply = await generateReply(message, history, contextNotes);

  // Inyectar token oculto para detectar confirmacion despues
  const finalReply = proposalToken ? `${reply}\n\n${proposalToken}` : reply;

  return NextResponse.json({
    reply: finalReply,
    classification,
    action: actionData,
  });
  } catch (e: any) {
    console.error("Chat API error:", e);
    return NextResponse.json({
      reply: "Disculpa, hubo un error procesando tu mensaje. Probalo de nuevo en un momento.",
      error: e.message,
    }, { status: 200 });
  }
}
