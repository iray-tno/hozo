import { Heading, Paragraph, Text } from '@hozo/core'
import { type CalendarDate, useFormSubmit } from '@hozo/form'
import {
  Button,
  Checkbox,
  DatePicker,
  Field,
  Form,
  Input,
  NativeSelect,
  RadioGroup,
  Stack,
  TextArea,
} from '@hozo/ui'
import { useEffect, useState } from 'react'

import { money, type Order, PRODUCTS, SHIPPING, type Shipping } from './data.ts'

const SHIPPING_COST: Record<Shipping, number> = { standard: 5, express: 15, pickup: 0 }
const GIFT_WRAP = 4

/**
 * The button that submits the form it is inside. A hook, so its own
 * component: `Form` declines to submit while a `Field` is invalid, and
 * focuses the first one that is instead.
 */
function PlaceButton({ total }: { total: number }) {
  const submit = useFormSubmit()
  return (
    <Button tone="accent" onPress={submit}>
      Place order, {money(total)}
    </Button>
  )
}

/**
 * Submits once more after a failed attempt has rendered its errors. The errors
 * are held back until the first attempt, so on that one `Form` found nothing
 * marked invalid and called `onSubmit`; by the time this runs the fields carry
 * `aria-invalid`, and `Form` focuses the first of them instead of submitting.
 */
function FocusFirstError({ attempt }: { attempt: number }) {
  const submit = useFormSubmit()
  useEffect(() => {
    if (attempt > 0) submit()
  }, [attempt, submit])
  return null
}

export interface OrderFormProps {
  nextId: string
  onPlace: (order: Order) => void
  onCancel: () => void
}

export function OrderForm({ nextId, onPlace, onCancel }: OrderFormProps) {
  const [customer, setCustomer] = useState('')
  const [email, setEmail] = useState('')
  const [product, setProduct] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [shipping, setShipping] = useState<Shipping>('standard')
  const [delivery, setDelivery] = useState<CalendarDate | null>(null)
  const [gift, setGift] = useState(false)
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const [failed, setFailed] = useState(0)

  const chosen = PRODUCTS.find((option) => option.value === product)
  const units = Number(quantity)
  const total =
    (chosen?.price ?? 0) * (Number.isInteger(units) ? units : 0) +
    SHIPPING_COST[shipping] +
    (gift ? GIFT_WRAP : 0)

  // Shown once the reader has tried to submit, not while they are typing.
  const errors = {
    customer: customer.trim() ? undefined : 'Enter the customer’s name.',
    email: /^\S+@\S+\.\S+$/.test(email)
      ? undefined
      : 'Enter an email address, like name@example.com.',
    product: chosen ? undefined : 'Choose a product.',
    quantity:
      Number.isInteger(units) && units >= 1 && units <= 99
        ? undefined
        : 'Enter a whole number from 1 to 99.',
  }
  const shown = (key: keyof typeof errors) => (tried ? errors[key] : undefined)

  function submit() {
    setTried(true)
    if (Object.values(errors).some(Boolean) || !chosen) {
      setFailed((n) => n + 1)
      return
    }
    onPlace({
      id: nextId,
      customer: customer.trim(),
      product: chosen.label,
      quantity: units,
      total,
      status: 'Paid',
    })
  }

  return (
    <Form accessibilityLabel="New order" onSubmit={submit}>
      <Stack gap="normal">
        <Heading level={2} className="text-xl font-bold text-hozo-text">
          New order
        </Heading>
        <Paragraph className="text-sm text-hozo-text-muted">
          It is added to the recent orders when you place it.
        </Paragraph>

        <Field label="Customer" error={shown('customer')} required>
          {(control) => (
            <Input {...control} value={customer} onChangeText={setCustomer} autoComplete="name" />
          )}
        </Field>
        <Field label="Email" description="For the receipt." error={shown('email')} required>
          {(control) => (
            <Input
              {...control}
              value={email}
              onChangeText={setEmail}
              inputMode="email"
              autoComplete="email"
            />
          )}
        </Field>
        <Stack direction="row" gap="normal">
          <Field label="Product" error={shown('product')} required>
            {(control) => (
              <NativeSelect
                {...control}
                options={PRODUCTS}
                placeholder="Choose a product"
                value={product}
                onValueChange={setProduct}
                accessibilityLabel="Product"
              />
            )}
          </Field>
          <Field label="Quantity" error={shown('quantity')} required>
            {(control) => (
              <Input {...control} value={quantity} onChangeText={setQuantity} inputMode="numeric" />
            )}
          </Field>
        </Stack>

        <Text className="text-sm font-medium text-hozo-text">Shipping</Text>
        <RadioGroup
          options={SHIPPING}
          accessibilityLabel="Shipping"
          value={shipping}
          onValueChange={(next) => setShipping(next as Shipping)}
        />
        <Text className="text-sm font-medium text-hozo-text">Deliver on or after</Text>
        <DatePicker
          locale="en-US"
          value={delivery}
          onChange={setDelivery}
          placeholder="Any day"
          accessibilityLabel="Deliver on or after"
        />
        <Checkbox checked={gift} onCheckedChange={(next) => setGift(next === true)}>
          Gift wrap, {money(GIFT_WRAP)}
        </Checkbox>
        <Field label="Notes" description="Anything the courier should know.">
          {(control) => (
            <TextArea
              {...control}
              value={notes}
              onChangeText={setNotes}
              minRows={2}
              maxRows={5}
              maxLength={200}
            />
          )}
        </Field>

        <Stack direction="row" gap="tight">
          <PlaceButton total={total} />
          <FocusFirstError attempt={failed} />
          <Button tone="quiet" onPress={onCancel}>
            Cancel
          </Button>
        </Stack>
      </Stack>
    </Form>
  )
}
