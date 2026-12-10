'use client'

import { PrintPage } from '../../../components/layout/print-page'
import { t } from '../../../i18n/vi'
import { useInvoiceReceipt } from '../queries'
import { ReceiptA5 } from './ReceiptA5'
import { ReceiptK80 } from './ReceiptK80'

const RECEIPTS = { k80: ReceiptK80, a5: ReceiptA5 }

/** Trang `/print/invoice/?id=…`. */
export function InvoicePrintView() {
  return <PrintPage useReceipt={useInvoiceReceipt} receipts={RECEIPTS} missingText={t.print.noInvoice} />
}
