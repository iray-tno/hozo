---
title: "RFCs"
description: "Find Hozo's proposals, implementation trackers and settled design decisions by topic."
sidebar:
  order: 4
---

Start here when you want to know **why a feature works this way** or
where a proposed change is being discussed. For how to use a feature
today, use its guide or reference page instead.

- An **RFC** is the living specification of one area: what it does now,
  what has been verified, and what is still missing. It is updated with the
  code, and can be a draft, partially implemented, or superseded. Check the
  status and tracker in the [RFC index](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/README.md).
- A [**design decision**](../decisions/) records why one question was
  answered as it was: the evidence, what was rejected, and what would reopen
  it. If a decision supersedes part of an RFC, follow that decision for the
  affected scope.
- The [**Conformance Matrix**](../../../conformance/) reports measured
  behaviour. An RFC or a closed tracker is not evidence that every
  scenario in the design has been verified.

## Compiler and styling

- [RFC 007: Tailwind precedence](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/007-canonical-tailwind-order.md)
  and [RFC 010: shared styling facts](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/010-one-styling-fact-model.md).
  See [Architecture](../architecture/) for where those decisions apply.
- [RFC 006: Native text inheritance](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/006-native-text-inheritance.md)
  is useful background; [decision 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md)
  supersedes it for the default.

## Components, navigation and graphics

- [Runtime behaviors (001)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/001-universal-behaviors.md),
  [Dialog (002)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/002-universal-dialog.md)
  and [navigation (003)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/003-universal-navigation-and-links.md)
  describe cross-platform interaction and accessibility contracts.
- [3D renderer families (004)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/004-three-renderer-families.md),
  [media (005)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/005-universal-media.md),
  [charts (015)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/015-charts.md)
  and [maps (022)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/022-maps.md)
  describe which parts are shared and which belong to the platform.
- [Splitter (008)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/008-window-splitter.md),
  [Code blocks (009)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/009-code-blocks.md),
  [Windowed Table (014)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/014-windowed-table.md)
  and [SortableList (023)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/023-sortable-list.md)
  describe authoring, layout and interaction for specific components.

## Tooling

- [Project scaffolding (024)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/024-create-hozo.md)
  describes `npm create hozo` and its bundled starter templates.
- [Screen copies (026)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/026-hozo-add-screens.md)
  describes `hozo add screen/sign-in`, `hozo add screen/settings` and `hozo add screen/search-list`.
- [CLI (011)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/011-hozo-cli.md),
  [add (012)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/012-hozo-add.md)
  and [init (013)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/013-hozo-init.md)
  cover adopting Hozo and bringing components into your app.
- [App accessibility review (025, draft)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/025-app-accessibility-report.md)
  proposes a handoff from static findings to human checks. The report
  command is not available yet.
- [Package stability (027)](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/027-package-stability.md)
  proposes which packages are stable and what 1.0 requires.
