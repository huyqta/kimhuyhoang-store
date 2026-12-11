import { describe, expect, it } from 'vitest'
import { rateLimitKey } from './ip'

describe('khoá đếm theo địa chỉ', () => {
  it.each(['203.0.113.7', 'unknown', 'khong:phai:ip', 'fe80::1%eth0'])(
    '%s không phải IPv6 hợp lệ: giữ nguyên',
    (address) => {
      expect(rateLimitKey(address)).toBe(address)
    },
  )

  it.each([
    '2001:db8:1:2:3:4:5:6',
    '2001:0DB8:0001:0002:ffff:ffff:ffff:ffff',
    '2001:db8:1:2::',
    '2001:db8:1:2::9',
  ])('IPv6 %s rút về tiền tố /64', (address) => {
    expect(rateLimitKey(address)).toBe('2001:db8:1:2::/64')
  })

  it.each([
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['2001:db8::1:2:3:4:5', '2001:db8:0:1::/64'],
    ['::1', '0:0:0:0::/64'],
    ['::', '0:0:0:0::/64'],
    ['fe80::', 'fe80:0:0:0::/64'],
    ['64:ff9b::203.0.113.7', '64:ff9b:0:0::/64'],
  ])('dạng viết tắt %s được bung đủ trước khi cắt', (address, key) => {
    expect(rateLimitKey(address)).toBe(key)
  })

  it.each(['::ffff:203.0.113.7', '::FFFF:cb00:7107', '0:0:0:0:0:ffff:203.0.113.7'])(
    'IPv4 ánh xạ %s đếm như IPv4',
    (address) => {
      expect(rateLimitKey(address)).toBe('203.0.113.7')
    },
  )
})
