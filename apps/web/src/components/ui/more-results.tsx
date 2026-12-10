import { t } from '../../i18n/vi'
import { Button } from './button'
import { LoadError } from './load-error'

interface MoreResultsProps {
  query: {
    error: Error | null
    refetch: () => unknown
    hasNextPage: boolean
    fetchNextPage: () => unknown
    isFetchingNextPage: boolean
  }
  label: string
}

/** Chân danh sách phân trang: lỗi khi tải tiếp và nút tải thêm. */
export function MoreResults({ query, label }: Readonly<MoreResultsProps>) {
  const { error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = query
  return (
    <>
      {error && <LoadError error={error} onRetry={() => void refetch()} />}
      {hasNextPage && (
        <Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? t.common.loading : label}
        </Button>
      )}
    </>
  )
}
