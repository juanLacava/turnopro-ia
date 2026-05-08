import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: businesses } = await supabase
    .from("businesses")
    .select("name")
    .limit(1);
  const business = businesses?.[0];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-3 flex justify-between items-center">
          <div className="flex items-center gap-8">
            <div>
              <Link href="/dashboard" className="font-semibold">TurnoPro IA</Link>
              {business && <p className="text-xs text-gray-500">{business.name}</p>}
            </div>
            <nav className="flex gap-1 text-sm">
              <Link href="/dashboard"        className="px-3 py-1.5 rounded-lg hover:bg-gray-100">Hoy</Link>
              <Link href="/calendar"         className="px-3 py-1.5 rounded-lg hover:bg-gray-100">Semana</Link>
              <Link href="/appointments/new" className="px-3 py-1.5 rounded-lg hover:bg-gray-100">+ Turno</Link>
              <Link href="/patients"         className="px-3 py-1.5 rounded-lg hover:bg-gray-100">Pacientes</Link>
              <Link href="/chat"             className="px-3 py-1.5 rounded-lg hover:bg-gray-100">💬 Chat</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span className="hidden sm:inline">{user?.email}</span>
            <form action="/auth/signout" method="post">
              <button className="hover:text-gray-900">Salir</button>
            </form>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
