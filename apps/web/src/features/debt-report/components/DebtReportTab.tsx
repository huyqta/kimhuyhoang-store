'use client'

import { Movements } from './Movements'
import { Outstanding } from './Outstanding'

/** F7: báo cáo công nợ. Chỉ Admin (R12). */
export function DebtReportTab({ storeId }: Readonly<{ storeId: string | undefined }>) {
  return (
    <>
      <Outstanding storeId={storeId} />
      <Movements storeId={storeId} />
    </>
  )
}
