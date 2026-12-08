-- name_key có DEFAULT '' chỉ để ALTER TABLE thêm được cột; đường ghi nào quên cột này phải bị chặn.
CREATE TRIGGER `categories_name_key_insert` BEFORE INSERT ON `categories`
WHEN NEW.`name_key` = ''
BEGIN
  SELECT RAISE(ABORT, 'CATEGORY_NAME_KEY_REQUIRED');
END;--> statement-breakpoint
CREATE TRIGGER `categories_name_key_update` BEFORE UPDATE ON `categories`
WHEN NEW.`name_key` = ''
BEGIN
  SELECT RAISE(ABORT, 'CATEGORY_NAME_KEY_REQUIRED');
END;
