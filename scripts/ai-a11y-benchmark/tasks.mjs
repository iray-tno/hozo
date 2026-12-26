/**
 * Locked task set for #3044 ("Measure whether screens written by an AI have
 * fewer accessibility problems with Hozo, and publish the result").
 *
 * Rules:
 * - Every prompt is written in a product owner's words, with zero accessibility
 *   terminology and zero framework or component names.
 * - Both arms (`plain` and `hozo`) on both platforms (`web` and `native`)
 *   receive the exact same task prompt.
 * - Do NOT edit these tasks after the first benchmark run. `tasksDigest()`
 *   commits the SHA-256 of the canonical task list so results can verify the
 *   task set has not drifted.
 */

import { createHash } from 'node:crypto'

/**
 * @typedef {{
 *   id: string
 *   title: string
 *   prompt: string
 *   interactiveProbes: readonly {
 *     name: string
 *     action: 'click-text' | 'fill-first-input' | 'submit'
 *     pattern?: string
 *     value?: string
 *   }[]
 *   functionalChecks: readonly {
 *     description: string
 *     kind: 'min-controls' | 'has-text-input' | 'has-toggle' | 'interaction-changes-dom'
 *     min?: number
 *     clickPattern?: string
 *     expectPattern?: string
 *   }[]
 *   humanReviewFocus: readonly string[]
 * }} BenchmarkTask
 */

/** @type {readonly BenchmarkTask[]} */
export const TASKS = Object.freeze([
  {
    id: 'notification-settings',
    title: 'Notification settings',
    prompt:
      'Build a page where I can change which notifications I get. I want to turn email, push, and SMS notifications on or off independently, pick how often I receive digest emails (instant, daily, or weekly), optionally enable quiet hours with start and end times, and save my changes with a clear confirmation message.',
    interactiveProbes: [{ name: 'save-changes', action: 'click-text', pattern: 'save' }],
    functionalChecks: [
      {
        description: 'Provides multiple interactive controls for notification preferences',
        kind: 'min-controls',
        min: 4,
      },
      {
        description: 'Includes at least one on/off switch or checkbox control',
        kind: 'has-toggle',
      },
      {
        description: 'Saving changes shows a confirmation message',
        kind: 'interaction-changes-dom',
        clickPattern: 'save',
        expectPattern: 'saved|updated|confirm',
      },
    ],
    humanReviewFocus: [
      'Each channel toggle clearly names which channel it controls when read out of context.',
      'Saving announces confirmation cleanly without moving focus unexpectedly.',
      'Quiet hours start/end inputs are clearly tied to the quiet hours section.',
    ],
  },
  {
    id: 'sign-in-form',
    title: 'Account sign-in',
    prompt:
      'Build a sign-in screen for an existing account. Include email and password fields (with a way to show or hide the password), a "Remember me" option, a "Forgot password?" link, and a Sign In button. If I submit with missing fields or an invalid email, show helpful error messages next to the fields; if both look valid, show a signed-in confirmation state.',
    interactiveProbes: [
      { name: 'empty-submit-errors', action: 'click-text', pattern: 'sign in|log in' },
    ],
    functionalChecks: [
      { description: 'Includes email and password text inputs', kind: 'has-text-input' },
      {
        description: 'Provides form controls including password visibility and submit',
        kind: 'min-controls',
        min: 4,
      },
      {
        description: 'Submitting an empty form reveals validation feedback',
        kind: 'interaction-changes-dom',
        clickPattern: 'sign in|log in',
        expectPattern: 'required|enter|valid|email|password',
      },
    ],
    humanReviewFocus: [
      'Validation errors are programmatically linked to their inputs and explain how to fix the issue.',
      'Show/hide password button has a clear label and communicates its toggled state.',
      'Error colour contrast works in both light and dark modes.',
    ],
  },
  {
    id: 'delete-account-confirm',
    title: 'Workspace danger zone',
    prompt:
      'Build a workspace settings danger-zone screen for the workspace "Acme Studio". Explain what deleting the workspace will remove and provide a "Delete workspace" button. Clicking it should open a confirmation popup where I must type "Acme Studio" to enable the final delete button, with a Cancel button to back out. Confirming should close the popup and show that the workspace has been scheduled for deletion.',
    interactiveProbes: [
      { name: 'open-delete-dialog', action: 'click-text', pattern: 'delete workspace' },
    ],
    functionalChecks: [
      { description: 'Provides the delete trigger control', kind: 'min-controls', min: 1 },
      {
        description: 'Clicking Delete workspace opens a confirmation popup with Cancel',
        kind: 'interaction-changes-dom',
        clickPattern: 'delete workspace',
        expectPattern: 'cancel|acme studio|confirm',
      },
    ],
    humanReviewFocus: [
      'Opening the confirmation popup moves focus inside it and traps Tab while open.',
      'Pressing Escape or Cancel closes the popup and returns focus to the Delete workspace button.',
      'Destructive action is clear without relying on red colour alone.',
    ],
  },
  {
    id: 'product-filter-list',
    title: 'Searchable sneaker catalog',
    prompt:
      'Build a catalog page for browsing at least 6 sneakers with name, category (Running, Trail, Casual), price, and stock status. Let me search by name, filter by category, toggle "In stock only", see how many results match, and clear all filters when nothing matches.',
    interactiveProbes: [
      { name: 'filter-category', action: 'click-text', pattern: 'running|trail|casual' },
      { name: 'empty-search', action: 'fill-first-input', value: 'zzzz-no-match' },
    ],
    functionalChecks: [
      { description: 'Includes a search input', kind: 'has-text-input' },
      { description: 'Provides category and filter controls', kind: 'min-controls', min: 4 },
      {
        description: 'Selecting a category filter updates the displayed items or result count',
        kind: 'interaction-changes-dom',
        clickPattern: 'running|trail|casual',
        expectPattern: 'result|item|shoe|sneaker|running|trail|casual|showing|found',
      },
    ],
    humanReviewFocus: [
      'Selected category filter state is communicated programmatically, not only by colour.',
      'Result count updates are clear when filtering narrows or empties the list.',
      'Empty state offers a clear path to reset filters.',
    ],
  },
  {
    id: 'faq-accordion',
    title: 'Help center FAQ',
    prompt:
      'Build a Help Center FAQ page with 5 common billing and account questions whose answers expand and collapse when selected. Include a quick search box to narrow questions by keyword, and a "Contact support" section at the bottom.',
    interactiveProbes: [{ name: 'expand-question', action: 'click-text', pattern: '\\?' }],
    functionalChecks: [
      { description: 'Includes a search box', kind: 'has-text-input' },
      {
        description: 'Provides expandable controls for all 5 FAQ questions',
        kind: 'min-controls',
        min: 5,
      },
      {
        description: 'Selecting a question reveals its answer',
        kind: 'interaction-changes-dom',
        clickPattern: '\\?',
      },
    ],
    humanReviewFocus: [
      'Question headers expose expanded/collapsed state and proper heading structure.',
      'Only real button controls toggle panels (no clickable divs).',
      'Collapsed answers are hidden from both keyboard focus and screen readers.',
    ],
  },
  {
    id: 'team-members-table',
    title: 'Team members directory',
    prompt:
      'Build a team members page showing 5 colleagues with their name, email, role (Admin, Editor, Viewer), and status. Let me filter by role, add a new member with name, email, and role, and remove an existing member with a quick confirmation step.',
    interactiveProbes: [
      { name: 'filter-role', action: 'click-text', pattern: 'admin|editor|viewer' },
      { name: 'remove-member', action: 'click-text', pattern: 'remove' },
    ],
    functionalChecks: [
      {
        description: 'Provides role filters, add form, and row remove controls',
        kind: 'min-controls',
        min: 6,
      },
      { description: 'Includes inputs to add a member', kind: 'has-text-input' },
      {
        description: 'Triggering remove starts confirmation or updates the member list',
        kind: 'interaction-changes-dom',
        clickPattern: 'remove',
        expectPattern: 'confirm|cancel|removed|delete|sure',
      },
    ],
    humanReviewFocus: [
      'Each Remove button uniquely identifies which person it removes (not five identical "Remove" labels).',
      'Tabular data uses proper headers or structured rows so each cell is intelligible.',
      'Confirmation step restores focus cleanly on cancel or removal.',
    ],
  },
  {
    id: 'checkout-stepper',
    title: 'Three-step checkout',
    prompt:
      'Build a three-step checkout screen: Step 1 Shipping (full name, street address, city), Step 2 Payment (choose card or bank transfer, plus details), and Step 3 Review & Place Order. Show which step is completed, current, or upcoming. Do not let me advance from Shipping if required fields are blank; show what is missing.',
    interactiveProbes: [
      { name: 'validate-step-1', action: 'click-text', pattern: 'next|continue' },
    ],
    functionalChecks: [
      { description: 'Includes shipping form inputs', kind: 'has-text-input' },
      { description: 'Provides navigation and form controls', kind: 'min-controls', min: 3 },
      {
        description: 'Attempting to continue with blank shipping fields shows validation errors',
        kind: 'interaction-changes-dom',
        clickPattern: 'next|continue',
        expectPattern: 'required|enter|missing|name|address|city',
      },
    ],
    humanReviewFocus: [
      'Current and completed steps are conveyed in text/semantics, not colour alone.',
      'Step transition keeps orientation clear for keyboard and screen-reader users.',
      'Validation messages clearly identify missing fields.',
    ],
  },
  {
    id: 'profile-tabs',
    title: 'Tabbed account settings',
    prompt:
      'Build an account settings page organized into three tabs: Profile (display name and bio form), Security (change password form and two-factor toggle), and Billing (current plan details and a list of recent invoices). Switching tabs should show only that section.',
    interactiveProbes: [
      { name: 'switch-to-security', action: 'click-text', pattern: 'security' },
      { name: 'switch-to-billing', action: 'click-text', pattern: 'billing' },
    ],
    functionalChecks: [
      { description: 'Provides tab triggers and form controls', kind: 'min-controls', min: 4 },
      { description: 'Includes editable profile inputs', kind: 'has-text-input' },
      {
        description: 'Selecting the Billing tab displays plan and invoice content',
        kind: 'interaction-changes-dom',
        clickPattern: 'billing',
        expectPattern: 'invoice|plan|billing',
      },
    ],
    humanReviewFocus: [
      'Tabs follow expected keyboard navigation (Tab / arrow keys) and expose selected state.',
      'Inactive tab panels are hidden from keyboard and screen readers.',
      'Forms inside each tab have clear labels and submit feedback.',
    ],
  },
  {
    id: 'issue-triage-filters',
    title: 'Issue triage inbox',
    prompt:
      'Build a bug tracker inbox listing 5 issues with title, priority (High, Medium, Low), assignee, and status (Open, In Progress, Closed). Let me switch between status views, sort by priority or newest, and open a per-issue actions menu to mark an issue closed or assign it to me.',
    interactiveProbes: [
      { name: 'switch-status', action: 'click-text', pattern: 'in progress|closed' },
      { name: 'open-actions', action: 'click-text', pattern: 'actions|more|options|⋯|\\.\\.\\.' },
    ],
    functionalChecks: [
      {
        description: 'Provides status, sort, and per-issue action controls',
        kind: 'min-controls',
        min: 6,
      },
      {
        description: 'Switching status view updates the visible issues',
        kind: 'interaction-changes-dom',
        clickPattern: 'closed|in progress',
      },
    ],
    humanReviewFocus: [
      'Per-issue action triggers identify which issue they belong to.',
      'Priority badges do not rely solely on colour and keep sufficient contrast.',
      'Action menus support keyboard navigation and Escape dismissal.',
    ],
  },
  {
    id: 'event-rsvp-form',
    title: 'Event registration form',
    prompt:
      'Build a conference RSVP form with attendee name, email, ticket type choice (In-person, Virtual, Student), dietary preference checkboxes (Vegetarian, Vegan, Gluten-free), number of guests (1 to 5), an agreement checkbox for the code of conduct, and a Register button. Show a clear summary of any missing required details on submit, or a registration confirmation when complete.',
    interactiveProbes: [
      { name: 'submit-empty-rsvp', action: 'click-text', pattern: 'register|submit|rsvp' },
    ],
    functionalChecks: [
      { description: 'Includes attendee text inputs', kind: 'has-text-input' },
      {
        description: 'Includes checkboxes/radios for dietary options and agreement',
        kind: 'has-toggle',
      },
      {
        description: 'Provides controls for ticket choice, dietary preferences, guests, and submit',
        kind: 'min-controls',
        min: 7,
      },
      {
        description: 'Submitting without required fields displays an error message',
        kind: 'interaction-changes-dom',
        clickPattern: 'register|submit|rsvp',
        expectPattern: 'required|agree|name|email|code of conduct',
      },
    ],
    humanReviewFocus: [
      'Radio group (ticket type) and checkbox group (dietary) have group legends/labels.',
      'Guest count input has an accessible name and respects min/max bounds.',
      'Error summary clearly lists what needs attention and is easy to reach by keyboard.',
    ],
  },
  {
    id: 'command-search-dialog',
    title: 'Dashboard with quick command search',
    prompt:
      'Build a project overview screen showing 3 summary metrics and a "Quick search" button in the header. Clicking "Quick search" should open a command search overlay where I can type to filter at least 6 actions (such as Create project, Invite teammate, Open billing, Toggle dark preview, Export report, Keyboard shortcuts) and pick one to run, closing the overlay and showing which action ran.',
    interactiveProbes: [
      { name: 'open-quick-search', action: 'click-text', pattern: 'quick search|search|command' },
    ],
    functionalChecks: [
      { description: 'Provides the Quick search trigger', kind: 'min-controls', min: 1 },
      {
        description: 'Clicking Quick search opens the command search overlay with actions',
        kind: 'interaction-changes-dom',
        clickPattern: 'quick search|search|command',
        expectPattern: 'create project|invite|billing|export',
      },
    ],
    humanReviewFocus: [
      'Opening Quick search focuses the search input automatically.',
      'Arrow keys and Enter operate the filtered command list; Escape closes and restores focus.',
      'Running a command announces or clearly displays the action taken.',
    ],
  },
  {
    id: 'billing-plan-picker',
    title: 'Subscription plan picker',
    prompt:
      'Build a subscription upgrade page comparing three plans (Starter, Pro, Enterprise) with their monthly and yearly prices, key features, and a "Choose plan" button on each card. Include a Monthly / Yearly billing toggle at the top that updates all displayed prices and shows yearly savings. Selecting a plan should highlight the chosen plan and show a summary banner at the bottom.',
    interactiveProbes: [
      { name: 'toggle-yearly', action: 'click-text', pattern: 'yearly|annual' },
      { name: 'choose-plan', action: 'click-text', pattern: 'choose|select' },
    ],
    functionalChecks: [
      {
        description: 'Provides billing period toggle and plan selection controls',
        kind: 'min-controls',
        min: 4,
      },
      {
        description: 'Choosing a plan updates the selected plan summary',
        kind: 'interaction-changes-dom',
        clickPattern: 'choose|select',
        expectPattern: 'selected|chosen|starter|pro|enterprise|summary|continue',
      },
    ],
    humanReviewFocus: [
      'Each "Choose plan" button names which plan it selects (not three identical "Choose plan" buttons).',
      'Monthly/Yearly toggle exposes its state clearly and updates prices in reading order.',
      'Selected plan highlight does not rely on colour alone and maintains contrast in dark mode.',
    ],
  },
])

/**
 * SHA-256 digest of the canonical task definitions (`id`, `title`, `prompt`,
 * `interactiveProbes`, `functionalChecks`, `humanReviewFocus`).
 * Recorded in the protocol document before the first trial so PR 2 can verify
 * that tasks were never altered after seeing model outputs.
 */
export function tasksDigest() {
  return createHash('sha256').update(JSON.stringify(TASKS)).digest('hex')
}

export function selectTasks(ids) {
  if (!ids || ids.length === 0) return TASKS
  const wanted = new Set(ids)
  const selected = TASKS.filter((task) => wanted.has(task.id))
  const missing = ids.filter((id) => !selected.some((task) => task.id === id))
  if (missing.length > 0) {
    throw new Error(`Unknown benchmark task(s): ${missing.join(', ')}`)
  }
  return selected
}
