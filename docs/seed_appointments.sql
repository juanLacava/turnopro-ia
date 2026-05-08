-- ============================================================================
-- Seed adicional: pacientes y turnos demo
-- ============================================================================
DO $$
DECLARE
    v_tenant_id UUID;
    v_business_id UUID;
    v_professional_id UUID;
    v_serv_consulta UUID;
    v_serv_limpieza UUID;
    v_serv_urgencia UUID;
    v_pat1 UUID;
    v_pat2 UUID;
    v_pat3 UUID;
    v_pat4 UUID;
    v_today DATE := CURRENT_DATE;
BEGIN
    SELECT id INTO v_tenant_id FROM tenants ORDER BY created_at LIMIT 1;
    SELECT id INTO v_business_id FROM businesses ORDER BY created_at LIMIT 1;
    SELECT id INTO v_professional_id FROM professionals ORDER BY created_at LIMIT 1;

    SELECT id INTO v_serv_consulta FROM services WHERE name = 'Consulta' LIMIT 1;
    SELECT id INTO v_serv_limpieza FROM services WHERE name = 'Limpieza' LIMIT 1;
    SELECT id INTO v_serv_urgencia FROM services WHERE name = 'Urgencia' LIMIT 1;

    -- Pacientes demo
    INSERT INTO patients (tenant_id, business_id, full_name, phone, email)
    VALUES (v_tenant_id, v_business_id, 'Maria Lopez',     '+5491155551001', 'maria@example.com')
    RETURNING id INTO v_pat1;

    INSERT INTO patients (tenant_id, business_id, full_name, phone, email)
    VALUES (v_tenant_id, v_business_id, 'Carlos Perez',    '+5491155551002', 'carlos@example.com')
    RETURNING id INTO v_pat2;

    INSERT INTO patients (tenant_id, business_id, full_name, phone, email)
    VALUES (v_tenant_id, v_business_id, 'Ana Rodriguez',   '+5491155551003', 'ana@example.com')
    RETURNING id INTO v_pat3;

    INSERT INTO patients (tenant_id, business_id, full_name, phone, email)
    VALUES (v_tenant_id, v_business_id, 'Jorge Fernandez', '+5491155551004', 'jorge@example.com')
    RETURNING id INTO v_pat4;

    -- Turnos para HOY
    INSERT INTO appointments (tenant_id, business_id, patient_id, professional_id, service_id, start_time, end_time, status, source)
    VALUES
        (v_tenant_id, v_business_id, v_pat1, v_professional_id, v_serv_consulta,
         (v_today + INTERVAL '10 hours') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         (v_today + INTERVAL '10 hours 30 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         'confirmed', 'manual'),
        (v_tenant_id, v_business_id, v_pat2, v_professional_id, v_serv_limpieza,
         (v_today + INTERVAL '11 hours') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         (v_today + INTERVAL '11 hours 45 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         'pending', 'whatsapp'),
        (v_tenant_id, v_business_id, v_pat3, v_professional_id, v_serv_consulta,
         (v_today + INTERVAL '15 hours 30 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         (v_today + INTERVAL '16 hours') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         'confirmed', 'simulated_chat'),
        (v_tenant_id, v_business_id, v_pat4, v_professional_id, v_serv_urgencia,
         (v_today + INTERVAL '17 hours') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         (v_today + INTERVAL '17 hours 30 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         'pending', 'whatsapp');

    -- Turnos para mañana
    INSERT INTO appointments (tenant_id, business_id, patient_id, professional_id, service_id, start_time, end_time, status, source)
    VALUES
        (v_tenant_id, v_business_id, v_pat1, v_professional_id, v_serv_limpieza,
         ((v_today + 1) + INTERVAL '9 hours 30 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         ((v_today + 1) + INTERVAL '10 hours 15 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         'confirmed', 'manual'),
        (v_tenant_id, v_business_id, v_pat2, v_professional_id, v_serv_consulta,
         ((v_today + 1) + INTERVAL '16 hours') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         ((v_today + 1) + INTERVAL '16 hours 30 minutes') AT TIME ZONE 'America/Argentina/Buenos_Aires',
         'pending', 'manual');

    RAISE NOTICE 'Seed de pacientes y turnos completado.';
END $$;
