import type { ReactNode } from 'react'

/** Một cột của `DataTable`. */
export interface DataColumn<Row> {
  id: string
  header: string
  cell: (row: Row) => ReactNode
  /** Tiền, số lượng: căn phải, chữ số đều (docs/conventions/ui.md §2). */
  numeric?: boolean
  /** Có thì sắp xếp được theo giá trị này (khi bảng có đủ dữ liệu – `complete`). */
  sortValue?: (row: Row) => string | number
  /** Giá trị hiển thị để lọc dạng chip và nhóm theo cột này (khi bảng `complete`). Cũng dùng để sắp xếp. */
  facet?: (row: Row) => string
  /** Giá trị `facet` là đường dẫn cây "Cha › Con": lọc nhóm cha gồm cả nhóm con. */
  facetTree?: boolean
  /** Ô của dòng nhóm: tổng hợp các dòng trong nhóm (tổng tiền, tổng số lượng…). */
  aggregate?: (rows: Row[]) => ReactNode
  /** Ẩn sẵn; người dùng bật lại trong menu Cột. */
  hidden?: boolean
  /** Cột luôn hiện (tên, thao tác): không có trong menu Cột. */
  fixed?: boolean
  /** Trên điện thoại: dòng tiêu đề của thẻ, không kèm nhãn cột. */
  priority?: boolean
  className?: string
}
