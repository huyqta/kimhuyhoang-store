import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

describe('settings.daily_report_hour', () => {
  const save = (hour: number) =>
    env.DB.prepare(
      `INSERT OR REPLACE INTO settings (id, default_debt_limit, daily_report_hour, updated_at)
       VALUES ('app', 0, ${String(hour)}, 0)`,
    ).run()

  it.each([-1, 24, 8.5])('DB từ chối giờ %s', async (hour) => {
    await expect(save(hour)).rejects.toThrow(/settings_daily_report_hour_valid/)
  })

  it('dòng cài đặt không ghi giờ thì nhận 21 giờ', async () => {
    await env.DB.prepare(
      "INSERT OR REPLACE INTO settings (id, default_debt_limit, updated_at) VALUES ('app', 0, 0)",
    ).run()

    const row = await env.DB.prepare('SELECT daily_report_hour AS hour FROM settings').first()

    expect(row).toEqual({ hour: 21 })
  })
})
