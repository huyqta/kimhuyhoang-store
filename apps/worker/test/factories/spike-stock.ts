import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'

/** Nạp tồn thử, trả về mã hàng mới để các test không đụng nhau. */
export async function seedStock(quantityMilli: number): Promise<string> {
  const productId = newUuid()
  await env.DB.prepare('INSERT INTO spike_stock (product_id, quantity, updated_at) VALUES (?, ?, 0)')
    .bind(productId, quantityMilli)
    .run()
  return productId
}

export const stockOf = (productId: string) =>
  env.DB.prepare('SELECT quantity FROM spike_stock WHERE product_id = ?').bind(productId).first('quantity')

export async function movementsOf(productId: string) {
  const { results } = await env.DB.prepare(
    'SELECT invoice_id, quantity_change, quantity_after FROM spike_stock_movements WHERE product_id = ? ORDER BY rowid',
  )
    .bind(productId)
    .all()
  return results
}

export const invoiceExists = async (id: string) =>
  (await env.DB.prepare('SELECT id FROM spike_invoices WHERE id = ?').bind(id).first()) !== null
