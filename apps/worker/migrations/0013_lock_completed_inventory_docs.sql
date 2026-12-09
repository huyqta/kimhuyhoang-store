-- R5: phiếu đã hoàn thành không sửa; chỉ cho DONE → CANCELLED (huỷ có bút toán đảo). Chuỗi DOCUMENT_COMPLETED được runBatch đổi thành lỗi nghiệp vụ.
CREATE TRIGGER `inventory_docs_locked_update` BEFORE UPDATE ON `inventory_docs`
WHEN OLD.`status` <> 'DRAFT' AND NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `inventory_doc_items_locked_insert` BEFORE INSERT ON `inventory_doc_items`
WHEN (SELECT `status` FROM `inventory_docs` WHERE `id` = NEW.`doc_id`) <> 'DRAFT'
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `inventory_doc_items_locked_update` BEFORE UPDATE ON `inventory_doc_items`
WHEN (SELECT `status` FROM `inventory_docs` WHERE `id` = OLD.`doc_id`) <> 'DRAFT'
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `inventory_doc_items_locked_delete` BEFORE DELETE ON `inventory_doc_items`
WHEN (SELECT `status` FROM `inventory_docs` WHERE `id` = OLD.`doc_id`) <> 'DRAFT'
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;
