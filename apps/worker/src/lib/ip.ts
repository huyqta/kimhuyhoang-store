// Một máy IPv6 thường có cả dải /64 và đổi địa chỉ tuỳ ý, nên giới hạn phải đếm theo tiền tố.
export function rateLimitKey(address: string): string {
  const url = `http://[${address}]`
  if (!URL.canParse(url)) return address

  // URL viết lại về dạng chuẩn: chữ thường, bỏ số 0 đầu, đuôi IPv4 thành hai nhóm hex.
  const [head, tail] = new URL(url).hostname.slice(1, -1).split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros = Array.from({ length: 8 - left.length - right.length }, () => '0')
  const groups = [...left, ...zeros, ...right]

  // IPv4 ánh xạ (::ffff:a.b.c.d): cắt /64 sẽ gộp mọi máy IPv4 vào chung một bộ đếm.
  if (groups.slice(0, 6).join(':') === '0:0:0:0:0:ffff') {
    return groups
      .slice(6)
      .flatMap((group) => {
        const value = Number(`0x${group}`)
        return [value >> 8, value & 0xff]
      })
      .join('.')
  }
  return `${groups.slice(0, 4).join(':')}::/64`
}
