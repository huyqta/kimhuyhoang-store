-- R5: phiếu kho đã hoàn thành hoặc đã huỷ không xoá được, kể cả khi không có dòng hàng (trigger dòng hàng và khoá ngoại không che trường hợp đó). Phiếu nháp xoá như cũ.
CREATE TRIGGER `inventory_docs_locked_delete` BEFORE DELETE ON `inventory_docs`
WHEN OLD.`status` <> 'DRAFT'
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;
