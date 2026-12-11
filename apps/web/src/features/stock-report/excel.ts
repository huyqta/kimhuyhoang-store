import { type ExcelColumn, excelSheet, type StockLine, type StockMovementReport } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'
import { productExcelColumns } from '../../lib/excel-columns'

type MovementLine = StockMovementReport['items'][number]

const text = t.stockReport.columns

/** R12: nhân viên không có cột giá vốn và giá trị tồn (API cũng không gửi). */
export function stockSheet(lines: StockLine[], showCost: boolean) {
  const costs: ExcelColumn<StockLine>[] = [
    { header: text.costPrice, format: 'money', value: (line) => ('costPrice' in line ? line.costPrice : '') },
    {
      header: text.stockValue,
      format: 'money',
      value: (line) => ('stockValue' in line ? line.stockValue : ''),
    },
  ]
  return excelSheet<StockLine>(
    t.stockReport.stockTab,
    [
      ...productExcelColumns<StockLine>(),
      { header: text.warehouse, value: (line) => line.warehouseName },
      { header: t.stockReport.store, value: (line) => line.storeName ?? t.stockReport.centralWarehouse },
      { header: text.quantity, format: 'quantity', value: (line) => line.quantity },
      ...(showCost ? costs : []),
    ],
    lines,
  )
}

export function movementSheet(lines: MovementLine[]) {
  return excelSheet<MovementLine>(
    t.stockReport.movementTab,
    [
      ...productExcelColumns<MovementLine>(),
      { header: text.opening, format: 'quantity', value: (line) => line.openingQuantity },
      { header: text.incoming, format: 'quantity', value: (line) => line.inQuantity },
      { header: text.outgoing, format: 'quantity', value: (line) => line.outQuantity },
      { header: text.closing, format: 'quantity', value: (line) => line.closingQuantity },
    ],
    lines,
  )
}
