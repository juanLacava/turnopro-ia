-- ============================================================================
-- Migracion: agregar campo slug a businesses para reserva publica
-- ============================================================================

-- Agregar slug y bandera de booking publico
ALTER TABLE businesses
    ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
    ADD COLUMN IF NOT EXISTS public_booking_enabled BOOLEAN NOT NULL DEFAULT true;

-- Funcion para generar un slug a partir del nombre
CREATE OR REPLACE FUNCTION slugify(input TEXT) RETURNS TEXT AS $$
    SELECT lower(
        regexp_replace(
            regexp_replace(
                translate(input, 'áéíóúÁÉÍÓÚñÑ', 'aeiouAEIOUnN'),
                '[^a-zA-Z0-9]+', '-', 'g'
            ),
            '(^-|-$)', '', 'g'
        )
    )
$$ LANGUAGE SQL IMMUTABLE;

-- Poblar slug en businesses existentes
UPDATE businesses
SET slug = slugify(name)
WHERE slug IS NULL;

-- ============================================================================
-- Funcion: get_business_by_slug (SECURITY DEFINER - acceso publico)
-- Devuelve datos basicos del consultorio + servicios + profesionales
-- ============================================================================
CREATE OR REPLACE FUNCTION public_get_business(p_slug TEXT)
RETURNS TABLE (
    business_id UUID,
    tenant_id UUID,
    business_name TEXT,
    address TEXT,
    timezone TEXT,
    description TEXT,
    services JSONB,
    professionals JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        b.id,
        b.tenant_id,
        b.name,
        b.address,
        b.timezone,
        b.description,
        COALESCE(
            (SELECT jsonb_agg(jsonb_build_object(
                'id', s.id,
                'name', s.name,
                'duration_minutes', s.duration_minutes,
                'price', s.price,
                'description', s.description
            ) ORDER BY s.name)
             FROM services s
             WHERE s.business_id = b.id AND s.active = true AND s.is_urgency = false),
            '[]'::jsonb
        ),
        COALESCE(
            (SELECT jsonb_agg(jsonb_build_object(
                'id', p.id,
                'full_name', p.full_name,
                'specialty', p.specialty
            ) ORDER BY p.full_name)
             FROM professionals p
             WHERE p.business_id = b.id AND p.active = true),
            '[]'::jsonb
        )
    FROM businesses b
    WHERE b.slug = p_slug AND b.public_booking_enabled = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- Funcion: public_book - reservar turno desde flujo publico
-- Crea/encuentra paciente y reserva atomicamente
-- ============================================================================
CREATE OR REPLACE FUNCTION public_book(
    p_slug TEXT,
    p_professional_id UUID,
    p_service_id UUID,
    p_start_time TIMESTAMPTZ,
    p_patient_name TEXT,
    p_patient_phone TEXT,
    p_patient_email TEXT DEFAULT NULL
)
RETURNS TABLE (
    success BOOLEAN,
    appointment_id UUID,
    error_code TEXT,
    error_message TEXT
) AS $$
DECLARE
    v_business_id UUID;
    v_tenant_id UUID;
    v_patient_id UUID;
    v_duration INTEGER;
    v_end_time TIMESTAMPTZ;
    v_new_apt_id UUID;
BEGIN
    -- 1. Resolver business desde slug
    SELECT id, tenant_id INTO v_business_id, v_tenant_id
    FROM businesses
    WHERE slug = p_slug AND public_booking_enabled = true;

    IF v_business_id IS NULL THEN
        RETURN QUERY SELECT false, NULL::UUID, 'BUSINESS_NOT_FOUND'::TEXT, 'Consultorio no encontrado'::TEXT;
        RETURN;
    END IF;

    -- 2. Validar profesional pertenece al business
    IF NOT EXISTS (
        SELECT 1 FROM professionals
        WHERE id = p_professional_id AND business_id = v_business_id AND active = true
    ) THEN
        RETURN QUERY SELECT false, NULL::UUID, 'INVALID_PROFESSIONAL'::TEXT, 'Profesional invalido'::TEXT;
        RETURN;
    END IF;

    -- 3. Obtener duracion del servicio
    SELECT duration_minutes INTO v_duration
    FROM services
    WHERE id = p_service_id AND business_id = v_business_id AND active = true;

    IF v_duration IS NULL THEN
        RETURN QUERY SELECT false, NULL::UUID, 'INVALID_SERVICE'::TEXT, 'Servicio invalido'::TEXT;
        RETURN;
    END IF;

    v_end_time := p_start_time + (v_duration || ' minutes')::INTERVAL;

    -- 4. Buscar/crear paciente por telefono
    SELECT id INTO v_patient_id
    FROM patients
    WHERE business_id = v_business_id AND phone = p_patient_phone;

    IF v_patient_id IS NULL THEN
        INSERT INTO patients (tenant_id, business_id, full_name, phone, email)
        VALUES (v_tenant_id, v_business_id, p_patient_name, p_patient_phone, p_patient_email)
        RETURNING id INTO v_patient_id;
    END IF;

    -- 5. Validar disponibilidad y reservar
    IF EXISTS (
        SELECT 1 FROM appointments
        WHERE professional_id = p_professional_id
          AND status NOT IN ('cancelled', 'no_show')
          AND start_time < v_end_time
          AND end_time > p_start_time
    ) THEN
        RETURN QUERY SELECT false, NULL::UUID, 'SLOT_TAKEN'::TEXT, 'El horario ya esta reservado'::TEXT;
        RETURN;
    END IF;

    BEGIN
        INSERT INTO appointments (
            tenant_id, business_id, patient_id, professional_id, service_id,
            start_time, end_time, source, status
        ) VALUES (
            v_tenant_id, v_business_id, v_patient_id, p_professional_id, p_service_id,
            p_start_time, v_end_time, 'web', 'pending'
        )
        RETURNING id INTO v_new_apt_id;

        RETURN QUERY SELECT true, v_new_apt_id, NULL::TEXT, NULL::TEXT;
    EXCEPTION
        WHEN unique_violation THEN
            RETURN QUERY SELECT false, NULL::UUID, 'RACE_CONDITION'::TEXT, 'Otro paciente reservo el mismo horario'::TEXT;
    END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Permitir ejecucion publica (sin auth)
GRANT EXECUTE ON FUNCTION public_get_business(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public_book(TEXT, UUID, UUID, TIMESTAMPTZ, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_available_slots(UUID, UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO anon;
