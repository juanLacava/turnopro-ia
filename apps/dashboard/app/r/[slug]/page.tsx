import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import PublicBookingForm from "./form";

export const dynamic = "force-dynamic";

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("public_get_business", {
    p_slug: slug,
  });

  if (error || !data || data.length === 0) {
    notFound();
  }

  const business = data[0];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-6 py-6">
          <h1 className="text-2xl font-bold">{business.business_name}</h1>
          {business.description && (
            <p className="text-gray-600 mt-1">{business.description}</p>
          )}
          {business.address && (
            <p className="text-sm text-gray-500 mt-2">📍 {business.address}</p>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8">
        <h2 className="text-xl font-semibold mb-4">Reservá tu turno online</h2>
        <PublicBookingForm
          slug={slug}
          businessId={business.business_id}
          services={business.services ?? []}
          professionals={business.professionals ?? []}
        />

        <footer className="text-center text-xs text-gray-400 mt-12">
          Powered by <span className="font-semibold">TurnoPro IA</span>
        </footer>
      </main>
    </div>
  );
}
