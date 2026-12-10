-- R5: dòng phân bổ của phiếu thu nợ chỉ thêm; sửa sai bằng cách huỷ phiếu.
CREATE TRIGGER `debt_payment_allocations_locked_update` BEFORE UPDATE ON `debt_payment_allocations`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `debt_payment_allocations_locked_delete` BEFORE DELETE ON `debt_payment_allocations`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
-- R5, R11: huỷ hoá đơn đã được thu nợ sẽ trừ nợ lần nữa cho phần khách đã trả. Chuỗi INVOICE_HAS_PAYMENTS được runBatch đổi thành lỗi nghiệp vụ.
CREATE TRIGGER `invoices_cancel_blocked_by_payment` BEFORE UPDATE ON `invoices`
WHEN OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED'
  AND EXISTS (
    SELECT 1 FROM `debt_payment_allocations` AS a
    JOIN `debt_payments` AS p ON p.`id` = a.`payment_id`
    WHERE a.`invoice_id` = OLD.`id` AND p.`status` = 'DONE'
  )
BEGIN
  SELECT RAISE(ABORT, 'INVOICE_HAS_PAYMENTS');
END;
