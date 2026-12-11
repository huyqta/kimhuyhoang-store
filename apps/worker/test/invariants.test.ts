import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { mismatches } from './factories/reconcile'
import { createScenario } from './factories/scenario'

const STEPS = 150
const TIMEOUT_MS = 60_000

/** Số bút toán công nợ do trả hàng và do huỷ chứng từ sinh ra. */
const debtReversals = () =>
  env.DB.prepare(
    `SELECT
       count(*) FILTER (WHERE i.type = 'RETURN' AND l.amount < 0) AS returned,
       count(*) FILTER (WHERE i.type = 'SALE' AND l.amount < 0) AS cancelledSale,
       count(*) FILTER (WHERE i.type = 'RETURN' AND l.amount > 0) AS cancelledReturn
     FROM customer_debt_ledger l JOIN invoices i ON i.id = l.ref_id
     WHERE l.ref_type = 'INVOICE'`,
  ).first<Record<'returned' | 'cancelledSale' | 'cancelledReturn', number>>()

describe('bất biến: tồn kho và công nợ khớp sổ', () => {
  it.each([1, 2026])(
    'R1, R11: không lệch sau chuỗi nhập – bán – ghi nợ – thu nợ – trả – huỷ ngẫu nhiên (seed %i)',
    async (seed) => {
      const scenario = await createScenario(seed)
      const accepted = new Set<string>()

      for (let i = 1; i <= STEPS; i++) {
        const { name, accepted: ok } = await scenario.step()
        if (ok) accepted.add(name)
        expect(await mismatches(), `lệch sau bước ${String(i)} (${name})`).toEqual([])
      }

      // Kịch bản mà thao tác nào đó luôn bị từ chối thì không kiểm được gì về thao tác đó.
      expect([...accepted].sort()).toEqual([...scenario.names].sort())
      // Trả và huỷ phải trúng cả đơn ghi nợ, không chỉ đơn tiền mặt.
      const reversals = await debtReversals()
      expect(reversals?.returned).toBeGreaterThan(0)
      expect(reversals?.cancelledSale).toBeGreaterThan(0)
      expect(reversals?.cancelledReturn).toBeGreaterThan(0)
    },
    TIMEOUT_MS,
  )
})
