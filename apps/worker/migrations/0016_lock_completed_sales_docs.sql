-- R5: hoá đơn và phiếu thu nợ đã lưu không sửa, không xoá; chỉ cho DONE → CANCELLED (huỷ có bút toán đảo) và lệnh huỷ không được đổi cột nào khác. Chuỗi DOCUMENT_COMPLETED được runBatch đổi thành lỗi nghiệp vụ.
CREATE TRIGGER `invoices_locked_update` BEFORE UPDATE ON `invoices`
WHEN NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
  OR (NEW.`id`, NEW.`invoice_no`, NEW.`store_id`, NEW.`warehouse_id`, NEW.`type`, NEW.`original_invoice_id`, NEW.`customer_id`, NEW.`subtotal`, NEW.`discount`, NEW.`total`, NEW.`paid_cash`, NEW.`paid_transfer`, NEW.`debt_amount`, NEW.`created_by`, NEW.`created_at`)
    IS NOT (OLD.`id`, OLD.`invoice_no`, OLD.`store_id`, OLD.`warehouse_id`, OLD.`type`, OLD.`original_invoice_id`, OLD.`customer_id`, OLD.`subtotal`, OLD.`discount`, OLD.`total`, OLD.`paid_cash`, OLD.`paid_transfer`, OLD.`debt_amount`, OLD.`created_by`, OLD.`created_at`)
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `invoices_locked_delete` BEFORE DELETE ON `invoices`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
-- Hoá đơn không có trạng thái nháp: dòng hàng được thêm trong cùng batch khi hoá đơn đã là DONE.
CREATE TRIGGER `invoice_items_locked_insert` BEFORE INSERT ON `invoice_items`
WHEN (SELECT `status` FROM `invoices` WHERE `id` = NEW.`invoice_id`) = 'CANCELLED'
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `invoice_items_locked_update` BEFORE UPDATE ON `invoice_items`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `invoice_items_locked_delete` BEFORE DELETE ON `invoice_items`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `debt_payments_locked_update` BEFORE UPDATE ON `debt_payments`
WHEN NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
  OR (NEW.`id`, NEW.`doc_no`, NEW.`customer_id`, NEW.`store_id`, NEW.`amount`, NEW.`method`, NEW.`note`, NEW.`created_by`, NEW.`created_at`)
    IS NOT (OLD.`id`, OLD.`doc_no`, OLD.`customer_id`, OLD.`store_id`, OLD.`amount`, OLD.`method`, OLD.`note`, OLD.`created_by`, OLD.`created_at`)
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `debt_payments_locked_delete` BEFORE DELETE ON `debt_payments`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
-- R11: sổ công nợ chỉ thêm; sửa sai bằng dòng điều chỉnh hoặc bút toán đảo.
CREATE TRIGGER `customer_debt_ledger_locked_update` BEFORE UPDATE ON `customer_debt_ledger`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `customer_debt_ledger_locked_delete` BEFORE DELETE ON `customer_debt_ledger`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;
