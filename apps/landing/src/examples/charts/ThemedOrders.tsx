import { BarChart, ChartThemeProvider } from '@hozo/charts'

export function ThemedOrders() {
  return (
    <ChartThemeProvider
      theme={{
        palette: { light: ['#115e59', '#9a3412'], dark: ['#6ee7b7', '#fdba74'] },
        bar: { radius: 3, maxWidth: 32 },
        texture: true,
      }}
    >
      <BarChart
        accessibilityLabel="Orders and returns by month"
        data={[
          { month: 'Jan', orders: 48, returns: 8 },
          { month: 'Feb', orders: 61, returns: 6 },
        ]}
        x={{ key: 'month' }}
        series={[
          { key: 'orders', label: 'Orders' },
          { key: 'returns', label: 'Returns' },
        ]}
        height={220}
      />
    </ChartThemeProvider>
  )
}
