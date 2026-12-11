'use client'

import { useQuery } from '@tanstack/react-query'
import { type ComponentType, createElement } from 'react'
import { t } from '../../i18n/vi'
import { LoadError } from './load-error'
import { Loading } from './loading'

let lastId = 0

/**
 * Form trong hộp thoại chỉ tải khi mở, để thư viện form và schema của nó không nằm trong JS ban đầu
 * của trang (ngân sách trong scripts/check-size.mjs). Không dùng `React.lazy`: nó nhớ luôn lần tải
 * hỏng, nên mất mạng một lần là phải tải lại trang (mất giỏ hàng đang nhập ở màn hình Bán hàng).
 */
export function lazyForm<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
): ComponentType<Props> {
  const queryKey = ['lazy-form', ++lastId]

  return function LazyForm(props: Props) {
    const { data, error, refetch } = useQuery({
      queryKey,
      queryFn: async () => ({ Form: await load() }),
      staleTime: Infinity,
      gcTime: Infinity,
      // Mất mạng thì báo lỗi ngay, không đứng chờ có mạng lại.
      networkMode: 'always',
    })
    if (data) return createElement(data.Form, props)
    if (!error) return <Loading />
    // Vừa deploy bản mới thì file cũ không còn, thử lại mãi vẫn lỗi. Không tự tải lại trang vì sẽ
    // mất giỏ hàng đang nhập.
    return (
      <>
        <LoadError error={error} onRetry={() => void refetch()} />
        <p className="text-sm text-muted">{t.errors.reloadHint}</p>
      </>
    )
  }
}
