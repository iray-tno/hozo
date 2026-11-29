import { Breadcrumb } from '@hozo/ui'

export function BreadcrumbDemo({ basePath = '' }: { basePath?: string }) {
  return (
    <Breadcrumb
      accessibilityLabel="Example documentation hierarchy"
      ancestors={[
        { label: 'Docs', href: `${basePath}/docs/` },
        { label: 'Components', href: `${basePath}/docs/components/` },
      ]}
      current="Breadcrumb"
    />
  )
}
