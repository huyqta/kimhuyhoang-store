import { newUuid, type TelegramUpdate } from '@kimhuyhoang/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { addDebt, createDebtor } from '../../../test/factories/customers'
import { createUser, testDeps } from '../../../test/factories/users'
import { telegramUpdates } from '../../db/schema/telegram'
import { createInvoice } from '../sales'
import { updateSettings } from '../settings'
import { answerTelegramUpdate, cleanupTelegramUpdates, sendDailyReport } from '.'

// 10/12/2026 12:00 giờ Việt Nam.
const NOON = Date.UTC(2026, 11, 10, 5)
const HOUR = 3_600_000
const FAMILY = -100_123

const { deps, clock } = testDeps(NOON)
let sent: { chatId: number; text: string }[] = []
let nextUpdateId = 1

const bot = {
  allowedChatIds: new Set([FAMILY]),
  send: (chatId: number, text: string) => {
    sent.push({ chatId, text })
    return Promise.resolve()
  },
}

const updateWith = (text: string, chatId = FAMILY): TelegramUpdate => ({
  update_id: nextUpdateId++,
  message: { chat: { id: chatId }, text },
})

/** Gửi một lệnh từ nhóm gia đình, trả câu trả lời của bot. */
async function ask(text: string) {
  await answerTelegramUpdate(deps, bot, updateWith(text))
  return sent.at(-1)?.text ?? ''
}

async function stockedProduct(name: string, nameUnaccent: string, quantity: number, minStock = 0) {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}`, name: `Cửa hàng ${name}` })
  const warehouseId = await createWarehouse({ storeId, name: `Kho ${name}`, isDefaultForStore: true })
  const code = `M${newUuid().slice(-8)}`.toUpperCase()
  const productId = await createProduct({
    code,
    name,
    nameUnaccent,
    unit: 'bao',
    costPrice: 77_777,
    minStock,
  })
  if (quantity !== 0) await changeStock(productId, warehouseId, quantity).run()
  return { storeId, warehouseId, productId, code }
}

async function sell({ storeId, productId }: { storeId: string; productId: string }, total: number) {
  const user = await createUser({ role: 'ADMIN' })
  const seller = { ...user, userId: user.id, sessionId: '', currentStoreId: storeId }
  await createInvoice(deps, seller, {
    id: newUuid(clock.now),
    customerId: null,
    items: [{ productId, quantity: 1000, unitPrice: total, discount: 0 }],
    discount: 0,
    paidCash: total,
    paidTransfer: 0,
  })
}

beforeEach(() => {
  clock.now = NOON
  sent = []
})

describe('webhook Telegram', () => {
  it('R14: tin từ chat ngoài danh sách bị bỏ qua, không trả lời và không ghi gì', async () => {
    const update = updateWith('/no', 999)

    await answerTelegramUpdate(deps, bot, update)

    expect(sent).toEqual([])
    const saved = await db.select().from(telegramUpdates)
    expect(saved.map((row) => row.updateId)).not.toContain(update.update_id)
  })

  it('cùng một update gửi hai lần chỉ được trả lời một lần', async () => {
    const update = updateWith('/help')

    await answerTelegramUpdate(deps, bot, update)
    await answerTelegramUpdate(deps, bot, update)

    expect(sent).toHaveLength(1)
    expect(sent[0]?.chatId).toBe(FAMILY)
  })

  it('tin thường không phải lệnh, hoặc update không có tin nhắn, thì bot im lặng', async () => {
    await answerTelegramUpdate(deps, bot, updateWith('tối nay ăn gì'))
    await answerTelegramUpdate(deps, bot, { update_id: nextUpdateId++ })

    expect(sent).toEqual([])
  })

  it.each(['/help', '/start', '/khong-co-lenh-nay', '/ton'])('%s trả danh sách lệnh', async (text) => {
    const reply = await ask(text)

    expect(reply).toContain('/ton')
    expect(reply).toContain('/doanhthu')
    expect(reply).toContain('/no')
  })

  it('cron dọn update cũ hơn 7 ngày', async () => {
    const old = updateWith('/help')
    clock.now = NOON - 8 * 24 * HOUR
    await answerTelegramUpdate(deps, bot, old)
    clock.now = NOON
    const recent = updateWith('/help')
    await answerTelegramUpdate(deps, bot, recent)

    await cleanupTelegramUpdates(deps)

    const ids = (await db.select().from(telegramUpdates)).map((row) => row.updateId)
    expect(ids).toContain(recent.update_id)
    expect(ids).not.toContain(old.update_id)
  })
})

describe('/ton', () => {
  it('R9: tìm theo tên không dấu, trả tồn từng kho', async () => {
    const { productId } = await stockedProduct('Xi măng Hà Tiên', 'xi mang ha tien', 12_500)
    const other = await createWarehouse({ name: 'Kho tổng' })
    await changeStock(productId, other, 1_000_000).run()

    const reply = await ask('/ton xi mang ha')

    expect(reply).toContain('Xi măng Hà Tiên')
    expect(reply).toContain('Kho Xi măng Hà Tiên: 12,5 bao')
    expect(reply).toContain('Kho tổng: 1.000 bao')
    expect(reply).toContain('Tổng: 1.012,5 bao')
  })

  it('tìm theo mã hàng, kể cả lệnh kèm tên bot trong nhóm', async () => {
    const { code } = await stockedProduct('Gạch ống', 'gach ong', 3000)

    expect(await ask(`/ton@KhoBot ${code}`)).toContain('Gạch ống')
  })

  it('hàng chưa từng nhập thì báo hết tồn; không khớp gì thì báo không tìm thấy', async () => {
    await stockedProduct('Đinh thép', 'dinh thep', 0)

    expect(await ask('/ton dinh thep')).toContain('Tổng: 0 bao')
    expect(await ask('/ton khongcohangnay')).toContain('Không tìm thấy')
  })

  it('quá 5 mặt hàng khớp thì chỉ hiện 5 và nhắc gõ rõ hơn', async () => {
    for (let i = 1; i <= 6; i++) await stockedProduct(`Sơn lót ${String(i)}`, `son lot ${String(i)}`, 1000)

    const reply = await ask('/ton son lot')

    expect(reply).toContain('Sơn lót 5')
    expect(reply).not.toContain('Sơn lót 6')
    expect(reply).toContain('gõ rõ hơn')
  })

  it('R12: câu trả lời không có giá vốn', async () => {
    await stockedProduct('Cát vàng', 'cat vang', 2000)

    expect(await ask('/ton cat vang')).not.toContain('77.777')
  })
})

describe('/doanhthu', () => {
  it('doanh thu hôm nay của từng cửa hàng và tổng cộng', async () => {
    const first = await stockedProduct('Ngói', 'ngoi', 10_000)
    const second = await stockedProduct('Tôn', 'ton lop', 10_000)
    await sell(first, 150_000)
    await sell(second, 250_000)

    const reply = await ask('/doanhthu')

    expect(reply).toContain('10/12/2026')
    expect(reply).toContain('Cửa hàng Ngói: 150.000đ (1 hoá đơn)')
    expect(reply).toContain('Cửa hàng Tôn: 250.000đ (1 hoá đơn)')
    expect(reply).toContain('Tổng: 400.000đ (2 hoá đơn)')
    expect(reply).not.toContain('77.777')
  })
})

describe('/no', () => {
  it('R11: tổng nợ phải thu và khách nợ nhiều nhất xếp trước', async () => {
    const storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
    const small = await createDebtor(50_000_000, { name: 'Anh Tí' })
    const big = await createDebtor(50_000_000, { name: 'Cô Bảy' })
    await addDebt(small, storeId, 200_000)
    await addDebt(big, storeId, 900_000)

    const reply = await ask('/no')

    expect(reply).toContain('Tổng nợ phải thu: 1.100.000đ')
    expect(reply.indexOf('Cô Bảy: 900.000đ')).toBeGreaterThan(-1)
    expect(reply.indexOf('Cô Bảy')).toBeLessThan(reply.indexOf('Anh Tí'))
  })
})

describe('báo cáo cuối ngày', () => {
  // 21:00 giờ Việt Nam ngày 10/12/2026.
  const NINE_PM = Date.UTC(2026, 11, 10, 14)
  let report: string[] = []
  const post = (text: string) => {
    report.push(text)
    return Promise.resolve()
  }

  beforeEach(() => {
    report = []
  })

  it('gửi lúc 21 giờ theo mặc định, gồm doanh thu và hàng sắp hết', async () => {
    await sell(await stockedProduct('Ống nhựa', 'ong nhua', 10_000), 80_000)
    await stockedProduct('Keo dán', 'keo dan', 2000, 5000)

    await sendDailyReport(deps, post, NINE_PM)

    expect(report).toHaveLength(1)
    expect(report[0]).toContain('Báo cáo ngày 10/12/2026')
    expect(report[0]).toContain('Cửa hàng Ống nhựa: 80.000đ (1 hoá đơn)')
    expect(report[0]).toContain('Keo dán: còn 2 bao (tối thiểu 5)')
    expect(report[0]).not.toContain('77.777')
  })

  it('giờ khác thì không gửi', async () => {
    await sendDailyReport(deps, post, NINE_PM - HOUR)
    await sendDailyReport(deps, post, NINE_PM + HOUR)

    expect(report).toEqual([])
  })

  it('chọn 00:00 thì báo cáo doanh thu của ngày vừa hết', async () => {
    await sell(await stockedProduct('Bản lề', 'ban le', 10_000), 45_000)
    const admin = await createUser({ role: 'ADMIN' })
    const actor = { ...admin, userId: admin.id, sessionId: '', currentStoreId: null }
    await updateSettings(deps, actor, { dailyReportHour: 0 })

    // 00:00 ngày 11/12/2026 giờ Việt Nam.
    await sendDailyReport(deps, post, NINE_PM + 3 * HOUR)

    expect(report[0]).toContain('Báo cáo ngày 10/12/2026')
    expect(report[0]).toContain('Cửa hàng Bản lề: 45.000đ (1 hoá đơn)')
  })

  it('Admin đổi giờ thì báo cáo đi theo giờ mới', async () => {
    const admin = await createUser({ role: 'ADMIN' })
    const actor = { ...admin, userId: admin.id, sessionId: '', currentStoreId: null }
    await updateSettings(deps, actor, { dailyReportHour: 19 })

    await sendDailyReport(deps, post, NINE_PM)
    await sendDailyReport(deps, post, NINE_PM - 2 * HOUR)

    expect(report).toHaveLength(1)
  })
})
