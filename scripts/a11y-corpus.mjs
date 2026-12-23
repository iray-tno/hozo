// Keep the same selection rules as dry-fit, including tests in the audited
// source directory. Report target selection separately from JSX lowering.
export function summarizeA11y(report) {
  if (report.corpus.dirty !== false) {
    throw new Error(`${report.corpus.name}: expected a clean, pinned checkout`)
  }
  if (!report.files.length) throw new Error(`${report.corpus.name}: empty source selection`)

  function summarizeTarget(backend) {
    const selected = report.files.filter((file) => file.targets[backend])
    let lowered = 0
    let withoutComponents = 0
    let failed = 0
    for (const file of selected) {
      const target = file.targets[backend]
      if (target.status !== 'completed') failed++
      else if (target.semanticComponents > 0) lowered++
      else withoutComponents++
    }

    // Preserve module diagnostics even when no component was lowered.
    // Counting findings and affected files answers two different questions.
    const findings = report.findings.filter(
      (item) => item.backend === backend && /^(A11Y_|ARIA_)/.test(item.code),
    )
    const byCode = {}
    for (const { code } of findings) byCode[code] = (byCode[code] ?? 0) + 1
    return {
      selected: selected.length,
      lowered,
      withoutComponents,
      failed,
      findings: findings.length,
      affectedFiles: new Set(findings.map((item) => item.file)).size,
      byCode,
    }
  }

  return {
    name: report.corpus.name,
    commit: report.corpus.commit,
    sourceSha256: report.corpus.sourceSha256,
    files: report.files.length,
    parseOrCompileFailures: report.lowering.parseOrCompileFailures,
    web: summarizeTarget('web'),
    native: summarizeTarget('native'),
  }
}
