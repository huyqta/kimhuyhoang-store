// Đổi dòng dữ liệu thành ô Excel có kiểu. Không phụ thuộc thư viện: web đưa kết quả cho SheetJS.
import { DAY_MS, VN_OFFSET_MS } from './time'

type ExcelFormat = 'money' | 'quantity' | 'count' | 'date' | 'month'

export interface ExcelColumn<Row> {
  header: string
  /** Cách hiện giá trị số; bỏ trống với cột chữ. `date`, `month` nhận Unix ms. */
  format?: ExcelFormat
  /** Trả về chữ thì ô là chữ, kể cả ở cột số (ví dụ nhãn của dòng tổng cộng). */
  value: (row: Row) => string | number
}

type ExcelCell = { t: 's'; v: string } | { t: 'n'; v: number; z: string }

export interface ExcelSheet {
  name: string
  /** Dòng đầu là tiêu đề cột. */
  rows: ExcelCell[][]
}

const WHOLE = '#,##0'
const QUANTITY_SCALE = 1000
/** Số thứ tự ngày của 01/01/1970 trong Excel. */
const EXCEL_UNIX_EPOCH = 25_569

/** Excel không có múi giờ: ghi thẳng ngày theo giờ Việt Nam. */
const excelDay = (timestamp: number) => Math.floor((timestamp + VN_OFFSET_MS) / DAY_MS) + EXCEL_UNIX_EPOCH

const NUMBER_CELLS: Record<ExcelFormat, (value: number) => { v: number; z: string }> = {
  money: (value) => ({ v: value, z: '#,##0"đ"' }),
  // R9: chỉ đổi sang số lẻ để Excel hiển thị, ứng dụng không tính gì trên số này.
  // `#,##0.###` để lại dấu thập phân thừa ở số tròn nên số tròn dùng định dạng riêng.
  quantity: (milli) => ({
    v: milli / QUANTITY_SCALE,
    z: milli % QUANTITY_SCALE === 0 ? WHOLE : `${WHOLE}.###`,
  }),
  count: (value) => ({ v: value, z: WHOLE }),
  date: (timestamp) => ({ v: excelDay(timestamp), z: 'dd/mm/yyyy' }),
  month: (timestamp) => ({ v: excelDay(timestamp), z: 'mm/yyyy' }),
}

const text = (value: string): ExcelCell => ({ t: 's', v: value })

function cellOf(value: string | number, format: ExcelFormat = 'count'): ExcelCell {
  return typeof value === 'string' ? text(value) : { t: 'n', ...NUMBER_CELLS[format](value) }
}

export function excelSheet<Row>(name: string, columns: ExcelColumn<Row>[], rows: Row[]): ExcelSheet {
  return {
    name,
    rows: [
      columns.map((column) => text(column.header)),
      ...rows.map((row) => columns.map((column) => cellOf(column.value(row), column.format))),
    ],
  }
}
