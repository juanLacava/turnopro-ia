-- ============================================================================
-- TURNOPRO IA - Schema inicial
-- Vertical: Odontologos / Medicos generales
-- Multi-tenant con RLS desde el inicio
-- ============================================================================

-- Habilitar extensiones
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- TENANTS - cada cliente del SaaS (puede tener varios consultorios)
-- ============================================================================
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'pro', 'business')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- BUSINESSES - cada consultorio
-- ============================================================================
CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    timezone TEXT NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
    modality TEXT[] DEFAULT ARRAY['presencial'],  -- presencial, online
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_businesses_tenant ON businesses(tenant_id);

-- ============================================================================
-- USER PROFILES - admins y staff del consultorio
-- Se conecta con auth.users de Supabase Auth
-- ============================================================================
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
    role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'admin', 'staff')),
    full_name TEXT,
    email TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_tenant ON user_profiles(tenant_id);
CREATE INDEX idx_user_profiles_business ON user_profiles(business_id);

-- ============================================================================
-- PROFESSIONALS - odontologos / medicos del consultorio
-- ============================================================================
CREATE TABLE professionals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    specialty TEXT,                    -- "Odontologia general", "Ortodoncia", etc.
    license_number TEXT,                -- matricula
    color TEXT DEFAULT '#3B82F6',       -- color en agenda
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_professionals_business ON professionals(business_id);

-- ============================================================================
-- SERVICES - tipos de turnos / prestaciones
-- ============================================================================
CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,                 -- "Limpieza", "Urgencia", "Ortodoncia"
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    price NUMERIC(10, 2),               -- opcional
    is_urgency BOOLEAN NOT NULL DEFAULT false,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_services_business ON services(business_id);

-- Tabla de relacion: que profesionales pueden hacer que servicios
CREATE TABLE professional_services (
    professional_id UUID NOT NULL REFERENCES professionals(id) ON DELETE CASCADE,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    PRIMARY KEY (professional_id, service_id)
);

-- ============================================================================
-- AVAILABILITY RULES - reglas semanales de horarios
-- weekday: 0=domingo, 6=sabado
-- ============================================================================
CREATE TABLE availability_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    professional_id UUID NOT NULL REFERENCES professionals(id) ON DELETE CASCADE,
    weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_time_order CHECK (start_time < end_time)
);

CREATE INDEX idx_availability_professional ON availability_rules(professional_id, weekday);

-- ============================================================================
-- BLOCKED SLOTS - feriados, vacaciones, bloqueos manuales
-- ============================================================================
CREATE TABLE blocked_slots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    professional_id UUID REFERENCES professionals(id) ON DELETE CASCADE, -- NULL = todo el consultorio
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_block_time_order CHECK (start_time < end_time)
);

CREATE INDEX idx_blocked_slots_professional ON blocked_slots(professional_id, start_time);
CREATE INDEX idx_blocked_slots_business ON blocked_slots(business_id, start_time);

-- ============================================================================
-- COVERAGES - obras sociales / prepagas que acepta el consultorio
-- ============================================================================
CREATE TABLE coverages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,                 -- "OSDE", "Swiss Medical", "Particular"
    notes TEXT,
    active BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX idx_coverages_business ON coverages(business_id);

-- ============================================================================
-- PATIENTS - pacientes del consultorio
-- ============================================================================
CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,                -- formato E.164: +5491155551234
    email TEXT,
    birth_date DATE,
    coverage_id UUID REFERENCES coverages(id) ON DELETE SET NULL,
    coverage_number TEXT,
    notes TEXT,                         -- notas administrativas (NO clinicas)
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- un mismo telefono solo puede aparecer una vez por consultorio
    UNIQUE (business_id, phone)
);

CREATE INDEX idx_patients_business ON patients(business_id);
CREATE INDEX idx_patients_phone ON patients(business_id, phone);

-- ============================================================================
-- APPOINTMENTS - turnos
-- Constraint clave: NO se permite doble reserva del mismo profesional al mismo tiempo
-- ============================================================================
CREATE TABLE appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    professional_id UUID NOT NULL REFERENCES professionals(id) ON DELETE RESTRICT,
    service_id UUID REFERENCES services(id) ON DELETE SET NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'cancelled', 'no_show', 'completed')),
    modality TEXT NOT NULL DEFAULT 'presencial' CHECK (modality IN ('presencial', 'online')),
    source TEXT NOT NULL DEFAULT 'manual'
        CHECK (source IN ('manual', 'whatsapp', 'simulated_chat', 'web')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ,
    CONSTRAINT chk_appointment_time CHECK (start_time < end_time)
);

CREATE INDEX idx_appointments_business_time ON appointments(business_id, start_time);
CREATE INDEX idx_appointments_professional_time ON appointments(professional_id, start_time);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_status ON appointments(business_id, status);

-- CONSTRAINT CRITICO: prevenir doble reserva
-- Solo aplica para turnos NO cancelados
CREATE UNIQUE INDEX idx_appointments_no_overlap
ON appointments (professional_id, start_time)
WHERE status NOT IN ('cancelled', 'no_show');

-- ============================================================================
-- CONVERSATIONS - inbox de chat (WhatsApp / simulado)
-- ============================================================================
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
    phone TEXT NOT NULL,                -- siempre tenemos telefono incluso sin paciente
    channel TEXT NOT NULL DEFAULT 'simulated'
        CHECK (channel IN ('simulated', 'whatsapp', 'web')),
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'awaiting_human', 'human_handling', 'closed')),
    state TEXT,                         -- estado del flujo conversacional
    state_data JSONB DEFAULT '{}',      -- datos parciales (modalidad, fecha, etc)
    assigned_to UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conversations_business ON conversations(business_id, status);
CREATE INDEX idx_conversations_phone ON conversations(business_id, phone);
CREATE INDEX idx_conversations_last_msg ON conversations(business_id, last_message_at DESC);

-- ============================================================================
-- MESSAGES - cada mensaje individual
-- ============================================================================
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_type TEXT NOT NULL CHECK (sender_type IN ('patient', 'ia', 'human', 'system')),
    body TEXT NOT NULL,
    intent TEXT,                        -- clasificacion de intencion
    intent_confidence NUMERIC(3, 2),    -- 0.00 a 1.00
    extracted_data JSONB,               -- entidades extraidas
    risk_level TEXT CHECK (risk_level IN ('none', 'low', 'medium', 'high')),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at);

-- ============================================================================
-- FAQS - base de conocimiento del consultorio
-- ============================================================================
CREATE TABLE faqs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category TEXT,                      -- "horarios", "precios", "ubicacion", etc.
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_faqs_business ON faqs(business_id);

-- ============================================================================
-- HANDOFFS - cuando la IA deriva al humano
-- ============================================================================
CREATE TABLE handoffs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,               -- "urgencia_clinica", "queja", "ambiguo", etc.
    triggered_by_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'taken', 'resolved')),
    resolved_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_handoffs_conversation ON handoffs(conversation_id);
CREATE INDEX idx_handoffs_status ON handoffs(status, created_at);

-- ============================================================================
-- NOTIFICATION LOGS - auditoria de recordatorios y avisos
-- ============================================================================
CREATE TABLE notification_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
    type TEXT NOT NULL,                 -- "reminder_24h", "reminder_2h", "confirmation_request"
    channel TEXT NOT NULL,              -- "whatsapp", "email", "sms"
    recipient TEXT NOT NULL,            -- telefono o email
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'delivered', 'failed')),
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notif_appointment ON notification_logs(appointment_id);
CREATE INDEX idx_notif_status ON notification_logs(status, sent_at);

-- ============================================================================
-- TRIGGERS - actualizar updated_at automaticamente
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tenants_updated      BEFORE UPDATE ON tenants      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_businesses_updated   BEFORE UPDATE ON businesses   FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_patients_updated     BEFORE UPDATE ON patients     FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_appointments_updated BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) - aislar datos por tenant
-- ============================================================================
ALTER TABLE tenants              ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE professionals        ENABLE ROW LEVEL SECURITY;
ALTER TABLE services             ENABLE ROW LEVEL SECURITY;
ALTER TABLE professional_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability_rules   ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_slots        ENABLE ROW LEVEL SECURITY;
ALTER TABLE coverages            ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients             ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages             ENABLE ROW LEVEL SECURITY;
ALTER TABLE faqs                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE handoffs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_logs    ENABLE ROW LEVEL SECURITY;

-- Helper: obtener tenant_id del usuario actual
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
    SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Politicas: cada usuario ve solo datos de su tenant
CREATE POLICY tenant_isolation ON businesses
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON user_profiles
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON professionals
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON services
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON availability_rules
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON blocked_slots
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON coverages
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON patients
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON appointments
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON conversations
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON faqs
    FOR ALL USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_isolation ON notification_logs
    FOR ALL USING (tenant_id = current_tenant_id());

-- Para tablas que no tienen tenant_id directo, validar via JOIN
CREATE POLICY tenant_isolation ON professional_services
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM professionals p
            WHERE p.id = professional_id AND p.tenant_id = current_tenant_id()
        )
    );

CREATE POLICY tenant_isolation ON messages
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM conversations c
            WHERE c.id = conversation_id AND c.tenant_id = current_tenant_id()
        )
    );

CREATE POLICY tenant_isolation ON handoffs
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM conversations c
            WHERE c.id = conversation_id AND c.tenant_id = current_tenant_id()
        )
    );

-- Tenants: solo ve el suyo
CREATE POLICY tenant_self ON tenants
    FOR SELECT USING (id = current_tenant_id());
