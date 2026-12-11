import {
  formatMoney,
  formatQuantity,
  type LowStockList,
  type StockLine,
  type StockMovementReport,
} from '@kimhuyhoang/shared'
import type { DataColumn } from '../../../components/layout/data-table'
import { Badge } from '../../../components/ui/badge'
import { t } from '../../../i18n/vi'

type LowStockLine = LowStockList['items'][number]
type MovementLine = StockMovementReport['items'][number]

const columnText = t.stockReport.columns

interface ProductRow {
  code: string
  name: string
  unit: string
}

export const searchTextOf = ({ code, name }: ProductRow) => `${code} ${name}`

function productColumn<Row extends ProductRow>(inactive?: (row: Row) => boolean): DataColumn<Row> {
  return {
    id: 'name',
    header: columnText.product,
    cell: (row) => (
      <div className="min-w-44">
        <p className="font-medium break-words">
          {row.name}
          {inactive?.(row) && <Badge className="ml-2">{t.products.inactive}</Badge>}
        </p>
        <p className="text-xs text-muted">{row.code}</p>
      </div>
    ),
    sortValue: (row) => row.name,
    fixed: true,
    priority: true,
  }
}

function quantityColumn<Row extends ProductRow>(
  id: string,
  header: string,
  valueOf: (row: Row) => number,
): DataColumn<Row> {
  return {
    id,
    header,
    cell: (row) => `${formatQuantity(valueOf(row))} ${row.unit}`,
    sortValue: valueOf,
    numeric: true,
  }
}

// R12: API chỉ gửi giá vốn cho Admin.
const costOf = (line: StockLine) => ('costPrice' in line ? line.costPrice : 0)
const valueOf = (line: StockLine) => ('stockValue' in line ? line.stockValue : 0)

function moneyColumn(
  id: string,
  header: string,
  amountOf: (line: StockLine) => number,
): DataColumn<StockLine> {
  return { id, header, cell: (line) => formatMoney(amountOf(line)), sortValue: amountOf, numeric: true }
}

/** Nhân viên không có cột giá vốn và giá trị tồn (R12). */
export function stockColumns(showCost: boolean): DataColumn<StockLine>[] {
  const warehouseOf = (line: StockLine) => line.warehouseName
  return [
    productColumn<StockLine>((line) => !line.isActive),
    {
      id: 'warehouse',
      header: columnText.warehouse,
      cell: (line) => (
        <>
          <p>{warehouseOf(line)}</p>
          <p className="text-xs text-muted">{line.storeName ?? t.stockReport.centralWarehouse}</p>
        </>
      ),
      sortValue: warehouseOf,
    },
    quantityColumn<StockLine>('quantity', columnText.quantity, (line) => line.quantity),
    ...(showCost
      ? [
          moneyColumn('costPrice', columnText.costPrice, costOf),
          moneyColumn('stockValue', columnText.stockValue, valueOf),
        ]
      : []),
  ]
}

export const lowStockColumns: DataColumn<LowStockLine>[] = [
  productColumn<LowStockLine>(),
  quantityColumn<LowStockLine>('quantity', columnText.quantity, (line) => line.quantity),
  quantityColumn<LowStockLine>('minStock', columnText.minStock, (line) => line.minStock),
  quantityColumn<LowStockLine>('shortfall', columnText.shortfall, (line) => line.minStock - line.quantity),
]

export const movementColumns: DataColumn<MovementLine>[] = [
  productColumn<MovementLine>((line) => !line.isActive),
  quantityColumn<MovementLine>('opening', columnText.opening, (line) => line.openingQuantity),
  quantityColumn<MovementLine>('in', columnText.incoming, (line) => line.inQuantity),
  quantityColumn<MovementLine>('out', columnText.outgoing, (line) => line.outQuantity),
  quantityColumn<MovementLine>('closing', columnText.closing, (line) => line.closingQuantity),
]
