-- Run this once in Supabase SQL Editor before using the new booking-time fields.
-- Existing bookings receive the requested 11:00 AM default.
ALTER TABLE public.guest_bookings
  ADD COLUMN IF NOT EXISTS checkin_time time without time zone DEFAULT TIME '11:00',
  ADD COLUMN IF NOT EXISTS checkout_time time without time zone DEFAULT TIME '11:00';

UPDATE public.guest_bookings
SET checkin_time = COALESCE(checkin_time, TIME '11:00'),
    checkout_time = COALESCE(checkout_time, TIME '11:00')
WHERE checkin_time IS NULL OR checkout_time IS NULL;

ALTER TABLE public.guest_bookings
  ALTER COLUMN checkin_time SET DEFAULT TIME '11:00',
  ALTER COLUMN checkout_time SET DEFAULT TIME '11:00',
  ALTER COLUMN checkin_time SET NOT NULL,
  ALTER COLUMN checkout_time SET NOT NULL;
