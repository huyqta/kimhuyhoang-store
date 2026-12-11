import { formatMoney, formatQuantity, type SalesSummary, type StoreComparison } from '@kimhuyhoang/shared'

// Chữ bot gửi cho người dùng. R12: không dòng nào có giá vốn hay lãi.

export const HELP = [
  'Các lệnh:',
  '/ton <mã hoặc tên hàng> – tồn kho',
  '/doanhthu – doanh thu hôm nay theo cửa hàng',
  '/no – khách đang nợ',
].join('\n')

interface ProductStock {
  code: string
  name: string
  unit: string
  warehouses: { warehouseName: string; quantity: number }[]
}

const stockBlock = ({ code, name, unit, warehouses }: ProductStock) => {
  const total = warehouses.reduce((sum, line) => sum + line.quantity, 0)
  return [
    `${name} (${code})`,
    ...warehouses.map((line) => `- ${line.warehouseName}: ${formatQuantity(line.quantity)} ${unit}`),
    `Tổng: ${formatQuantity(total)} ${unit}`,
  ].join('\n')
}

export function stockMessage(query: string, products: ProductStock[], hasMore: boolean): string {
  if (products.length === 0) return `Không tìm thấy hàng nào khớp "${query}".`
  const more = hasMore ? ['Còn mặt hàng khác cũng khớp, hãy gõ rõ hơn.'] : []
  return [...products.map(stockBlock), ...more].join('\n\n')
}

const salesLine = (label: string, { revenue, invoiceCount, returnTotal }: SalesSummary) => {
  const returned = returnTotal > 0 ? `, hàng trả ${formatMoney(returnTotal)}` : ''
  return `${label}: ${formatMoney(revenue)} (${String(invoiceCount)} hoá đơn)${returned}`
}

export function salesMessage(stores: StoreComparison['items']): string {
  const total = stores.reduce<SalesSummary>(
    (sum, store) => ({
      revenue: sum.revenue + store.revenue,
      invoiceCount: sum.invoiceCount + store.invoiceCount,
      returnTotal: sum.returnTotal + store.returnTotal,
    }),
    { revenue: 0, invoiceCount: 0, returnTotal: 0 },
  )
  return [...stores.map((store) => salesLine(store.storeName, store)), salesLine('Tổng', total)].join('\n')
}

export function debtMessage(total: number, debtors: { name: string; debtBalance: number }[]): string {
  if (debtors.length === 0) return 'Không có khách nào đang nợ.'
  return [
    `Tổng nợ phải thu: ${formatMoney(total)}`,
    'Khách nợ nhiều nhất:',
    ...debtors.map((debtor, i) => `${String(i + 1)}. ${debtor.name}: ${formatMoney(debtor.debtBalance)}`),
  ].join('\n')
}

interface LowStock {
  count: number
  items: { name: string; unit: string; quantity: number; minStock: number }[]
}

export function lowStockMessage({ count, items }: LowStock): string {
  if (count === 0) return 'Không có mặt hàng nào sắp hết.'
  const rest = count - items.length
  return [
    `Hàng sắp hết (${String(count)}):`,
    ...items.map(
      (item) =>
        `- ${item.name}: còn ${formatQuantity(item.quantity)} ${item.unit} (tối thiểu ${formatQuantity(item.minStock)})`,
    ),
    ...(rest > 0 ? [`… và ${String(rest)} mặt hàng khác.`] : []),
  ].join('\n')
}
