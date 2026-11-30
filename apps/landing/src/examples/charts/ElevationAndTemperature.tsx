import { ScatterChart } from '@hozo/charts'

const samples = [
  { town: 'Bay', elevation: 80, temperature: 22 },
  { town: 'Ridge', elevation: 620, temperature: 18 },
  { town: 'Summit', elevation: 1400, temperature: 12 },
]

export function ElevationAndTemperature() {
  return (
    <ScatterChart
      accessibilityLabel="Temperature by elevation"
      data={samples}
      name={{ key: 'town', label: 'Town' }}
      x={{ key: 'elevation', label: 'Elevation', format: (value) => `${value} m` }}
      y={{ label: 'Temperature', format: (value) => `${value} °C` }}
      series={[{ key: 'temperature', label: 'Temperature' }]}
      height={240}
    />
  )
}
