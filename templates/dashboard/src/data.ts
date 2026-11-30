// Everything the dashboard shows, as static data: the point is the screen,
// not a backend.

// A `type`, not an `interface`: a chart takes `Record<string, unknown>` rows,
// and only a type alias is assignable to one.
export type MonthRevenue = {
  month: string
  online: number
  store: number
}

export const REVENUE: readonly MonthRevenue[] = [
  { month: 'Jan', online: 42_100, store: 31_800 },
  { month: 'Feb', online: 39_600, store: 30_200 },
  { month: 'Mar', online: 47_900, store: 33_100 },
  { month: 'Apr', online: 51_200, store: 32_400 },
  { month: 'May', online: 55_800, store: 34_900 },
  { month: 'Jun', online: 53_300, store: 36_700 },
  { month: 'Jul', online: 58_400, store: 35_200 },
  { month: 'Aug', online: 61_900, store: 33_800 },
  { month: 'Sep', online: 64_200, store: 37_600 },
  { month: 'Oct', online: 69_700, store: 39_100 },
  { month: 'Nov', online: 78_300, store: 44_500 },
  { month: 'Dec', online: 91_600, store: 52_300 },
]

export const CATEGORIES = [
  { category: 'Coffee', units: 4_820 },
  { category: 'Tea', units: 2_960 },
  { category: 'Brewers', units: 1_240 },
  { category: 'Mugs', units: 2_110 },
  { category: 'Gifts', units: 870 },
]

export const CHANNELS = [
  { channel: 'Web', orders: 6_420 },
  { channel: 'App', orders: 3_180 },
  { channel: 'Store', orders: 4_870 },
  { channel: 'Wholesale', orders: 1_060 },
]

export const PRODUCTS = [
  { value: 'house-blend', label: 'House blend, 1 kg', price: 32 },
  { value: 'sencha', label: 'Sencha, 200 g', price: 18 },
  { value: 'pour-over', label: 'Pour-over brewer', price: 45 },
  { value: 'mug', label: 'Stoneware mug', price: 14 },
]

export type Shipping = 'standard' | 'express' | 'pickup'

export const SHIPPING: readonly { value: Shipping; label: string }[] = [
  { value: 'standard', label: 'Standard, 3 to 5 days' },
  { value: 'express', label: 'Express, next day' },
  { value: 'pickup', label: 'Pick up in store' },
]

export type Status = 'Paid' | 'Shipped' | 'Refunded'

export interface Order {
  id: string
  customer: string
  product: string
  quantity: number
  total: number
  status: Status
}

export const ORDERS: readonly Order[] = [
  {
    id: '#1048',
    customer: 'Aiko Tanaka',
    product: 'House blend, 1 kg',
    quantity: 2,
    total: 64,
    status: 'Paid',
  },
  {
    id: '#1047',
    customer: 'Marcus Lee',
    product: 'Pour-over brewer',
    quantity: 1,
    total: 45,
    status: 'Shipped',
  },
  {
    id: '#1046',
    customer: 'Sofia Rossi',
    product: 'Sencha, 200 g',
    quantity: 3,
    total: 54,
    status: 'Shipped',
  },
  {
    id: '#1045',
    customer: 'Noah Martin',
    product: 'Stoneware mug',
    quantity: 4,
    total: 56,
    status: 'Refunded',
  },
  {
    id: '#1044',
    customer: 'Priya Shah',
    product: 'House blend, 1 kg',
    quantity: 1,
    total: 32,
    status: 'Shipped',
  },
]

export const money = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)

export const count = (value: number) => new Intl.NumberFormat('en-US').format(value)
