import { describe, expect, it } from 'vitest'
import { CATEGORY_NAME_MAX_LENGTH, CategoryInput, UpdateCategoryInput } from './categories'

const parseName = (name: string) => CategoryInput.parse({ name, parentId: null }).name

describe('CategoryInput', () => {
  it('cắt khoảng trắng thừa và đưa tên về một dạng Unicode', () => {
    expect(parseName('  Văn   phòng phẩm ')).toBe('Văn phòng phẩm')
    expect(parseName('Bút'.normalize('NFD'))).toBe('Bút'.normalize('NFC'))
  })

  it.each(['', '   ', 'a'.repeat(CATEGORY_NAME_MAX_LENGTH + 1)])('từ chối tên "%s"', (name) => {
    expect(CategoryInput.safeParse({ name, parentId: null }).success).toBe(false)
  })

  it('sửa một phần được, nhưng không được rỗng', () => {
    expect(UpdateCategoryInput.parse({ parentId: null })).toEqual({ parentId: null })
    expect(UpdateCategoryInput.safeParse({}).success).toBe(false)
  })
})
