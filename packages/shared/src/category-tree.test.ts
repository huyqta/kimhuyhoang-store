import { describe, expect, it } from 'vitest'
import { flattenCategoryTree, withoutSubtree } from './category-tree'

const category = (id: string, name: string, parentId: string | null = null) => ({ id, name, parentId })

const items = [
  category('but', 'Bút', 'vpp'),
  category('vpp', 'Văn phòng phẩm'),
  category('bi', 'Bút bi', 'but'),
  category('do-uong', 'Đồ uống'),
  category('ao', 'Áo'),
]

const outline = (rows: { name: string; depth: number }[]) => rows.map((row) => [row.name, row.depth])

describe('flattenCategoryTree', () => {
  it('xếp con ngay dưới cha, anh em theo thứ tự chữ cái tiếng Việt', () => {
    expect(outline(flattenCategoryTree(items))).toEqual([
      ['Áo', 0],
      ['Đồ uống', 0],
      ['Văn phòng phẩm', 0],
      ['Bút', 1],
      ['Bút bi', 2],
    ])
  })

  it('nhóm có cha không nằm trong danh sách được coi là nhóm gốc', () => {
    expect(outline(flattenCategoryTree([category('a', 'Mồ côi', 'khong-co')]))).toEqual([['Mồ côi', 0]])
  })

  it('danh sách rỗng', () => {
    expect(flattenCategoryTree([])).toEqual([])
  })
})

describe('withoutSubtree', () => {
  it('bỏ nhóm và mọi nhóm con cháu của nó', () => {
    const rows = withoutSubtree(flattenCategoryTree(items), 'but')

    expect(rows.map((row) => row.id)).toEqual(['ao', 'do-uong', 'vpp'])
  })

  it('id không có trong cây thì giữ nguyên', () => {
    const tree = flattenCategoryTree(items)

    expect(withoutSubtree(tree, 'khong-co')).toEqual(tree)
  })
})
