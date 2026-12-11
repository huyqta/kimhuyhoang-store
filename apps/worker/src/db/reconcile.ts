/**
 * Đối soát hai bất biến nghiệm thu. Mỗi câu chỉ đọc và trả về các dòng lệch (rỗng là khớp), cùng
 * dạng `id, warehouse_id, stored, ledger`. SQL thuần để test và `pnpm db:reconcile` (chạy qua
 * wrangler) dùng chung. Gộp hai phía bằng `UNION ALL` nên thấy cả dòng chỉ có ở một phía.
 */
export const RECONCILE_CHECKS = [
  {
    // R1: `stock.quantity` = tổng `stock_movements.quantity_change`; `id` là hàng.
    name: 'Tồn kho (stock) so với sổ kho (stock_movements)',
    sql: `SELECT product_id AS id, warehouse_id, sum(stored) AS stored, sum(ledger) AS ledger
      FROM (
        SELECT product_id, warehouse_id, quantity AS stored, 0 AS ledger FROM stock
        UNION ALL
        SELECT product_id, warehouse_id, 0, quantity_change FROM stock_movements
      )
      GROUP BY product_id, warehouse_id
      HAVING sum(stored) <> sum(ledger)`,
  },
  {
    // R11: `customers.debt_balance` = tổng `customer_debt_ledger.amount`; `id` là khách.
    name: 'Dư nợ khách (customers.debt_balance) so với sổ công nợ (customer_debt_ledger)',
    sql: `SELECT customer_id AS id, NULL AS warehouse_id, sum(stored) AS stored, sum(ledger) AS ledger
      FROM (
        SELECT id AS customer_id, debt_balance AS stored, 0 AS ledger FROM customers
        UNION ALL
        SELECT customer_id, 0, amount FROM customer_debt_ledger
      )
      GROUP BY customer_id
      HAVING sum(stored) <> sum(ledger)`,
  },
] as const
