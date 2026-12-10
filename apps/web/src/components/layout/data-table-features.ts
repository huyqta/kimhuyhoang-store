import {
  type Column,
  type RowData,
  columnFacetingFeature,
  columnFilteringFeature,
  columnGroupingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createGroupedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
} from '@tanstack/react-table'

// Lọc chip: giữ dòng có giá trị nằm trong các lựa chọn đã tick (chưa tick gì thì không lọc).
// `filterValue` do chính DataTable đặt (mảng chuỗi), không đến từ ngoài.
const inSelection = Object.assign(
  (row: { getValue: (columnId: string) => unknown }, columnId: string, filterValue: unknown) =>
    !Array.isArray(filterValue) || filterValue.length === 0 || filterValue.includes(row.getValue(columnId)),
  { autoRemove: (value: unknown) => !Array.isArray(value) || value.length === 0 },
)

/** Ngăn cấp trong giá trị dạng cây ("Đồ uống › Cà phê"). */
export const PATH_SEPARATOR = ' › '

// Như `inSelection`, nhưng chọn nhóm cha thì giữ cả dòng thuộc nhóm con.
const inSubtree = Object.assign(
  (row: { getValue: (columnId: string) => unknown }, columnId: string, filterValue: unknown) => {
    if (!Array.isArray(filterValue) || filterValue.length === 0) return true
    const value = row.getValue(columnId)
    return (
      typeof value === 'string' &&
      filterValue.some(
        (selected) =>
          typeof selected === 'string' && (value === selected || value.startsWith(selected + PATH_SEPARATOR)),
      )
    )
  },
  { autoRemove: inSelection.autoRemove },
)

export const features = tableFeatures({
  columnVisibilityFeature,
  rowSortingFeature,
  columnFilteringFeature,
  columnFacetingFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
  filterFns: { inSelection, inSubtree },
})

export type GridColumn<Row extends RowData> = Column<typeof features, Row>
