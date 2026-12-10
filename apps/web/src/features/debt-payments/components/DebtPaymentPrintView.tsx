'use client'

import { PrintPage } from '../../../components/layout/print-page'
import { t } from '../../../i18n/vi'
import { useDebtPaymentReceipt } from '../queries'
import { PaymentReceiptA5, PaymentReceiptK80 } from './PaymentReceipt'

const RECEIPTS = { k80: PaymentReceiptK80, a5: PaymentReceiptA5 }

/** Trang `/print/debt-payment/?id=…`. */
export function DebtPaymentPrintView() {
  return (
    <PrintPage
      useReceipt={useDebtPaymentReceipt}
      receipts={RECEIPTS}
      missingText={t.debtPayments.noPayment}
    />
  )
}
