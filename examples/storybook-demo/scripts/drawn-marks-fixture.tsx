import {
  Alert,
  Calendar,
  Carousel,
  Chip,
  DatePicker,
  NumberInput,
  Pagination,
  PasswordInput,
  SearchInput,
  TimePicker,
  Toaster,
  ToastProvider,
  useToast,
} from '@hozo/ui'
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'

function Show() {
  const { show } = useToast()
  useEffect(() => void show('Draft deleted'), [show])
  return null
}
const every = (dir: 'ltr' | 'rtl') => (
  <div dir={dir} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, padding: 16 }}>
    <NumberInput accessibilityLabel="Quantity" defaultValue={2} />
    <Pagination page={2} pageCount={5} />
    <Carousel accessibilityLabel="Slides" defaultIndex={1}>
      <p>One</p>
      <p>Two</p>
      <p>Three</p>
    </Carousel>
    <Alert tone="danger" title="Payment failed" onDismiss={() => {}}>
      Your card was declined.
    </Alert>
    <SearchInput accessibilityLabel="Search" defaultValue="shoes" />
    <PasswordInput accessibilityLabel="Password" defaultValue="secret" />
    <TimePicker defaultValue={{ hour: 9, minute: 30 }} hour12={false} />
    <div>
      <Chip onRemove={() => {}}>Design</Chip> <DatePicker />
    </div>
    <Calendar locale="en-US" month={{ year: 2027, month: 1 }} />
  </div>
)

createRoot(document.getElementById('root') as HTMLElement).render(
  <ToastProvider>
    {every('ltr')}
    {every('rtl')}
    <Show />
    <Toaster />
  </ToastProvider>,
)
