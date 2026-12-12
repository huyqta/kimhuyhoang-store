-- R5: trigger khoá hoá đơn (0020) và phiếu thu (0016) phải kể cả cột `api_token_id` mới, nếu không lệnh huỷ đổi được dấu vết token.
DROP TRIGGER `invoices_locked_update`;--> statement-breakpoint
CREATE TRIGGER `invoices_locked_update` BEFORE UPDATE ON `invoices`
WHEN NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
  OR (NEW.`id`, NEW.`invoice_no`, NEW.`store_id`, NEW.`warehouse_id`, NEW.`type`, NEW.`original_invoice_id`, NEW.`customer_id`, NEW.`subtotal`, NEW.`discount`, NEW.`total`, NEW.`paid_cash`, NEW.`paid_transfer`, NEW.`debt_amount`, NEW.`sold_at`, NEW.`created_by`, NEW.`created_at`, NEW.`api_token_id`)
    IS NOT (OLD.`id`, OLD.`invoice_no`, OLD.`store_id`, OLD.`warehouse_id`, OLD.`type`, OLD.`original_invoice_id`, OLD.`customer_id`, OLD.`subtotal`, OLD.`discount`, OLD.`total`, OLD.`paid_cash`, OLD.`paid_transfer`, OLD.`debt_amount`, OLD.`sold_at`, OLD.`created_by`, OLD.`created_at`, OLD.`api_token_id`)
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
DROP TRIGGER `debt_payments_locked_update`;--> statement-breakpoint
CREATE TRIGGER `debt_payments_locked_update` BEFORE UPDATE ON `debt_payments`
WHEN NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
  OR (NEW.`id`, NEW.`doc_no`, NEW.`customer_id`, NEW.`store_id`, NEW.`amount`, NEW.`method`, NEW.`note`, NEW.`created_by`, NEW.`created_at`, NEW.`api_token_id`)
    IS NOT (OLD.`id`, OLD.`doc_no`, OLD.`customer_id`, OLD.`store_id`, OLD.`amount`, OLD.`method`, OLD.`note`, OLD.`created_by`, OLD.`created_at`, OLD.`api_token_id`)
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;
