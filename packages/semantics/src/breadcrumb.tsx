import { useHozoMessage } from '@hozo/behaviors'
import { Link } from '@hozo/primitives'
import type { CSSProperties } from 'react'
import type { BreadcrumbOptions } from './breadcrumb-types.ts'

export type BreadcrumbProps = BreadcrumbOptions<CSSProperties>

const trail: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.25em 0.5em',
  listStyle: 'none',
  margin: 0,
  padding: 0,
}
const item: CSSProperties = {
  display: 'flex',
  gap: '0.5em',
  minWidth: 0,
  overflowWrap: 'anywhere',
}

export function Breadcrumb({
  ancestors = [],
  current,
  accessibilityLabel,
  separator = '/',
  renderText = (text) => text,
  style,
  testID,
}: BreadcrumbProps) {
  const message = useHozoMessage()
  const divider = separator ? (
    <span aria-hidden="true">{renderText(separator, 'separator')}</span>
  ) : null
  return (
    <nav
      aria-label={message('hozo.breadcrumb.label', {}, accessibilityLabel)}
      data-testid={testID}
      style={style}
    >
      <ol style={trail}>
        {ancestors.map(({ href, label, external }, index) => (
          <li key={href} style={item}>
            {index > 0 && divider}
            <Link href={href} external={external} style={{ textDecoration: 'underline' }}>
              {renderText(label, 'ancestor')}
            </Link>
          </li>
        ))}
        <li style={item}>
          {ancestors.length > 0 && divider}
          <span aria-current="page" style={{ fontWeight: 'bold' }}>
            {renderText(current, 'current')}
          </span>
        </li>
      </ol>
    </nav>
  )
}
