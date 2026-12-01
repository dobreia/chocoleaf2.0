ALTER TABLE payment_orders ADD COLUMN voucher_discount INTEGER NOT NULL DEFAULT 0
  CHECK (voucher_discount >= 0 AND (voucher_discount = 0 OR course_id IS NOT NULL));

ALTER TABLE booking_vouchers ADD COLUMN payment_order_id UUID REFERENCES payment_orders(id);
CREATE INDEX booking_voucher_payment_lookup ON booking_vouchers(payment_order_id)
  WHERE payment_order_id IS NOT NULL;
