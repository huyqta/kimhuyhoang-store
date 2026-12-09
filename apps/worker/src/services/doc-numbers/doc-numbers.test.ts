import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, db } from '../../../test/factories/catalog'
import { createTestDocsTable, saveTestDoc } from '../../../test/factories/documents'
import { docCounters } from '../../db/schema/documents'

beforeAll(createTestDocsTable)

describe('buildDocNumber', () => {
  it('R8: mỗi loại chứng từ có tiền tố, mã cửa hàng và số 6 chữ số', async () => {
    const storeId = await createStore({ code: 'CH01' })

    const numbers = []
    for (const type of ['HD', 'PN', 'PX', 'CK', 'TH', 'PT'] as const) {
      numbers.push(await saveTestDoc(storeId, type))
    }

    expect(numbers).toEqual([
      'HD-CH01-000001',
      'PN-CH01-000001',
      'PX-CH01-000001',
      'CK-CH01-000001',
      'TH-CH01-000001',
      'PT-CH01-000001',
    ])
  })

  it('R8: số tăng dần, đếm riêng theo cửa hàng và loại', async () => {
    const first = await createStore({ code: 'CH02' })
    const second = await createStore({ code: 'CH03' })

    expect(await saveTestDoc(first, 'HD')).toBe('HD-CH02-000001')
    expect(await saveTestDoc(first, 'HD')).toBe('HD-CH02-000002')
    expect(await saveTestDoc(second, 'HD')).toBe('HD-CH03-000001')
    expect(await saveTestDoc(first, 'PN')).toBe('PN-CH02-000001')
  })

  it('R8: quá 999999 thì số dài thêm, không bị cắt', async () => {
    const storeId = await createStore({ code: 'CH04' })
    await db.insert(docCounters).values({ storeId, docType: 'HD', lastNo: 999_999 })

    expect(await saveTestDoc(storeId, 'HD')).toBe('HD-CH04-1000000')
  })

  it('R2, R8: batch chứng từ lỗi thì không mất số', async () => {
    const storeId = await createStore({ code: 'CH05' })
    const id = '01900000-0000-7000-8000-000000000005'
    await saveTestDoc(storeId, 'HD', id)

    await expect(saveTestDoc(storeId, 'HD', id)).rejects.toThrow('UNIQUE constraint failed')

    expect(await saveTestDoc(storeId, 'HD')).toBe('HD-CH05-000002')
  })

  it('R8: cửa hàng không tồn tại thì không lưu được chứng từ', async () => {
    await expect(saveTestDoc('khong-co', 'HD')).rejects.toThrow('FOREIGN KEY constraint failed')
  })
})
