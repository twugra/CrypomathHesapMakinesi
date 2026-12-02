import { AppShell } from './app-shell'
import { IosGate } from './ios-gate'

export default function Page() {
  return (
    <IosGate>
      <AppShell />
    </IosGate>
  )
}
