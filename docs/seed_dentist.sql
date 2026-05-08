-- ============================================================================
-- SEED DATA - datos de prueba para tu odontologo amigo
-- Ejecutar DESPUES de schema.sql y functions.sql
-- ============================================================================

-- Crear tenant + business + profesional + servicios + horarios
DO $$
DECLARE
    v_tenant_id UUID;
    v_business_id UUID;
    v_professional_id UUID;
    v_serv_consulta UUID;
    v_serv_limpieza UUID;
    v_serv_urgencia UUID;
    v_serv_extraccion UUID;
    v_serv_endodoncia UUID;
    v_cov_particular UUID;
BEGIN
    -- Tenant
    INSERT INTO tenants (name, plan)
    VALUES ('Consultorio Odontologico Demo', 'free')
    RETURNING id INTO v_tenant_id;

    -- Business
    INSERT INTO businesses (tenant_id, name, phone, address, timezone, modality, description)
    VALUES (
        v_tenant_id,
        'Consultorio del Dr. Garcia',
        '+5491155551234',
        'Av. Corrientes 1234, CABA',
        'America/Argentina/Buenos_Aires',
        ARRAY['presencial'],
        'Consultorio de odontologia general y estetica dental'
    )
    RETURNING id INTO v_business_id;

    -- Profesional
    INSERT INTO professionals (tenant_id, business_id, full_name, specialty, license_number, color)
    VALUES (
        v_tenant_id, v_business_id,
        'Dr. Juan Garcia',
        'Odontologia general',
        'MN 12345',
        '#3B82F6'
    )
    RETURNING id INTO v_professional_id;

    -- Servicios
    INSERT INTO services (tenant_id, business_id, name, description, duration_minutes, price, is_urgency)
    VALUES
        (v_tenant_id, v_business_id, 'Consulta',     'Consulta general/diagnostico',         30, 8000.00, false),
        (v_tenant_id, v_business_id, 'Limpieza',     'Limpieza dental + fluor',              45, 12000.00, false),
        (v_tenant_id, v_business_id, 'Urgencia',     'Atencion por dolor o emergencia',      30, 15000.00, true),
        (v_tenant_id, v_business_id, 'Extraccion',   'Extraccion simple',                    45, 18000.00, false),
        (v_tenant_id, v_business_id, 'Endodoncia',   'Tratamiento de conducto',              90, 45000.00, false);

    -- Asignar todos los servicios al profesional
    INSERT INTO professional_services (professional_id, service_id)
    SELECT v_professional_id, id FROM services WHERE business_id = v_business_id;

    -- Horarios: Lun-Vie de 9:00 a 13:00 y 15:00 a 20:00
    INSERT INTO availability_rules (tenant_id, business_id, professional_id, weekday, start_time, end_time)
    VALUES
        -- Manana
        (v_tenant_id, v_business_id, v_professional_id, 1, '09:00', '13:00'),  -- Lunes
        (v_tenant_id, v_business_id, v_professional_id, 2, '09:00', '13:00'),  -- Martes
        (v_tenant_id, v_business_id, v_professional_id, 3, '09:00', '13:00'),  -- Miercoles
        (v_tenant_id, v_business_id, v_professional_id, 4, '09:00', '13:00'),  -- Jueves
        (v_tenant_id, v_business_id, v_professional_id, 5, '09:00', '13:00'),  -- Viernes
        -- Tarde
        (v_tenant_id, v_business_id, v_professional_id, 1, '15:00', '20:00'),
        (v_tenant_id, v_business_id, v_professional_id, 2, '15:00', '20:00'),
        (v_tenant_id, v_business_id, v_professional_id, 3, '15:00', '20:00'),
        (v_tenant_id, v_business_id, v_professional_id, 4, '15:00', '20:00'),
        (v_tenant_id, v_business_id, v_professional_id, 5, '15:00', '20:00');

    -- Coberturas
    INSERT INTO coverages (tenant_id, business_id, name)
    VALUES
        (v_tenant_id, v_business_id, 'Particular'),
        (v_tenant_id, v_business_id, 'OSDE'),
        (v_tenant_id, v_business_id, 'Swiss Medical'),
        (v_tenant_id, v_business_id, 'Galeno'),
        (v_tenant_id, v_business_id, 'Medife');

    -- FAQs
    INSERT INTO faqs (tenant_id, business_id, question, answer, category)
    VALUES
        (v_tenant_id, v_business_id,
         '¿Donde estan ubicados?',
         'Estamos en Av. Corrientes 1234, CABA. A 2 cuadras de la estacion Pueyrredon.',
         'ubicacion'),
        (v_tenant_id, v_business_id,
         '¿Que obras sociales aceptan?',
         'Aceptamos OSDE, Swiss Medical, Galeno y Medife. Tambien atendemos particulares.',
         'cobertura'),
        (v_tenant_id, v_business_id,
         '¿Cuanto cuesta una consulta?',
         'La consulta general tiene un valor de $8.000. Limpieza dental $12.000.',
         'precios'),
        (v_tenant_id, v_business_id,
         '¿Atienden urgencias?',
         'Si, atendemos urgencias. Llamanos o escribinos por WhatsApp y vemos como ayudarte lo antes posible.',
         'urgencias'),
        (v_tenant_id, v_business_id,
         '¿Cual es el horario de atencion?',
         'Lunes a viernes de 9:00 a 13:00 y de 15:00 a 20:00.',
         'horarios');

    RAISE NOTICE 'Seed completado.';
    RAISE NOTICE 'Tenant ID: %', v_tenant_id;
    RAISE NOTICE 'Business ID: %', v_business_id;
    RAISE NOTICE 'Professional ID: %', v_professional_id;
END $$;
