import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse } from '../factories/catalog'
import { createUser } from '../factories/users'

type Row = Record<string, string | number | null>

const run = (query: string, ...values: unknown[]) =>
  env.DB.prepare(query)
    .bind(...values)
    .run()

const insert = (table: string, row: Row) => {
  const columns = Object.keys(row)
  const marks = columns.map(() => '?').join(', ')
  return run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${marks})`, ...Object.values(row))
}

const CHECK_FAILED = 'CHECK constraint failed'
const UNIQUE_FAILED = 'UNIQUE constraint failed'
const FK_FAILED = 'FOREIGN KEY constraint failed'

describe('schema khách hàng, hoá đơn, công nợ', () => {
  let storeId: string
  let warehouseId: string
  let userId: string

  beforeEach(async () => {
    storeId = await createStore()
    warehouseId = await createWarehouse({ storeId })
    userId = (await createUser()).id
  })

  const insertCustomer = async (overrides: Row = {}) => {
    const id = newUuid()
    await insert('customers', { id, code: id, name: 'Khách thử', created_at: 0, ...overrides })
    return id
  }

  /** Hoá đơn bán 100.000đ, trả đủ tiền mặt. */
  const insertInvoice = async (overrides: Row = {}) => {
    const id = newUuid()
    await insert('invoices', {
      id,
      invoice_no: id,
      store_id: storeId,
      warehouse_id: warehouseId,
      type: 'SALE',
      subtotal: 100_000,
      total: 100_000,
      paid_cash: 100_000,
      status: 'DONE',
      created_by: userId,
      created_at: 0,
      ...overrides,
    })
    return id
  }

  const insertItem = async (invoiceId: string, overrides: Row = {}) =>
    insert('invoice_items', {
      id: newUuid(),
      invoice_id: invoiceId,
      product_id: await createProduct(),
      quantity: 1000,
      unit_price: 100_000,
      cost_price: 70_000,
      line_total: 100_000,
      ...overrides,
    })

  const insertPayment = async (overrides: Row = {}) => {
    const id = newUuid()
    await insert('debt_payments', {
      id,
      doc_no: id,
      customer_id: await insertCustomer(),
      store_id: storeId,
      amount: 50_000,
      method: 'CASH',
      status: 'DONE',
      created_by: userId,
      created_at: 0,
      ...overrides,
    })
    return id
  }

  const insertApiToken = async () => {
    const id = newUuid()
    await insert('api_tokens', {
      id,
      name: 'Bot thử',
      token_hash: id,
      scopes: '[]',
      store_id: storeId,
      created_by: userId,
      created_at: 0,
    })
    return id
  }

  const insertLedger = async (overrides: Row = {}) =>
    insert('customer_debt_ledger', {
      id: newUuid(),
      customer_id: await insertCustomer(),
      store_id: storeId,
      amount: 50_000,
      balance_after: 50_000,
      ref_type: 'INVOICE',
      ref_id: newUuid(),
      created_by: userId,
      created_at: 0,
      ...overrides,
    })

  const cancel = (table: 'invoices' | 'debt_payments', id: string) =>
    run(
      `UPDATE ${table} SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = 1 WHERE id = ?`,
      userId,
      id,
    )

  describe('customers', () => {
    it('số điện thoại không trùng', async () => {
      await insertCustomer({ phone: '0901234567' })

      await expect(insertCustomer({ phone: '0901234567' })).rejects.toThrow(UNIQUE_FAILED)
    })

    it('nhiều khách không có số điện thoại được, nhưng không nhận chuỗi rỗng', async () => {
      await insertCustomer()
      await insertCustomer()

      await expect(insertCustomer({ phone: '' })).rejects.toThrow(CHECK_FAILED)
    })

    it('mã khách không trùng', async () => {
      await insertCustomer({ code: 'KH000001' })

      await expect(insertCustomer({ code: 'KH000001' })).rejects.toThrow(UNIQUE_FAILED)
    })

    it('R9: hạn mức nợ là số nguyên không âm, dư nợ là số nguyên', async () => {
      await expect(insertCustomer({ debt_limit: -1 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertCustomer({ debt_limit: 0.5 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertCustomer({ debt_balance: 0.5 })).rejects.toThrow(CHECK_FAILED)
    })
  })

  describe('invoices', () => {
    it('nhận hoá đơn trả đủ, hoá đơn ghi nợ một phần và phiếu trả', async () => {
      const saleId = await insertInvoice({ discount: 10_000, total: 90_000, paid_cash: 90_000 })
      await insertInvoice({
        customer_id: await insertCustomer(),
        paid_cash: 20_000,
        paid_transfer: 30_000,
        debt_amount: 50_000,
      })
      await insertInvoice({ type: 'RETURN', original_invoice_id: saleId })
    })

    it('R8: invoice_no không trùng', async () => {
      await insertInvoice({ invoice_no: 'HD-CH01-000001' })

      await expect(insertInvoice({ invoice_no: 'HD-CH01-000001' })).rejects.toThrow(UNIQUE_FAILED)
    })

    it('R13: gửi lại cùng id hoá đơn bị từ chối bởi khoá chính', async () => {
      const id = await insertInvoice()

      await expect(insertInvoice({ id, invoice_no: 'khac' })).rejects.toThrow(
        'UNIQUE constraint failed: invoices.id',
      )
    })

    it('type và status chỉ nhận giá trị trong đặc tả', async () => {
      await expect(insertInvoice({ type: 'EXCHANGE' })).rejects.toThrow(CHECK_FAILED)
      await expect(insertInvoice({ status: 'DRAFT' })).rejects.toThrow(CHECK_FAILED)
    })

    it('phiếu trả phải có hoá đơn gốc, hoá đơn bán thì không', async () => {
      const saleId = await insertInvoice()

      await expect(insertInvoice({ type: 'RETURN' })).rejects.toThrow(CHECK_FAILED)
      await expect(insertInvoice({ original_invoice_id: saleId })).rejects.toThrow(CHECK_FAILED)
      await expect(insertInvoice({ type: 'RETURN', original_invoice_id: 'none' })).rejects.toThrow(FK_FAILED)
    })

    it('phiếu trả không được lấy chính nó làm hoá đơn gốc', async () => {
      const id = newUuid()

      await expect(insertInvoice({ id, type: 'RETURN', original_invoice_id: id })).rejects.toThrow(
        CHECK_FAILED,
      )
    })

    it('R11: ghi nợ phải gắn với một khách hàng', async () => {
      await expect(insertInvoice({ paid_cash: 0, debt_amount: 100_000 })).rejects.toThrow(CHECK_FAILED)
    })

    it('tổng tiền = tiền hàng − giảm giá', async () => {
      await expect(insertInvoice({ discount: 10_000 })).rejects.toThrow(CHECK_FAILED)
    })

    it('tiền mặt + chuyển khoản + ghi nợ = tổng tiền', async () => {
      await expect(insertInvoice({ paid_cash: 90_000 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertInvoice({ paid_transfer: 1 })).rejects.toThrow(CHECK_FAILED)
    })

    it.each([
      { subtotal: -1, total: -1, paid_cash: -1 },
      { discount: -1, total: 100_001, paid_cash: 100_001 },
      { paid_cash: 100_001, paid_transfer: -1 },
      { subtotal: 0.5, total: 0.5, paid_cash: 0.5 },
    ])('R9: tiền là số nguyên không âm: %o', async (amounts) => {
      await expect(insertInvoice(amounts)).rejects.toThrow(CHECK_FAILED)
    })

    it('R5: thông tin huỷ đi cùng trạng thái CANCELLED', async () => {
      await expect(insertInvoice({ status: 'CANCELLED' })).rejects.toThrow(CHECK_FAILED)
      await expect(insertInvoice({ cancelled_by: userId, cancelled_at: 1 })).rejects.toThrow(CHECK_FAILED)
    })

    it('R5: hoá đơn chỉ được chuyển sang CANCELLED, không sửa và không xoá', async () => {
      const id = await insertInvoice()

      await expect(run('UPDATE invoices SET total = 0 WHERE id = ?', id)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
      await expect(run('DELETE FROM invoices WHERE id = ?', id)).rejects.toThrow('DOCUMENT_COMPLETED')
      await cancel('invoices', id)
      await expect(cancel('invoices', id)).rejects.toThrow('DOCUMENT_COMPLETED')
    })

    it.each([
      'total = 0, subtotal = 0, paid_cash = 0',
      "invoice_no = 'khac'",
      'customer_id = NULL, created_at = 9',
      'sold_at = 9',
      'api_token_id = NULL',
    ])('R5: lệnh huỷ không được sửa kèm dữ liệu khác: %s', async (change) => {
      const id = await insertInvoice({
        customer_id: await insertCustomer(),
        api_token_id: await insertApiToken(),
      })

      await expect(
        run(
          `UPDATE invoices SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = 1, ${change} WHERE id = ?`,
          userId,
          id,
        ),
      ).rejects.toThrow('DOCUMENT_COMPLETED')
    })

    it('có index (store_id, created_at) và danh sách theo cửa hàng dùng index đó', async () => {
      const { results } = await env.DB.prepare(
        'EXPLAIN QUERY PLAN SELECT * FROM invoices WHERE store_id = ? ORDER BY created_at DESC LIMIT 20',
      )
        .bind('s')
        .all<{ detail: string }>()

      const plan = results.map((row) => row.detail).join(' ')
      expect(plan).toContain('USING INDEX invoices_by_store')
      expect(plan).not.toContain('SCAN')
    })
  })

  describe('invoice_items', () => {
    it('nhận dòng hàng hợp lệ', async () => {
      await insertItem(await insertInvoice(), { quantity: 2500, discount: 5000, line_total: 245_000 })
    })

    it.each([
      { quantity: 0 },
      { quantity: -1000 },
      { quantity: 1.5 },
      { unit_price: -1 },
      { discount: -1 },
      { cost_price: 0.5 },
      { line_total: -1 },
    ])('R9: từ chối số lượng hoặc tiền không hợp lệ: %o', async (values) => {
      await expect(insertItem(await insertInvoice(), values)).rejects.toThrow(CHECK_FAILED)
    })

    it('dòng hàng phải thuộc một hoá đơn có thật', async () => {
      await expect(insertItem('none')).rejects.toThrow(FK_FAILED)
    })

    it('R5: không sửa, xoá dòng hàng; không thêm dòng vào hoá đơn đã huỷ', async () => {
      const id = await insertInvoice()
      await insertItem(id)

      await expect(run('UPDATE invoice_items SET quantity = 2000 WHERE invoice_id = ?', id)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
      await expect(run('DELETE FROM invoice_items WHERE invoice_id = ?', id)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
      await cancel('invoices', id)
      await expect(insertItem(id)).rejects.toThrow('DOCUMENT_COMPLETED')
    })
  })

  describe('debt_payments', () => {
    it('nhận phiếu thu tiền mặt và chuyển khoản', async () => {
      await insertPayment()
      await insertPayment({ method: 'TRANSFER' })
    })

    it('R8: doc_no không trùng', async () => {
      await insertPayment({ doc_no: 'PT-CH01-000001' })

      await expect(insertPayment({ doc_no: 'PT-CH01-000001' })).rejects.toThrow(UNIQUE_FAILED)
    })

    it('R13: gửi lại cùng id phiếu thu bị từ chối bởi khoá chính', async () => {
      const id = await insertPayment()

      await expect(insertPayment({ id, doc_no: 'khac' })).rejects.toThrow(
        'UNIQUE constraint failed: debt_payments.id',
      )
    })

    it('method và status chỉ nhận giá trị trong đặc tả', async () => {
      await expect(insertPayment({ method: 'CARD' })).rejects.toThrow(CHECK_FAILED)
      await expect(insertPayment({ status: 'DRAFT' })).rejects.toThrow(CHECK_FAILED)
    })

    it('R9: số tiền thu là số nguyên dương', async () => {
      await expect(insertPayment({ amount: 0 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertPayment({ amount: -1 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertPayment({ amount: 0.5 })).rejects.toThrow(CHECK_FAILED)
    })

    it('R5: phiếu thu chỉ được chuyển sang CANCELLED, không sửa và không xoá', async () => {
      const id = await insertPayment()

      await expect(run('UPDATE debt_payments SET amount = 1 WHERE id = ?', id)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
      await expect(run('DELETE FROM debt_payments WHERE id = ?', id)).rejects.toThrow('DOCUMENT_COMPLETED')
      await expect(run(`UPDATE debt_payments SET status = 'CANCELLED' WHERE id = ?`, id)).rejects.toThrow(
        CHECK_FAILED,
      )
      await cancel('debt_payments', id)
      await expect(cancel('debt_payments', id)).rejects.toThrow('DOCUMENT_COMPLETED')
    })

    it.each(['amount = 1', 'api_token_id = NULL'])(
      'R5: lệnh huỷ phiếu thu không được sửa kèm dữ liệu khác: %s',
      async (change) => {
        const id = await insertPayment({ api_token_id: await insertApiToken() })

        await expect(
          run(
            `UPDATE debt_payments SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = 1, ${change} WHERE id = ?`,
            userId,
            id,
          ),
        ).rejects.toThrow('DOCUMENT_COMPLETED')
      },
    )
  })

  describe('customer_debt_ledger', () => {
    it('R11: nhận dòng ghi nợ, thu nợ, điều chỉnh', async () => {
      await insertLedger()
      await insertLedger({ amount: -50_000, balance_after: 0, ref_type: 'PAYMENT' })
      await insertLedger({ ref_type: 'ADJUSTMENT' })
    })

    it('R11: số tiền phát sinh là số nguyên khác 0', async () => {
      await expect(insertLedger({ amount: 0 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertLedger({ amount: 0.5 })).rejects.toThrow(CHECK_FAILED)
      await expect(insertLedger({ balance_after: 0.5 })).rejects.toThrow(CHECK_FAILED)
    })

    it('R11: sổ công nợ chỉ thêm, không sửa và không xoá', async () => {
      await insertLedger()

      await expect(run('UPDATE customer_debt_ledger SET amount = 1')).rejects.toThrow('DOCUMENT_COMPLETED')
      await expect(run('DELETE FROM customer_debt_ledger')).rejects.toThrow('DOCUMENT_COMPLETED')
    })

    it('ref_type chỉ nhận giá trị trong đặc tả', async () => {
      await expect(insertLedger({ ref_type: 'OTHER' })).rejects.toThrow(CHECK_FAILED)
    })

    it('sổ nợ của một khách tra bằng index, không quét cả bảng', async () => {
      const { results } = await env.DB.prepare(
        `EXPLAIN QUERY PLAN SELECT * FROM customer_debt_ledger
         WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20`,
      )
        .bind('c')
        .all<{ detail: string }>()

      const plan = results.map((row) => row.detail).join(' ')
      expect(plan).toContain('USING INDEX customer_debt_ledger_by_customer')
      expect(plan).not.toContain('SCAN')
    })
  })
})
