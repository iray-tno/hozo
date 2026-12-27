import { Heading, Paragraph, Text, View } from '@hozo/core'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  Progress,
  SegmentedControl,
  Separator,
  Switch,
} from '@hozo/ui'
import { useState } from 'react'

type Channel = 'stable' | 'beta' | 'canary'

const CHANNELS: readonly { value: Channel; label: string }[] = [
  { value: 'stable', label: 'Stable' },
  { value: 'beta', label: 'Beta' },
  { value: 'canary', label: 'Canary' },
]

export interface ThemeGalleryScreenProps {
  /** Heading level so the screen nests cleanly under both Storybook and docs sections. */
  headingLevel?: 2 | 3 | 4
}

/**
 * One realistic `@hozo/ui` screen exercising every colour role in `theme.css`
 * — surfaces, borders, text hierarchy, accent, danger, presence and focus rings
 * — rendered identically in Storybook (for light/dark axe audits) and on the
 * theme gallery page.
 */
export function ThemeGalleryScreen({ headingLevel = 3 }: ThemeGalleryScreenProps) {
  const [channel, setChannel] = useState<Channel>('stable')
  const [tag, setTag] = useState('v0.12.0')
  const [sourceMaps, setSourceMaps] = useState(true)
  const [notifyTeam, setNotifyTeam] = useState(true)
  const [statusNote, setStatusNote] = useState<string | null>(null)

  return (
    <View className="w-full max-w-xl gap-4 bg-hozo-surface p-5 text-hozo-text">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-3">
          <Avatar initials="AT" accessibilityLabel="Aki Takahashi" status="online" />
          <View className="gap-0.5">
            <Heading level={headingLevel} className="text-base font-bold text-hozo-text">
              Release checklist
            </Heading>
            <Text className="text-xs text-hozo-text-subtle">Maintainer: Aki Takahashi</Text>
          </View>
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          <Badge tone="accent">{channel}</Badge>
          <Badge tone="neutral">6 checks</Badge>
          <Badge tone="danger">1 alert</Badge>
        </View>
      </View>

      <Alert tone="danger" title="Signed tarball required">
        Release builds require provenance attestation before publishing to npm.
      </Alert>

      <Card flat className="gap-4 bg-hozo-surface-sunken p-4">
        <View className="gap-2">
          <Text className="text-xs font-semibold uppercase tracking-wide text-hozo-text-muted">
            Distribution channel
          </Text>
          <SegmentedControl
            accessibilityLabel="Distribution channel"
            options={CHANNELS}
            value={channel}
            onValueChange={setChannel}
          />
        </View>

        <Field label="Release tag" description="Matches the git tag and package dist-tag.">
          {(control) => <Input {...control} value={tag} onChangeText={setTag} />}
        </Field>

        <View className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-medium text-hozo-text-body">Verification suite</Text>
            <Text className="text-xs text-hozo-text-muted">72%</Text>
          </View>
          <Progress value={72} accessibilityLabel="Verification suite progress" />
        </View>

        <Separator />

        <View className="gap-3">
          <Switch checked={sourceMaps} onCheckedChange={setSourceMaps}>
            Publish source maps
          </Switch>
          <Checkbox checked={notifyTeam} onCheckedChange={setNotifyTeam}>
            Post summary to release channel
          </Checkbox>
        </View>
      </Card>

      <View className="flex-row flex-wrap items-center gap-2">
        <Button
          tone="accent"
          size="sm"
          onPress={() => setStatusNote(`Queued ${tag} (${channel}).`)}
        >
          Ship release
        </Button>
        <Button tone="neutral" size="sm" onPress={() => setStatusNote(`Previewing ${tag}.`)}>
          Preview notes
        </Button>
        <Button tone="quiet" size="sm" onPress={() => setStatusNote(null)}>
          Reset
        </Button>
        <Button tone="danger" size="sm" onPress={() => setStatusNote(`Rollback armed for ${tag}.`)}>
          Rollback
        </Button>
      </View>

      {statusNote ? (
        <Paragraph className="text-xs font-medium text-hozo-accent-text">{statusNote}</Paragraph>
      ) : null}
    </View>
  )
}
