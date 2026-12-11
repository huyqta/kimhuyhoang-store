import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { auditLogs } from '../../db/schema/documents'
import { getSettings, updateSettings } from '.'

const { deps } = testDeps()

describe('cài đặt', () => {
  it('chưa đặt thì hạn mức nợ là 0, giờ báo cáo 21; đổi từng phần giữ phần kia và ghi audit', async () => {
    const { actor } = await signIn(deps, { role: 'ADMIN' })
    expect(await getSettings(deps)).toEqual({ defaultDebtLimit: 0, dailyReportHour: 21 })

    await updateSettings(deps, actor, { defaultDebtLimit: 1_000_000 })
    await updateSettings(deps, actor, { dailyReportHour: 20 })
    const saved = await updateSettings(deps, actor, { defaultDebtLimit: 2_000_000 })

    expect(saved).toEqual({ defaultDebtLimit: 2_000_000, dailyReportHour: 20 })
    expect(await getSettings(deps)).toEqual(saved)
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.action, 'settings.update'))
    expect(logs).toHaveLength(3)
  })
})
