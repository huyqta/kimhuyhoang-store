import type { ExcelColumn } from '@kimhuyhoang/shared'
import { t } from '../i18n/vi'

/** Ba cột nhận diện hàng hoá, đứng đầu mọi bảng theo mặt hàng. */
export function productExcelColumns<
  Row extends { code: string; name: string; unit: string },
>(): ExcelColumn<Row>[] {
  return [
    { header: t.products.code, value: (row) => row.code },
    { header: t.stockReport.columns.product, value: (row) => row.name },
    { header: t.products.unit, value: (row) => row.unit },
  ]
}
