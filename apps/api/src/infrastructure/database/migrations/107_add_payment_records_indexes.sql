-- Add missing indexes on payment_records for webhook lookup queries
CREATE INDEX IF NOT EXISTS idx_payment_records_charge    ON payment_records(stripe_charge_id)    WHERE stripe_charge_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_records_customer  ON payment_records(stripe_customer_id)  WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_records_account   ON payment_records(stripe_account_id)   WHERE stripe_account_id IS NOT NULL;
