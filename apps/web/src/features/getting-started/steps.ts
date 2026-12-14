import type { CurrentUser } from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'

type StepId = keyof typeof t.gettingStarted.steps

interface Step {
  id: StepId
  /** Bỏ trống thì cả hai vai trò đều thấy. */
  role?: CurrentUser['role']
  /** Màn hình để làm bước này. */
  link?: { href: string; label: string }
}

interface Phase {
  title: string
  steps: Step[]
}

const { phases } = t.gettingStarted

/** Theo thứ tự làm việc của người mới. Quyền thật nằm ở API; `role` chỉ để bớt bước không liên quan. */
const PHASES: Phase[] = [
  {
    title: phases.basics,
    steps: [{ id: 'account', link: { href: '/account/', label: t.account.title } }, { id: 'navigation' }],
  },
  {
    title: phases.setup,
    steps: [
      { id: 'stores', role: 'ADMIN', link: { href: '/stores/', label: t.nav.stores } },
      { id: 'users', role: 'ADMIN', link: { href: '/settings/users/', label: t.users.title } },
      { id: 'categories', role: 'ADMIN', link: { href: '/products/categories/', label: t.categories.title } },
      { id: 'debtSettings', role: 'ADMIN', link: { href: '/settings/', label: t.nav.settings } },
      { id: 'products', role: 'ADMIN', link: { href: '/products/', label: t.nav.products } },
      {
        id: 'openingStock',
        role: 'ADMIN',
        link: { href: '/inventory-docs/opening-stock/', label: t.openingStock.title },
      },
    ],
  },
  {
    title: phases.sales,
    steps: [
      { id: 'sale', link: { href: '/pos/', label: t.nav.pos } },
      { id: 'debtSale', link: { href: '/pos/', label: t.nav.pos } },
      { id: 'collect', link: { href: '/customers/', label: t.nav.customers } },
      { id: 'returns', link: { href: '/sales/', label: t.nav.sales } },
    ],
  },
  {
    title: phases.inventory,
    steps: [
      { id: 'importGoods', role: 'ADMIN', link: { href: '/inventory-docs/', label: t.nav.inventoryDocs } },
      { id: 'moveGoods', role: 'ADMIN', link: { href: '/inventory-docs/', label: t.nav.inventoryDocs } },
    ],
  },
  {
    title: phases.review,
    steps: [
      { id: 'today', link: { href: '/', label: t.nav.dashboard } },
      { id: 'stock', role: 'USER', link: { href: '/reports/', label: t.nav.reports } },
      { id: 'reports', role: 'ADMIN', link: { href: '/reports/', label: t.nav.reports } },
      { id: 'mistakes' },
    ],
  },
]

/** Các chặng của một vai trò, bước được đánh số liên tục; chặng không còn bước nào thì bỏ. */
export function phasesFor(role: CurrentUser['role']) {
  let number = 0
  return PHASES.map(({ title, steps }) => ({
    title,
    steps: steps
      .filter((step) => !step.role || step.role === role)
      .map((step) => ({ ...step, number: ++number })),
  })).filter(({ steps }) => steps.length > 0)
}
