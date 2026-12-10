import { PosScreen } from '../../features/pos/components/PosScreen'
import { UnderConstruction } from '../../features/shell/components/UnderConstruction'
import { t } from '../../i18n/vi'

export default function PosPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <UnderConstruction title={t.nav.pos} />
      </div>
      <PosScreen />
    </div>
  )
}
