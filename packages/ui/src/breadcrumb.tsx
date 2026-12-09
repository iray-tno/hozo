import {
  type BreadcrumbTextPart,
  Breadcrumb as SemanticBreadcrumb,
  type BreadcrumbProps as SemanticBreadcrumbProps,
  Text,
} from '@hozo/core'

export type BreadcrumbProps = Omit<SemanticBreadcrumbProps, 'renderText'>

/** Only the ink differs; the semantic trail still owns every link and label. */
export function Breadcrumb(props: BreadcrumbProps) {
  // Inside the component: it runs once per label, so on Native the hook its
  // colours need has to be declared out here.
  function renderText(text: string, part: BreadcrumbTextPart) {
    switch (part) {
      case 'ancestor':
        return <Text className="text-sm text-hozo-accent-text">{text}</Text>
      case 'current':
        return <Text className="text-sm text-hozo-text">{text}</Text>
      case 'separator':
        return <Text className="text-sm text-hozo-text-subtle">{text}</Text>
    }
  }
  return (
    <SemanticBreadcrumb
      {...props}
      renderText={renderText}
      linkClassName="rounded-hozo-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus"
    />
  )
}
