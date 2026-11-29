ALTER TABLE approvals
  ADD COLUMN IF NOT EXISTS invoice_number text,
  ADD COLUMN IF NOT EXISTS approved_amount_cents bigint;
