-- R5: trigger khoá hoá đơn (0016) phải kể cả cột `sold_at` mới, nếu không lệnh huỷ đổi được ngày bán.
DROP TRIGGER `invoices_locked_update`;--> statement-breakpoint
CREATE TRIGGER `invoices_locked_update` BEFORE UPDATE ON `invoices`
WHEN NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
  OR (NEW.`id`, NEW.`invoice_no`, NEW.`store_id`, NEW.`warehouse_id`, NEW.`type`, NEW.`original_invoice_id`, NEW.`customer_id`, NEW.`subtotal`, NEW.`discount`, NEW.`total`, NEW.`paid_cash`, NEW.`paid_transfer`, NEW.`debt_amount`, NEW.`sold_at`, NEW.`created_by`, NEW.`created_at`)
    IS NOT (OLD.`id`, OLD.`invoice_no`, OLD.`store_id`, OLD.`warehouse_id`, OLD.`type`, OLD.`original_invoice_id`, OLD.`customer_id`, OLD.`subtotal`, OLD.`discount`, OLD.`total`, OLD.`paid_cash`, OLD.`paid_transfer`, OLD.`debt_amount`, OLD.`sold_at`, OLD.`created_by`, OLD.`created_at`)
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;
