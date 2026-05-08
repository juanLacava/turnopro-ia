-- ============================================================================
-- Trigger: cuando se crea un usuario nuevo en auth.users
-- Lo vincula automaticamente al tenant demo (para desarrollo/MVP)
-- En produccion esto se reemplaza por flujo de onboarding (crear tenant nuevo)
-- ============================================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_tenant_id UUID;
    v_business_id UUID;
BEGIN
    -- Buscar el tenant demo (el primero que existe)
    SELECT id INTO v_tenant_id FROM tenants ORDER BY created_at LIMIT 1;
    SELECT id INTO v_business_id FROM businesses
        WHERE tenant_id = v_tenant_id ORDER BY created_at LIMIT 1;

    -- Si no hay tenant, no hacer nada (caso edge)
    IF v_tenant_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Crear user_profile vinculado al tenant demo como owner
    INSERT INTO user_profiles (id, tenant_id, business_id, role, email, full_name)
    VALUES (
        NEW.id,
        v_tenant_id,
        v_business_id,
        'owner',
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Crear el trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Para usuarios YA creados (como el tuyo), insertarles el profile manualmente
INSERT INTO user_profiles (id, tenant_id, business_id, role, email, full_name)
SELECT
    u.id,
    (SELECT id FROM tenants ORDER BY created_at LIMIT 1),
    (SELECT id FROM businesses ORDER BY created_at LIMIT 1),
    'owner',
    u.email,
    u.email
FROM auth.users u
WHERE NOT EXISTS (
    SELECT 1 FROM user_profiles up WHERE up.id = u.id
);
