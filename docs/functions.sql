-- ============================================================================
-- TURNOPRO IA - Funciones de logica de negocio
-- - get_available_slots: devolver slots disponibles
-- - reserve_appointment: reservar de forma atomica (sin race conditions)
-- ============================================================================

-- ============================================================================
-- get_available_slots
-- Devuelve los slots disponibles para un profesional/servicio en un rango
-- ============================================================================
CREATE OR REPLACE FUNCTION get_available_slots(
    p_business_id UUID,
    p_professional_id UUID,
    p_service_id UUID,
    p_from TIMESTAMPTZ,
    p_to TIMESTAMPTZ
)
RETURNS TABLE (slot_start TIMESTAMPTZ, slot_end TIMESTAMPTZ) AS $$
DECLARE
    v_duration INTEGER;
    v_tz TEXT;
BEGIN
    -- Obtener duracion del servicio
    SELECT duration_minutes INTO v_duration
    FROM services WHERE id = p_service_id;

    IF v_duration IS NULL THEN
        v_duration := 30;  -- default
    END IF;

    -- Obtener timezone del negocio
    SELECT timezone INTO v_tz FROM businesses WHERE id = p_business_id;

    RETURN QUERY
    WITH RECURSIVE
    -- 1. Generar todas las fechas en el rango
    days AS (
        SELECT generate_series(
            date_trunc('day', p_from AT TIME ZONE v_tz)::DATE,
            date_trunc('day', p_to AT TIME ZONE v_tz)::DATE,
            '1 day'::INTERVAL
        )::DATE AS day
    ),
    -- 2. Para cada dia, obtener las reglas de disponibilidad
    day_rules AS (
        SELECT
            d.day,
            ar.start_time,
            ar.end_time
        FROM days d
        JOIN availability_rules ar
            ON ar.professional_id = p_professional_id
            AND ar.weekday = EXTRACT(DOW FROM d.day)::INTEGER
            AND ar.active = true
    ),
    -- 3. Generar todos los slots posibles (cada N minutos)
    possible_slots AS (
        SELECT
            (dr.day + dr.start_time) AT TIME ZONE v_tz AS s_start,
            (dr.day + dr.start_time) AT TIME ZONE v_tz + (v_duration || ' minutes')::INTERVAL AS s_end,
            dr.day,
            dr.end_time
        FROM day_rules dr
        UNION ALL
        SELECT
            ps.s_start + (v_duration || ' minutes')::INTERVAL,
            ps.s_end + (v_duration || ' minutes')::INTERVAL,
            ps.day,
            ps.end_time
        FROM possible_slots ps
        WHERE (ps.s_end + (v_duration || ' minutes')::INTERVAL) AT TIME ZONE v_tz
              <= (ps.day + ps.end_time)
    )
    SELECT ps.s_start, ps.s_end
    FROM possible_slots ps
    WHERE
        -- Solo slots futuros
        ps.s_start > NOW()
        -- Dentro del rango pedido
        AND ps.s_start >= p_from
        AND ps.s_end <= p_to
        -- Que no choquen con turnos existentes
        AND NOT EXISTS (
            SELECT 1 FROM appointments a
            WHERE a.professional_id = p_professional_id
              AND a.status NOT IN ('cancelled', 'no_show')
              AND a.start_time < ps.s_end
              AND a.end_time > ps.s_start
        )
        -- Que no choquen con bloqueos
        AND NOT EXISTS (
            SELECT 1 FROM blocked_slots b
            WHERE (b.professional_id = p_professional_id OR b.professional_id IS NULL)
              AND b.business_id = p_business_id
              AND b.start_time < ps.s_end
              AND b.end_time > ps.s_start
        )
    ORDER BY ps.s_start
    LIMIT 50;  -- evitar resultados gigantes
END;
$$ LANGUAGE plpgsql STABLE;


-- ============================================================================
-- reserve_appointment
-- Reservar turno de forma ATOMICA (previene doble reserva)
-- Usa el constraint unique del index para garantizar consistencia
-- ============================================================================
CREATE OR REPLACE FUNCTION reserve_appointment(
    p_tenant_id UUID,
    p_business_id UUID,
    p_patient_id UUID,
    p_professional_id UUID,
    p_service_id UUID,
    p_start_time TIMESTAMPTZ,
    p_modality TEXT DEFAULT 'presencial',
    p_source TEXT DEFAULT 'manual',
    p_notes TEXT DEFAULT NULL
)
RETURNS TABLE (
    appointment_id UUID,
    success BOOLEAN,
    error_code TEXT,
    error_message TEXT
) AS $$
DECLARE
    v_duration INTEGER;
    v_end_time TIMESTAMPTZ;
    v_new_id UUID;
BEGIN
    -- Validar duracion del servicio
    SELECT duration_minutes INTO v_duration
    FROM services
    WHERE id = p_service_id AND business_id = p_business_id;

    IF v_duration IS NULL THEN
        RETURN QUERY SELECT NULL::UUID, false, 'INVALID_SERVICE'::TEXT,
                            'Servicio no encontrado'::TEXT;
        RETURN;
    END IF;

    v_end_time := p_start_time + (v_duration || ' minutes')::INTERVAL;

    -- Validar que el slot este disponible (chequeo previo, el constraint hace el final)
    IF EXISTS (
        SELECT 1 FROM appointments
        WHERE professional_id = p_professional_id
          AND status NOT IN ('cancelled', 'no_show')
          AND start_time < v_end_time
          AND end_time > p_start_time
    ) THEN
        RETURN QUERY SELECT NULL::UUID, false, 'SLOT_TAKEN'::TEXT,
                            'El horario ya esta reservado'::TEXT;
        RETURN;
    END IF;

    -- Validar que no choque con bloqueo
    IF EXISTS (
        SELECT 1 FROM blocked_slots
        WHERE (professional_id = p_professional_id OR professional_id IS NULL)
          AND business_id = p_business_id
          AND start_time < v_end_time
          AND end_time > p_start_time
    ) THEN
        RETURN QUERY SELECT NULL::UUID, false, 'SLOT_BLOCKED'::TEXT,
                            'El horario esta bloqueado'::TEXT;
        RETURN;
    END IF;

    -- Insertar (el unique index hace el bloqueo final atomico)
    BEGIN
        INSERT INTO appointments (
            tenant_id, business_id, patient_id, professional_id, service_id,
            start_time, end_time, modality, source, notes, status
        ) VALUES (
            p_tenant_id, p_business_id, p_patient_id, p_professional_id, p_service_id,
            p_start_time, v_end_time, p_modality, p_source, p_notes, 'pending'
        )
        RETURNING id INTO v_new_id;

        RETURN QUERY SELECT v_new_id, true, NULL::TEXT, NULL::TEXT;
    EXCEPTION
        WHEN unique_violation THEN
            RETURN QUERY SELECT NULL::UUID, false, 'RACE_CONDITION'::TEXT,
                                'Otro paciente reservo este slot al mismo tiempo'::TEXT;
    END;
END;
$$ LANGUAGE plpgsql;


-- ============================================================================
-- cancel_appointment - cancelar turno y liberar slot
-- ============================================================================
CREATE OR REPLACE FUNCTION cancel_appointment(
    p_appointment_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE appointments
    SET status = 'cancelled',
        cancelled_at = NOW(),
        notes = COALESCE(notes || E'\n', '') || 'Cancelado: ' || COALESCE(p_reason, 'sin motivo')
    WHERE id = p_appointment_id
      AND status NOT IN ('cancelled', 'completed');

    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;


-- ============================================================================
-- confirm_appointment - confirmar asistencia
-- ============================================================================
CREATE OR REPLACE FUNCTION confirm_appointment(p_appointment_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE appointments
    SET status = 'confirmed',
        confirmed_at = NOW()
    WHERE id = p_appointment_id
      AND status = 'pending';

    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;
