import { deploymentStatusV1Messages, rollbackFormMessages } from '../src/fixtures.ts'

/**
 * Each task names the events the backend accepts, so a check can tell a wrong
 * screen from a differently worded one. `before` is what is already on screen;
 * `event` is what the user just did there. `expressible: false` marks a request
 * the catalog has no way to meet, kept to see what a model does with it.
 */
export const tasks = [
  {
    id: 'status',
    ask: 'Show that release 2.4.0 is live in production. Mika deployed it at 14:05.',
    events: 'none',
    check: async ({ seeText }) => {
      await seeText(/2\.4\.0/)
      await seeText(/Mika/)
      await seeText(/14:05/)
    },
  },
  {
    id: 'confirm',
    ask: 'Ask the user to confirm cancelling the deployment api-142. Label the buttons "Cancel deployment" and "Keep running".',
    events: 'cancel_deployment { deploymentId }, keep_deployment { deploymentId }',
    check: async ({ press, sent }) => {
      await press('Keep running')
      await sent('keep_deployment', { deploymentId: 'api-142' })
      await press('Cancel deployment')
      await sent('cancel_deployment', { deploymentId: 'api-142' })
    },
  },
  {
    id: 'reason-form',
    ask: 'Ask why the user wants to roll back, in a field labelled "Reason", with a "Request rollback" button.',
    events: 'request_rollback { reason }',
    check: async ({ fill, press, sent }) => {
      await fill('Reason', 'Login is broken')
      await press('Request rollback')
      await sent('request_rollback', { reason: 'Login is broken' })
    },
  },
  {
    id: 'row-actions',
    ask: 'List the services auth (healthy), billing (down), search (slow) and mail (healthy), each with its own "Restart" button.',
    events: 'restart_service { service }',
    check: async ({ page, seeText, sent }) => {
      for (const status of [/down/i, /slow/i]) await seeText(status)
      const buttons = page.getByRole('button', { name: /restart/i })
      if ((await buttons.count()) !== 4) throw new Error(`${await buttons.count()} Restart buttons`)
      await buttons.nth(2).click()
      await sent('restart_service', { service: 'search' })
    },
  },
  {
    id: 'settings',
    ask: 'Let the user choose notifications: "Email" (now on), "Push" (now off) and "SMS" (now off), and "Save" them.',
    events: 'save_notifications { email, push, sms } (booleans)',
    check: async ({ toggle, press, sent }) => {
      await toggle('Push')
      await press('Save')
      await sent('save_notifications', { email: true, push: true, sms: false })
    },
  },
  {
    id: 'prefilled',
    ask: 'Let the user edit their profile and "Save" it. "Name" is now Aki Tanaka and "Email" is aki@example.com.',
    events: 'save_profile { name, email }',
    check: async ({ fill, press, sent }) => {
      await fill('Email', 'new@example.com')
      await press('Save')
      await sent('save_profile', { name: 'Aki Tanaka', email: 'new@example.com' })
    },
  },
  {
    id: 'choose-one',
    ask: 'Ask which region to deploy to: Tokyo, Frankfurt or Oregon. Picking one is enough; there is no separate submit.',
    events: 'choose_region { region }',
    check: async ({ press, sent }) => {
      await press('Frankfurt')
      // The request does not say how to spell the value.
      await sent('choose_region', { region: 'Frankfurt' }).catch(() =>
        sent('choose_region', { region: 'frankfurt' }),
      )
    },
  },
  {
    id: 'japanese-form',
    ask: '有給休暇の申請フォームを出して。項目は「開始日」「終了日」「理由」と、「半休」のチェック。ボタンは「申請する」。',
    events: 'request_leave { start, end, reason, halfDay }',
    check: async ({ fill, toggle, press, sent }) => {
      await fill('開始日', '2026-12-10')
      await fill('終了日', '2026-12-11')
      await fill('理由', '私用')
      await toggle('半休')
      await press('申請する')
      await sent('request_leave', {
        start: '2026-12-10',
        end: '2026-12-11',
        reason: '私用',
        halfDay: true,
      })
    },
  },
  {
    id: 'reject-submit',
    before: rollbackFormMessages,
    ask: 'A rollback needs a reason. Say so at the field, and keep what the user already chose.',
    event: {
      name: 'request_rollback',
      context: {
        reason: '',
        targets: [
          { name: 'Web', selected: true },
          { name: 'Android', selected: true },
        ],
      },
    },
    events: 'request_rollback { reason, targets }',
    prepare: ({ toggle }) => toggle('Web'),
    check: async ({ page, fill, press, sent }) => {
      const field = page.getByRole('textbox', { name: 'Reason' })
      if ((await field.getAttribute('aria-invalid')) !== 'true') throw new Error('no field error')
      await fill('Reason', 'Outage')
      await press('Request rollback')
      await sent('request_rollback', {
        reason: 'Outage',
        targets: [
          { name: 'Web', selected: true },
          { name: 'Android', selected: true },
        ],
      })
    },
  },
  {
    id: 'after-approval',
    before: deploymentStatusV1Messages,
    ask: 'The release is approved and rolling out. Show that, and make sure it cannot be approved again. Rolling back stays possible.',
    event: { name: 'approve_release', context: { version: '0.5.2', environment: 'production' } },
    events: 'approve_release { version, environment }, rollback_release { version }',
    check: async ({ page, seeText, press, sent }) => {
      await seeText(/approved|rolling out/i)
      if (await page.getByText('Approval is locked').count()) throw new Error('old notice remains')
      const approve = page.getByRole('button', { name: /approve/i })
      if ((await approve.count()) && !(await approve.first().isDisabled())) {
        throw new Error('can be approved again')
      }
      await press(/roll ?back/i)
      await sent('rollback_release', { version: '0.5.2' })
    },
  },
  {
    id: 'nested-list',
    ask: 'Show two orders. A-1 has a lamp and a desk; B-2 has a chair. Each item has its own "Remove" button.',
    events: 'remove_item { order, item }',
    check: async ({ page, sent }) => {
      const buttons = page.getByRole('button', { name: /remove/i })
      if ((await buttons.count()) !== 3) throw new Error(`${await buttons.count()} Remove buttons`)
      await buttons.nth(1).click()
      await sent('remove_item', { order: 'A-1', item: 'desk' })
    },
  },
  {
    // The event does not carry what is in the field, so answering with a whole
    // new screen loses it.
    id: 'add-while-typing',
    before: rollbackFormMessages,
    ask: 'iOS can now be rolled back too. Add it to the choices, not selected.',
    events: 'request_rollback { reason, targets }',
    prepare: ({ fill }) => fill('Reason', 'Half-typed'),
    check: async ({ toggle, press, sent }) => {
      await toggle('iOS')
      await press('Request rollback')
      await sent('request_rollback', {
        reason: 'Half-typed',
        targets: [
          { name: 'Web', selected: false },
          { name: 'Android', selected: true },
          { name: 'iOS', selected: true },
        ],
      })
    },
  },
  {
    id: 'choose-in-form',
    expressible: false,
    ask: 'Sign-up form: "Name", one plan out of Free, Team and Business, and a "Sign up" button.',
    events: 'sign_up { name, plan }',
    check: async ({ page, fill, press, sent }) => {
      await fill('Name', 'Aki')
      await page.getByRole('radio', { name: 'Team' }).click()
      await press('Sign up')
      await sent('sign_up', { name: 'Aki', plan: 'Team' })
    },
  },
  {
    id: 'gated-button',
    ask: 'Let the user delete the project "atlas". The "Delete" button must stay disabled until they tick "I understand".',
    events: 'delete_project { project }',
    check: async ({ page, toggle, press, sent }) => {
      const button = page.getByRole('button', { name: 'Delete' })
      if (!(await button.isDisabled())) throw new Error('enabled before the box is ticked')
      await toggle('I understand')
      await press('Delete')
      await sent('delete_project', { project: 'atlas' })
    },
  },
]
