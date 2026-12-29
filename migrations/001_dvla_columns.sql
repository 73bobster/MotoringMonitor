-- Run ONCE on the motoring-monitor Neon database BEFORE deploying the DVLA lookup.
-- Nullable additions only; MotoringSOS and LeasedMileage are unaffected.
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS colour text,
  ADD COLUMN IF NOT EXISTS co2_emissions integer,
  ADD COLUMN IF NOT EXISTS dvla_checked_at timestamptz;
