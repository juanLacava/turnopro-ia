import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";

function startOfWeek(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay(); // 0=dom, 1=lun
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function fmtDateISO(d: Date): string {
  return d.toISOString().split("T")[0];
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const today = new Date();
  const baseDate = params.start ? new Date(params.start) : today;
  const weekStart = startOfWeek(baseDate);
  const weekEnd = addDays(weekStart, 7);

  const prevWeek = fmtDateISO(addDays(weekStart, -7));
  const nextWeek = fmtDateISO(addDays(weekStart, 7));

  const { data: appointments } = await supabase
    .from("appointments")
    .select(`
      id, start_time, end_time, status, source,
      patient:patients(full_name),
      service:services(name)
    `)
    .gte("start_time", weekStart.toISOString())
    .lt("start_time", weekEnd.toISOString())
    .neq("status", "cancelled")
    .order("start_time");

  // Agrupar por dia (0..6)
  const byDay: Record<number, any[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const apt of appointments ?? []) {
    const d = new Date(apt.start_time);
    const idx = (d.getDay() + 6) % 7; // lunes = 0
    byDay[idx].push(apt);
  }

  const dayNames = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

  return (
    <AppShell>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">
          Semana del {weekStart.toLocaleDateString("es-AR", { day: "numeric", month: "long" })}
        </h2>
        <div className="flex gap-2">
          <Link href={`/calendar?start=${prevWeek}`} className="px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            ← Anterior
          </Link>
          <Link href="/calendar" className="px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            Hoy
          </Link>
          <Link href={`/calendar?start=${nextWeek}`} className="px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            Siguiente →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
        {dayNames.map((name, i) => {
          const dayDate = addDays(weekStart, i);
          const dayApts = byDay[i] ?? [];
          const isToday =
            dayDate.toDateString() === today.toDateString();
          const isPast = dayDate < new Date(today.toDateString());

          return (
            <div
              key={i}
              className={`bg-white rounded-xl border ${isToday ? "border-blue-500 ring-2 ring-blue-100" : "border-gray-200"}`}
            >
              <div className={`px-3 py-2 border-b ${isToday ? "bg-blue-50" : "bg-gray-50"}`}>
                <div className="text-xs font-medium uppercase text-gray-500">{name}</div>
                <div className={`text-lg font-bold ${isPast && !isToday ? "text-gray-400" : ""}`}>
                  {dayDate.getDate()}
                </div>
              </div>
              <div className="p-2 space-y-1 min-h-[120px]">
                {dayApts.length === 0 && (
                  <div className="text-xs text-gray-400 italic text-center py-4">—</div>
                )}
                {dayApts.map((apt: any) => (
                  <div
                    key={apt.id}
                    className={`px-2 py-1.5 rounded text-xs ${
                      apt.status === "confirmed" ? "bg-green-50 border-l-2 border-green-500"
                      : "bg-yellow-50 border-l-2 border-yellow-500"
                    }`}
                  >
                    <div className="font-semibold">
                      {new Date(apt.start_time).toLocaleTimeString("es-AR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    <div className="truncate">{apt.patient?.full_name}</div>
                    <div className="text-gray-500 truncate">{apt.service?.name}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
