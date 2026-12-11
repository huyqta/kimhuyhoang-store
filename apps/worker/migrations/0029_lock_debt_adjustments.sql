-- R5: phiếu điều chỉnh công nợ và dòng phân bổ chỉ thêm; sửa sai bằng phiếu điều chỉnh ngược lại.
CREATE TRIGGER `debt_adjustments_locked_update` BEFORE UPDATE ON `debt_adjustments`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `debt_adjustments_locked_delete` BEFORE DELETE ON `debt_adjustments`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `debt_adjustment_allocations_locked_update` BEFORE UPDATE ON `debt_adjustment_allocations`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `debt_adjustment_allocations_locked_delete` BEFORE DELETE ON `debt_adjustment_allocations`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
-- R5, R11: huỷ hoá đơn đã được điều chỉnh giảm sẽ trừ nợ lần nữa cho phần đã xoá. Chuỗi INVOICE_HAS_ADJUSTMENTS được runBatch đổi thành lỗi nghiệp vụ.
CREATE TRIGGER `invoices_cancel_blocked_by_adjustment` BEFORE UPDATE ON `invoices`
WHEN OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED'
  AND EXISTS (SELECT 1 FROM `debt_adjustment_allocations` WHERE `invoice_id` = OLD.`id`)
BEGIN
  SELECT RAISE(ABORT, 'INVOICE_HAS_ADJUSTMENTS');
END;
