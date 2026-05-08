# TurnoPro IA — Roadmap de Producto

**Vertical inicial:** Odontólogos / Médicos generales (Argentina)
**Última actualización:** Mayo 2026

---

## 🎯 Visión

Recepcionista IA por WhatsApp para consultorios odontológicos y médicos, que reserva turnos de forma natural, evita ausentismo y deriva urgencias al humano.

**Posicionamiento:** "El primer software de gestión de turnos con IA que entiende a tus pacientes y aprende de tu consultorio."

---

## 🏆 Análisis competitivo

### Players principales del mercado argentino

| Software | Diferencial fuerte | Precio aprox |
|---|---|---|
| **DentalTec** | Valida obras sociales en tiempo real → reduce débitos 64% | $$ |
| **Doctoralia** | Recordatorios reducen no-show 65% | $$ |
| **Turnito** | Cobro anticipado anti-ausentismo (único) | $ |
| **AgendaPro** | 30+ features, WhatsApp, reserva online | $19/mes |
| **Reservo** | Reservas + finanzas + POS + lealtad | $30/mes |
| **OdontLux** | ERP completo: agenda + ficha + finanzas | $$ |
| **Akeito** | Contabilidad + comisiones para consultorio chico | $ |
| **Gendu** | Económico para arrancar, multi-consultorio | $ |
| **Doctocliq** | Balance Latam | $20-200 |
| **OdontoGRAMA** | Cloud, fichas + imágenes | $$ |

### Features que el mercado ya da por sentadas

Estas funcionalidades son base — no son diferenciador, son requisito mínimo:

1. Agenda multi-profesional (calendario semana/mes)
2. Recordatorios automáticos WhatsApp/Email/SMS
3. Reserva online con link compartible
4. Confirmación bidireccional (paciente confirma/cancela con un click)
5. Historia clínica + odontograma
6. Facturación + comprobantes
7. Reportes (ausentismo, ingresos, turnos del mes)
8. Pagos online (MercadoPago, etc.)
9. Obras sociales (carga, asignación a paciente)
10. Multi-sucursal y multi-profesional

### Diferenciadores reales de TurnoPro IA

Esto es lo que **NINGUNO** de los competidores está haciendo bien:

| Diferencial | Por qué importa |
|---|---|
| **🤖 Bot conversacional real** | Los demás envían recordatorios pero no entienden lenguaje natural. Nuestro bot reserva por chat sin formularios |
| **🚨 Detección de urgencia clínica** | Ningún software deriva "me duele mucho" automáticamente al humano |
| **🌐 Multi-vertical desde el día 1** | Desde el inicio servimos odontólogos, médicos, kinesiólogos sin reescribir |
| **💸 Free tier real** | La mayoría arranca en $19/mes. Nosotros podemos tener gratis hasta X turnos/mes |
| **🔒 IA + reglas duras** | LLM clasifica intención pero la lógica de reserva es SQL atómico — no alucina turnos |

---

## ✅ Estado actual (Mayo 2026)

### Implementado
- ✅ Schema completo multi-tenant con RLS
- ✅ Autenticación con Supabase Auth
- ✅ Trigger de auto-vinculación de usuarios al tenant
- ✅ Funciones SQL: `get_available_slots`, `reserve_appointment` (atómica), `cancel_appointment`, `confirm_appointment`
- ✅ Dashboard con agenda del día
- ✅ Cards de métricas (turnos hoy, pacientes totales)
- ✅ Chat conversacional con Groq (Llama 3.3 70B)
- ✅ Clasificación de intención en JSON estructurado
- ✅ Detección de urgencia con derivación a humano
- ✅ Reserva real desde el chat (paciente + appointment en BD)
- ✅ Confirmación con palabras naturales ("si", "confirmalo", "dale")
- ✅ Inyección de contexto real del consultorio en el prompt (precios, servicios)

### Stack
- **Frontend:** Next.js 16 + Tailwind CSS
- **DB + Auth:** Supabase (Postgres + RLS)
- **AI:** Groq (Llama 3.3 70B Versatile)
- **Hosting:** local (próximamente Vercel)

---

## 📋 Roadmap por prioridad

### 🔥 PRIORIDAD 1 — Mes 1-2 (MVP vendible)

*Sin esto, no se puede vender al primer cliente real.*

| # | Feature | Estado | Esfuerzo |
|---|---|---|---|
| 1 | Lista de pacientes + búsqueda + filtros | ⏳ | 1d |
| 2 | Crear turno manual desde panel (form completo) | ⏳ | 1d |
| 3 | Confirmar / cancelar turnos desde panel | 🟡 parcial | 0.5d |
| 4 | Recordatorios WhatsApp 24hs y 2hs antes | ⏳ | 2d |
| 5 | Confirmación bidireccional (link click) | ⏳ | 1d |
| 6 | Página pública de reserva (`turnopro.app/dr-garcia`) | ⏳ | 2d |
| 7 | Vista semanal / mensual del calendario | ⏳ | 1.5d |
| 8 | ABM de servicios y profesionales desde panel | ⏳ | 1d |
| 9 | Deploy a Vercel | ⏳ | 0.5d |

### 💎 PRIORIDAD 2 — Mes 3 (diferenciación)

*Esto te separa del resto del mercado.*

| # | Feature | Estado | Esfuerzo |
|---|---|---|---|
| 10 | Cobro anticipado opcional (MercadoPago) | ⏳ | 3d |
| 11 | ABM obras sociales + asignación al paciente | ⏳ | 1d |
| 12 | Bloqueos manuales (vacaciones, feriados, eventos) | ⏳ | 1d |
| 13 | Reportes básicos (ausentismo, ingresos, turnos por servicio) | ⏳ | 2d |
| 14 | Notas internas del paciente (administrativas) | ⏳ | 0.5d |
| 15 | Inbox unificado de conversaciones (supervisión humana) | ⏳ | 2d |
| 16 | Plantillas de respuesta rápida para el bot | ⏳ | 1d |
| 17 | WhatsApp Business API integración real | ⏳ | 3d |

### 🎯 PRIORIDAD 3 — Mes 4-6 (escala)

| # | Feature | Estado | Esfuerzo |
|---|---|---|---|
| 18 | Historia clínica básica (texto libre + adjuntos) | ⏳ | 3d |
| 19 | Odontograma interactivo | ⏳ | 5d |
| 20 | Multi-sucursal UI completa | ⏳ | 2d |
| 21 | Recordatorios personalizables por servicio | ⏳ | 1d |
| 22 | Campañas de re-activación de pacientes inactivos | ⏳ | 2d |
| 23 | Importación de pacientes desde Excel / CSV | ⏳ | 2d |
| 24 | Logging y observabilidad (Sentry + Logflare) | ⏳ | 1d |
| 25 | Roles y permisos (owner / admin / staff) | ⏳ | 1.5d |

### 🌟 PRIORIDAD 4 — Mes 6+ (premium)

| # | Feature | Estado | Esfuerzo |
|---|---|---|---|
| 26 | Validación obras sociales en tiempo real | ⏳ | 5d+ |
| 27 | App móvil para profesionales | ⏳ | 10d+ |
| 28 | Telemedicina integrada (videollamada) | ⏳ | 5d |
| 29 | Comisiones de profesionales | ⏳ | 2d |
| 30 | Inventario de insumos | ⏳ | 3d |

---

## 🎬 Estrategia táctica recomendada

### Esta semana
- Lista de pacientes + búsqueda
- Crear turno manual (form)
- Vista semanal del calendario

### Próxima semana
- **Página pública de reserva** (link compartible) ← clave para vender al odontólogo
- Recordatorios WhatsApp 24hs antes
- Deploy a Vercel

### Después
- Cobro anticipado opcional
- ABM servicios / profesionales / obras sociales
- WhatsApp Business API integración real

---

## 💰 Modelo de pricing propuesto

| Plan | Precio | Incluye |
|---|---|---|
| **Free** | $0 | 50 turnos/mes, 1 profesional, chat IA básico |
| **Starter** | $15 USD/mes | 200 turnos/mes, 1 profesional, recordatorios WhatsApp, página pública |
| **Pro** | $35 USD/mes | Ilimitado, 3 profesionales, cobro anticipado, reportes |
| **Business** | $80 USD/mes | Multi-sucursal, integraciones, soporte prioritario |

**Punto de auto-financiación:** ~5 clientes en plan Starter ($75/mes) cubren costos de infra (~$30/mes).

---

## 📈 KPIs a medir desde día 1

- Tasa de no-show con vs sin recordatorio
- % de turnos reservados por chat IA vs manual
- Tiempo promedio de reserva (chat IA vs llamada)
- Tasa de derivación a humano
- NPS del odontólogo
- Conversaciones que resultan en turno reservado
- Falsos positivos / negativos en detección de urgencia

---

## 🚧 Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Meta tarda en aprobar WhatsApp Business API | Empezar con chat simulado web; aplicar a Meta semana 1 |
| LLM alucina información clínica | Reglas hard-coded para urgencias + IA solo decide intención, SQL ejecuta |
| Costos de IA explotan | Groq tiene tier gratis muy generoso; abstracción de proveedor para fallback |
| Competencia copia features | Diferencial real es la calidad conversacional + free tier |
| Dependencia de un único proveedor (Supabase) | Schema portable a cualquier Postgres; backup periódico |

---

## 📝 Notas finales

Este roadmap es **vivo** — debe actualizarse cada vez que se complete una feature, se aprenda algo nuevo del mercado, o se reciba feedback de un cliente real.

La regla de oro: **antes de agregar cualquier feature de prioridad 3+, validar con al menos 3 clientes reales que efectivamente la pidan.**
