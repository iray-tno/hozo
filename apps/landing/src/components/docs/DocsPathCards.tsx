import { Heading, Link, List, ListItem, Text, View } from '@hozo/core'
import { type DocsCardEntry, docsPathCards } from '../../i18n/docsPathCards.ts'
import { type Locale, localBase } from '../../lib/locale'

function CardGrid({ cards, locale }: { cards: DocsCardEntry[]; locale: Locale }) {
  const base = localBase(import.meta.env.BASE_URL.replace(/\/$/, ''), locale)
  return (
    <List className="not-content hozo-docs-card-grid">
      {cards.map((card) => (
        <ListItem key={card.href} className="hozo-docs-card-item">
          <Link href={`${base}${card.href}`} className="hozo-docs-card">
            <View className="hozo-docs-card-head">
              <Heading level={3} className="hozo-docs-card-title">
                {card.title}
              </Heading>
              <Text className="hozo-docs-card-tag">{card.tag}</Text>
            </View>
            <Text className="hozo-docs-card-body">{card.body}</Text>
            <Text className="hozo-docs-card-meta">{card.cta}</Text>
          </Link>
        </ListItem>
      ))}
    </List>
  )
}

export function DocsStartCards({ locale = 'en' }: { locale?: Locale }) {
  return <CardGrid cards={docsPathCards[locale].startCards} locale={locale} />
}

export function StandalonePackageCards({ locale = 'en' }: { locale?: Locale }) {
  return <CardGrid cards={docsPathCards[locale].standaloneCards} locale={locale} />
}
