# TurnoPro IA

Recepcionista IA por WhatsApp para consultorios odontologicos y medicos.

## Stack

- **Frontend:** Next.js 14 + Tailwind (Vercel)
- **Database + Auth:** Supabase (Postgres + Auth + RLS)
- **AI:** Groq (Llama 3.3 70B)
- **Bot:** Cloudflare Workers
- **WhatsApp:** Meta Business API

## Estructura

```
turnopro-ia/
├── apps/
│   ├── dashboard/     # Next.js panel admin
│   └── bot-worker/    # Cloudflare Worker para mensajes
├── packages/
│   ├── database/      # Tipos TypeScript del schema
│   ├── ai/            # Prompts y clasificador
│   ├── scheduling/    # Logica de turnos
│   └── shared/        # Utilidades compartidas
└── docs/
    ├── schema.sql        # Schema inicial completo
    ├── functions.sql     # Funciones SQL (slots, reserva atomica)
    └── seed_dentist.sql  # Datos demo de un odontologo
```

## Setup paso a paso

### 1. Supabase

1. Crear cuenta en https://supabase.com
2. Crear nuevo proyecto (Region: South America - sao-paulo)
3. Anotar:
   - Project URL
   - `anon` key (public)
   - `service_role` key (secret)

### 2. Aplicar schema

En Supabase Dashboard:
1. Ir a **SQL Editor**
2. Ejecutar `docs/schema.sql` completo
3. Ejecutar `docs/functions.sql`
4. Ejecutar `docs/seed_dentist.sql` (datos demo)

### 3. Variables de entorno

Crear `.env.local` en `apps/dashboard/`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
GROQ_API_KEY=gsk_...
```

### 4. Frontend

```bash
cd apps/dashboard
npm install
npm run dev
```

Abrir http://localhost:3000

## Roadmap

- **Mes 1:** Schema + Auth + Panel basico + Chat simulado con Groq
- **Mes 2:** Recordatorios + Inbox humano + Beta con 1-2 odontologos
- **Mes 3:** WhatsApp Business API + Plantillas + Primeros pagos
