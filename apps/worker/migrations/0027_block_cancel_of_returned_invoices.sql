-- R5: huỷ hoá đơn đã có phiếu trả sẽ cộng tồn và trừ nợ lần nữa cho phần khách đã trả. Chuỗi INVOICE_HAS_RETURNS được runBatch đổi thành lỗi nghiệp vụ.
CREATE TRIGGER `invoices_cancel_blocked_by_return` BEFORE UPDATE ON `invoices`
WHEN OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED'
  AND EXISTS (SELECT 1 FROM `invoices` WHERE `original_invoice_id` = OLD.`id` AND `status` = 'DONE')
BEGIN
  SELECT RAISE(ABORT, 'INVOICE_HAS_RETURNS');
END;
