-- R5: tạo lại trigger của 0013 để lệnh huỷ (DONE → CANCELLED) không đổi được cột nào ngoài status, cancelled_by, cancelled_at. Thêm cột mới vào inventory_docs thì phải thêm vào hai danh sách dưới đây.
DROP TRIGGER `inventory_docs_locked_update`;--> statement-breakpoint
CREATE TRIGGER `inventory_docs_locked_update` BEFORE UPDATE ON `inventory_docs`
WHEN OLD.`status` <> 'DRAFT' AND (
  NOT (OLD.`status` = 'DONE' AND NEW.`status` = 'CANCELLED')
  OR (NEW.`id`, NEW.`doc_no`, NEW.`store_id`, NEW.`type`, NEW.`reason`, NEW.`warehouse_id`, NEW.`to_warehouse_id`, NEW.`supplier_name`, NEW.`note`, NEW.`created_by`, NEW.`created_at`)
    IS NOT (OLD.`id`, OLD.`doc_no`, OLD.`store_id`, OLD.`type`, OLD.`reason`, OLD.`warehouse_id`, OLD.`to_warehouse_id`, OLD.`supplier_name`, OLD.`note`, OLD.`created_by`, OLD.`created_at`)
)
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
-- R1: sổ biến động kho chỉ thêm; sửa sai bằng bút toán đảo.
CREATE TRIGGER `stock_movements_locked_update` BEFORE UPDATE ON `stock_movements`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;--> statement-breakpoint
CREATE TRIGGER `stock_movements_locked_delete` BEFORE DELETE ON `stock_movements`
BEGIN
  SELECT RAISE(ABORT, 'DOCUMENT_COMPLETED');
END;
