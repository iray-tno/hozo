import { Sparkline } from '@hozo/charts'

export function VisitsTrend() {
  return (
    <Sparkline accessibilityLabel="Visits over seven days" values={[41, 38, 46, 52, 73, 64, 69]} />
  )
}
