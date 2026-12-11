-- F3: mỗi (hàng, kho) chỉ khai tồn đầu kỳ một lần, nếu không nhập lại file sẽ cộng tồn và tính lại giá vốn lần nữa. Phiếu đã huỷ không tính nên khai lại được (R5). Chặn lúc hoàn thành vì nháp chưa đụng tồn. Chuỗi OPENING_STOCK_EXISTS được runBatch đổi thành lỗi nghiệp vụ.
CREATE TRIGGER `inventory_docs_opening_stock_once` BEFORE UPDATE ON `inventory_docs`
WHEN OLD.`status` = 'DRAFT' AND NEW.`status` = 'DONE' AND NEW.`reason` = 'OPENING_STOCK'
  AND EXISTS (
    SELECT 1 FROM `inventory_doc_items` AS mine
    JOIN `inventory_doc_items` AS other ON other.`product_id` = mine.`product_id` AND other.`doc_id` <> mine.`doc_id`
    JOIN `inventory_docs` AS declared ON declared.`id` = other.`doc_id`
    WHERE mine.`doc_id` = NEW.`id`
      AND declared.`status` = 'DONE'
      AND declared.`reason` = 'OPENING_STOCK'
      AND declared.`warehouse_id` = NEW.`warehouse_id`
  )
BEGIN
  SELECT RAISE(ABORT, 'OPENING_STOCK_EXISTS');
END;
