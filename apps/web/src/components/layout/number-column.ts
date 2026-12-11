import { formatMoney } from '@kimhuyhoang/shared'
import type { DataColumn } from './data-table-types'

/** Cột số của báo cáo: căn phải, sắp theo giá trị; mặc định hiện dạng tiền. */
export function numberColumn<Row>(
  id: string,
  header: string,
  valueOf: (row: Row) => number,
  format: (value: number) => string = formatMoney,
): DataColumn<Row> {
  return { id, header, cell: (row) => format(valueOf(row)), sortValue: valueOf, numeric: true }
}
