CREATE TABLE IF NOT EXISTS delivery_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_points_name ON delivery_points (lower(trim(name)));

DO $$
DECLARE
  raw TEXT;
  item TEXT;
BEGIN
  SELECT value INTO raw FROM organization_settings WHERE key = 'delivery_points';
  IF raw IS NULL OR btrim(raw) = '' OR btrim(raw) = '[]' THEN
    RETURN;
  END IF;

  BEGIN
    FOR item IN
      SELECT jsonb_array_elements_text(raw::jsonb)
    LOOP
      IF btrim(item) <> '' THEN
        INSERT INTO delivery_points (name, address)
        SELECT btrim(item), ''
        WHERE NOT EXISTS (
          SELECT 1 FROM delivery_points WHERE lower(btrim(name)) = lower(btrim(item))
        );
      END IF;
    END LOOP;
    RETURN;
  EXCEPTION
    WHEN OTHERS THEN
      NULL;
  END;

  FOR item IN
    SELECT unnest(regexp_split_to_array(raw, E'\\r?\\n'))
  LOOP
    IF btrim(item) <> '' THEN
      INSERT INTO delivery_points (name, address)
      SELECT btrim(item), ''
      WHERE NOT EXISTS (
        SELECT 1 FROM delivery_points WHERE lower(btrim(name)) = lower(btrim(item))
      );
    END IF;
  END LOOP;
END $$;

UPDATE organization_settings SET value = '[]' WHERE key = 'delivery_points';