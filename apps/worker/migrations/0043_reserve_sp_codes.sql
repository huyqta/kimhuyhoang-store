-- Dạng `SP` + chữ số chỉ do hệ thống cấp. Thêm hàng và nhập Excel bị Zod chặn; sửa hàng gửi lại cả mã đang có nên phải so với mã cũ, ngay trong câu ghi (R4).
CREATE TRIGGER `products_code_reserved` BEFORE UPDATE OF `code` ON `products`
WHEN NEW.`code` <> OLD.`code` AND NEW.`code` GLOB 'SP[0-9]*' AND substr(NEW.`code`, 3) NOT GLOB '*[^0-9]*'
BEGIN
  SELECT RAISE(ABORT, 'RESERVED_PRODUCT_CODE');
END;
--> statement-breakpoint
-- Không còn đổi sang mã `SP` mới được, nên bộ đếm chỉ cần trigger lúc thêm.
DROP TRIGGER `products_code_counter_update`;
