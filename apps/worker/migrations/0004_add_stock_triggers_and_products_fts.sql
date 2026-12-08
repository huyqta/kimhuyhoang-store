-- R3: chặn tồn âm khi kho không cho phép. Dùng AFTER chứ không BEFORE: BEFORE INSERT vẫn chạy
-- khi upsert rơi vào nhánh UPDATE, nên chặn nhầm mọi lệnh trừ tồn (dòng đề xuất mang số âm).
CREATE TRIGGER `stock_no_negative_insert` AFTER INSERT ON `stock`
WHEN NEW.`quantity` < 0
	AND (SELECT `allow_negative_stock` FROM `warehouses` WHERE `id` = NEW.`warehouse_id`) = 0
BEGIN
	SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;
--> statement-breakpoint
-- Chỉ chặn khi tồn giảm: kho đang âm (vừa tắt cho phép tồn âm) vẫn phải nhập bù được.
CREATE TRIGGER `stock_no_negative_update` AFTER UPDATE OF `quantity` ON `stock`
WHEN NEW.`quantity` < 0 AND NEW.`quantity` < OLD.`quantity`
	AND (SELECT `allow_negative_stock` FROM `warehouses` WHERE `id` = NEW.`warehouse_id`) = 0
BEGIN
	SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;
--> statement-breakpoint
-- External content: chỉ mục trỏ vào rowid của products, dữ liệu không bị lưu hai lần.
CREATE VIRTUAL TABLE `products_fts` USING fts5(`code`, `barcode`, `name_unaccent`, content='products');
--> statement-breakpoint
CREATE TRIGGER `products_fts_insert` AFTER INSERT ON `products`
BEGIN
	INSERT INTO `products_fts` (`rowid`, `code`, `barcode`, `name_unaccent`)
	VALUES (NEW.`rowid`, NEW.`code`, NEW.`barcode`, NEW.`name_unaccent`);
END;
--> statement-breakpoint
CREATE TRIGGER `products_fts_delete` AFTER DELETE ON `products`
BEGIN
	INSERT INTO `products_fts` (`products_fts`, `rowid`, `code`, `barcode`, `name_unaccent`)
	VALUES ('delete', OLD.`rowid`, OLD.`code`, OLD.`barcode`, OLD.`name_unaccent`);
END;
--> statement-breakpoint
-- UPDATE OF: đổi giá hay trạng thái không tốn thêm dòng ghi cho chỉ mục.
CREATE TRIGGER `products_fts_update` AFTER UPDATE OF `code`, `barcode`, `name_unaccent` ON `products`
BEGIN
	INSERT INTO `products_fts` (`products_fts`, `rowid`, `code`, `barcode`, `name_unaccent`)
	VALUES ('delete', OLD.`rowid`, OLD.`code`, OLD.`barcode`, OLD.`name_unaccent`);
	INSERT INTO `products_fts` (`rowid`, `code`, `barcode`, `name_unaccent`)
	VALUES (NEW.`rowid`, NEW.`code`, NEW.`barcode`, NEW.`name_unaccent`);
END;
