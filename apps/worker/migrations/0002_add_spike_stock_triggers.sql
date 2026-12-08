-- R3: chặn tồn âm. Dùng AFTER chứ không BEFORE: BEFORE INSERT vẫn chạy khi upsert rơi vào
-- nhánh UPDATE, nên chặn nhầm mọi lệnh trừ tồn (dòng đề xuất mang số âm).
CREATE TRIGGER `spike_stock_no_negative_insert` AFTER INSERT ON `spike_stock`
WHEN NEW.`quantity` < 0
BEGIN
	SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;
--> statement-breakpoint
CREATE TRIGGER `spike_stock_no_negative_update` AFTER UPDATE OF `quantity` ON `spike_stock`
WHEN NEW.`quantity` < 0
BEGIN
	SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;
