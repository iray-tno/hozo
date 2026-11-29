import {
  type BreadcrumbTextPart,
  Breadcrumb as SemanticBreadcrumb,
  type BreadcrumbProps as SemanticBreadcrumbProps,
  Text,
} from '@hozo/core'

export type BreadcrumbProps = Omit<SemanticBreadcrumbProps, 'renderText'>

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

/** Only the ink differs; the semantic trail still owns every link and label. */
export function Breadcrumb(props: BreadcrumbProps) {
  return <SemanticBreadcrumb {...props} renderText={renderText} />
}
