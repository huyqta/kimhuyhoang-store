/** Bỏ dấu, chữ thường, đ → d: dùng cho `products.name_unaccent` và từ khoá tìm kiếm. */
export const normalizeVietnamese = (value: string): string =>
  // NFD tách dấu thành ký tự tổ hợp; riêng đ không tách được nên thay tay.
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd')
