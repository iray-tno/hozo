import type { AgentToRendererMessage } from '@hozo/a2ui'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'

export const SURFACE_ID = 'release-gate'

/**
 * A2UI v1.0 single-message surface creation (inline `components` + `dataModel`,
 * `@path` bindings, template child list, Basic layout/buttons + Hozo Alert,
 * actions).
 */
export const deploymentStatusV1Messages: readonly AgentToRendererMessage[] = [
  {
    version: '1.0',
    createSurface: {
      surfaceId: SURFACE_ID,
      catalogId: HOZO_A2UI_CATALOG_ID,
      sendDataModel: true,
      components: [
        {
          id: 'root',
          component: 'Card',
          child: 'layout',
        },
        {
          id: 'layout',
          component: 'Column',
          align: 'stretch',
          children: ['heading', 'summary', 'alert', 'checks_list', 'actions'],
        },
        {
          id: 'heading',
          component: 'Text',
          text: { '@path': '/release/title' },
          variant: 'body',
        },
        {
          id: 'summary',
          component: 'Text',
          text: { '@path': '/release/summary' },
          variant: 'body',
        },
        {
          id: 'alert',
          component: 'Alert',
          text: { '@path': '/release/notice' },
          tone: 'danger',
          live: 'polite',
        },
        {
          id: 'checks_list',
          component: 'Column',
          align: 'start',
          children: {
            componentId: 'check_item',
            path: '/checks',
          },
        },
        {
          id: 'check_item',
          component: 'Text',
          text: { '@path': 'label' },
          variant: 'caption',
        },
        {
          id: 'actions',
          component: 'Row',
          align: 'center',
          children: ['approve_btn', 'rollback_btn'],
        },
        {
          id: 'approve_label',
          component: 'Text',
          text: { '@path': '/actions/approveLabel' },
        },
        {
          id: 'approve_btn',
          component: 'Button',
          child: 'approve_label',
          variant: 'primary',
          '@checks': [
            {
              condition: { '@call': 'not', args: { value: { '@path': '/release/blocked' } } },
              message: 'Checks still running.',
            },
          ],
          '@accessibility': {
            label: { '@path': '/actions/approveA11y' },
          },
          action: {
            event: {
              name: 'approve_release',
              userMessage: { '@path': '/release/title' },
              context: {
                version: { '@path': '/release/version' },
                environment: 'production',
              },
            },
          },
        },
        {
          id: 'rollback_label',
          component: 'Text',
          text: 'Rollback',
        },
        {
          id: 'rollback_btn',
          component: 'Button',
          child: 'rollback_label',
          variant: 'default',
          action: {
            event: {
              name: 'rollback_release',
              context: {
                version: { '@path': '/release/version' },
              },
            },
          },
        },
      ],
      dataModel: {
        release: {
          version: '0.5.2',
          title: 'Release 0.5.2 Ready Check',
          summary: 'Waiting for the final browser check before promotion.',
          notice: 'Approval is locked until all checks turn green.',
          blocked: true,
        },
        checks: [{ label: 'lint: passed' }, { label: 'rust-tests: 1224 passed' }],
        actions: {
          approveLabel: 'Approve release',
          approveA11y: 'Approve release 0.5.2 for production',
        },
      },
    },
  },
]

/**
 * Semantically identical A2UI v0.9.1 progressive sequence (3 messages, `path`
 * instead of `@path`), proving wire-level backward compatibility.
 */
export const deploymentStatusV091Messages: readonly AgentToRendererMessage[] = [
  {
    version: 'v0.9.1',
    createSurface: {
      surfaceId: SURFACE_ID,
      catalogId: HOZO_A2UI_CATALOG_ID,
      sendDataModel: true,
    },
  },
  {
    version: 'v0.9.1',
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [
        { id: 'root', component: 'Card', child: 'layout' },
        {
          id: 'layout',
          component: 'Column',
          align: 'stretch',
          children: ['heading', 'summary', 'alert', 'checks_list', 'actions'],
        },
        {
          id: 'heading',
          component: 'Text',
          text: { path: '/release/title' },
          variant: 'body',
        },
        {
          id: 'summary',
          component: 'Text',
          text: { path: '/release/summary' },
          variant: 'body',
        },
        {
          id: 'alert',
          component: 'Alert',
          text: { path: '/release/notice' },
          tone: 'danger',
          live: 'polite',
        },
        {
          id: 'checks_list',
          component: 'Column',
          align: 'start',
          children: { componentId: 'check_item', path: '/checks' },
        },
        {
          id: 'check_item',
          component: 'Text',
          text: { path: 'label' },
          variant: 'caption',
        },
        {
          id: 'actions',
          component: 'Row',
          align: 'center',
          children: ['approve_btn', 'rollback_btn'],
        },
        {
          id: 'approve_label',
          component: 'Text',
          text: { path: '/actions/approveLabel' },
        },
        {
          id: 'approve_btn',
          component: 'Button',
          child: 'approve_label',
          variant: 'primary',
          checks: [
            {
              condition: { call: 'not', args: { value: { path: '/release/blocked' } } },
              message: 'Checks still running.',
            },
          ],
          accessibility: {
            label: { path: '/actions/approveA11y' },
          },
          action: {
            event: {
              name: 'approve_release',
              userMessage: { path: '/release/title' },
              context: {
                version: { path: '/release/version' },
                environment: 'production',
              },
            },
          },
        },
        {
          id: 'rollback_label',
          component: 'Text',
          text: 'Rollback',
        },
        {
          id: 'rollback_btn',
          component: 'Button',
          child: 'rollback_label',
          variant: 'default',
          action: {
            event: {
              name: 'rollback_release',
              context: {
                version: { path: '/release/version' },
              },
            },
          },
        },
      ],
    },
  },
  {
    version: 'v0.9.1',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/',
      value: {
        release: {
          version: '0.5.2',
          title: 'Release 0.5.2 Ready Check',
          summary: 'Waiting for the final browser check before promotion.',
          notice: 'Approval is locked until all checks turn green.',
          blocked: true,
        },
        checks: [{ label: 'lint: passed' }, { label: 'rust-tests: 1224 passed' }],
        actions: {
          approveLabel: 'Approve release',
          approveA11y: 'Approve release 0.5.2 for production',
        },
      },
    },
  },
]

/** Live update unblocking the approve button and adding the third check item. */
export const deploymentUnblockUpdates: readonly AgentToRendererMessage[] = [
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/release/blocked',
      value: false,
    },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/release/notice',
      value: 'All checks passed. Release 0.5.2 can be approved.',
    },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/checks',
      value: [
        { label: 'lint: passed' },
        { label: 'rust-tests: 1224 passed' },
        { label: 'browser-audit: passed' },
      ],
    },
  },
]

/** Negative fixture: agent tries to inject raw Tailwind classes outside the design system. */
export const invalidClassNameMessage = {
  version: '1.0',
  updateComponents: {
    surfaceId: SURFACE_ID,
    components: [
      {
        id: 'rogue_btn',
        component: 'Button',
        child: 'rollback_label',
        action: { event: { name: 'escape' } },
        className: 'bg-[#ff0044] p-20',
      },
    ],
  },
}

/** Negative fixture: agent supplies an out-of-vocabulary tone enum. */
export const invalidToneMessage = {
  version: '1.0',
  updateComponents: {
    surfaceId: SURFACE_ID,
    components: [
      {
        id: 'rogue_alert',
        component: 'Alert',
        text: 'Neon alert',
        tone: 'neon',
      },
    ],
  },
}

/** Negative fixture: cyclic child graph must not hang the renderer. */
export const cyclicGraphMessage = {
  version: '1.0',
  createSurface: {
    surfaceId: 'cyclic-surface',
    catalogId: HOZO_A2UI_CATALOG_ID,
    components: [
      { id: 'root', component: 'Column', children: ['child_a'] },
      { id: 'child_a', component: 'Card', child: 'root' },
    ],
  },
}

/** A form: what the user enters comes back in the submit action's context. */
export const rollbackFormMessages: readonly AgentToRendererMessage[] = [
  {
    version: '1.0',
    createSurface: {
      surfaceId: SURFACE_ID,
      catalogId: HOZO_A2UI_CATALOG_ID,
      components: [
        { id: 'root', component: 'Column', children: ['reason', 'targets', 'when', 'submit'] },
        {
          id: 'reason',
          component: 'TextField',
          label: 'Reason',
          '@accessibility': { description: 'Shown in the release log.' },
          value: { '@path': '/form/reason' },
          '@checks': [
            {
              condition: { '@call': 'not', args: { value: { '@path': '/form/reasonRejected' } } },
              message: 'Say which incident this is for.',
            },
          ],
        },
        {
          id: 'targets',
          component: 'Column',
          children: { componentId: 'target', path: '/form/targets' },
        },
        {
          id: 'target',
          component: 'CheckBox',
          label: { '@path': 'name' },
          value: { '@path': 'selected' },
        },
        {
          id: 'when',
          component: 'ChoicePicker',
          variant: 'mutuallyExclusive',
          label: 'When',
          value: { '@path': '/form/when' },
          options: [
            { label: 'Now', value: 'now' },
            { label: 'Tonight', value: 'tonight' },
          ],
        },
        { id: 'submit_label', component: 'Text', text: 'Request rollback' },
        {
          id: 'submit',
          component: 'Button',
          child: 'submit_label',
          action: {
            event: {
              name: 'request_rollback',
              context: {
                reason: { '@path': '/form/reason' },
                targets: { '@path': '/form/targets' },
                when: { '@path': '/form/when' },
              },
            },
          },
        },
      ],
      dataModel: {
        form: {
          reason: '',
          reasonRejected: false,
          when: ['now'],
          targets: [
            { name: 'Web', selected: false },
            { name: 'Android', selected: true },
          ],
        },
      },
    },
  },
]

/** The agent's answer to a submit it rejects. */
export const rollbackFormRejection: AgentToRendererMessage = {
  version: '1.0',
  updateDataModel: {
    surfaceId: SURFACE_ID,
    path: '/form/reasonRejected',
    value: true,
  },
}
