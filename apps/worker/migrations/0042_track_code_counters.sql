-- R4: mã đã từng dùng không được cấp lại. Trigger đẩy bộ đếm lên trong chính câu ghi, nên mã gõ tay, mã tự sinh và nhập Excel đều được tính; xoá hay đổi mã không kéo bộ đếm xuống.
CREATE TRIGGER `customers_code_counter_insert` AFTER INSERT ON `customers`
WHEN NEW.`code` >= 'KH' AND NEW.`code` < 'KI' AND length(NEW.`code`) <= 17 AND substr(NEW.`code`, 3) NOT GLOB '*[^0-9]*'
BEGIN
  INSERT INTO `code_counters` (`prefix`, `last_no`) VALUES ('KH', CAST(substr(NEW.`code`, 3) AS INTEGER))
  ON CONFLICT (`prefix`) DO UPDATE SET `last_no` = max(`last_no`, excluded.`last_no`);
END;
--> statement-breakpoint
CREATE TRIGGER `products_code_counter_insert` AFTER INSERT ON `products`
WHEN NEW.`code` >= 'SP' AND NEW.`code` < 'SQ' AND length(NEW.`code`) <= 17 AND substr(NEW.`code`, 3) NOT GLOB '*[^0-9]*'
BEGIN
  INSERT INTO `code_counters` (`prefix`, `last_no`) VALUES ('SP', CAST(substr(NEW.`code`, 3) AS INTEGER))
  ON CONFLICT (`prefix`) DO UPDATE SET `last_no` = max(`last_no`, excluded.`last_no`);
END;
--> statement-breakpoint
CREATE TRIGGER `products_code_counter_update` AFTER UPDATE OF `code` ON `products`
WHEN NEW.`code` >= 'SP' AND NEW.`code` < 'SQ' AND length(NEW.`code`) <= 17 AND substr(NEW.`code`, 3) NOT GLOB '*[^0-9]*'
BEGIN
  INSERT INTO `code_counters` (`prefix`, `last_no`) VALUES ('SP', CAST(substr(NEW.`code`, 3) AS INTEGER))
  ON CONFLICT (`prefix`) DO UPDATE SET `last_no` = max(`last_no`, excluded.`last_no`);
END;
--> statement-breakpoint
-- Dữ liệu đang có: bộ đếm bắt đầu từ mã lớn nhất hiện tại. Mã đã xoá trước đây không còn dấu vết.
INSERT INTO `code_counters` (`prefix`, `last_no`)
SELECT 'KH', CAST(substr(`code`, 3) AS INTEGER) FROM `customers`
WHERE `code` >= 'KH' AND `code` < 'KI' AND length(`code`) <= 17 AND substr(`code`, 3) NOT GLOB '*[^0-9]*'
ORDER BY 2 DESC LIMIT 1
ON CONFLICT (`prefix`) DO UPDATE SET `last_no` = max(`last_no`, excluded.`last_no`);
--> statement-breakpoint
INSERT INTO `code_counters` (`prefix`, `last_no`)
SELECT 'SP', CAST(substr(`code`, 3) AS INTEGER) FROM `products`
WHERE `code` >= 'SP' AND `code` < 'SQ' AND length(`code`) <= 17 AND substr(`code`, 3) NOT GLOB '*[^0-9]*'
ORDER BY 2 DESC LIMIT 1
ON CONFLICT (`prefix`) DO UPDATE SET `last_no` = max(`last_no`, excluded.`last_no`);
