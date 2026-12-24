---
title: "Agents & other renderers"
description: "Render Hozo components from an agent's messages, or compile them for a renderer other than React DOM and React Native."
sidebar:
  order: 0
  label: Overview
---

Most apps write components and compile them with
[a build integration](../getting-started/) for the Web and React Native.
The packages here change one side of that:

- **[Agent-driven UI (A2UI)](./a2ui/)**: an AI agent sends declarative A2UI
  messages, and `@hozo/a2ui` renders them with your compiled `@hozo/ui`
  components on the Web and React Native. The agent picks from a strict
  catalog and cannot inject CSS or HTML.
- **[Widgets (SwiftUI & Jetpack Glance)](./widgets/)**: `hozo widget` and
  `compiler.compileWidget` compile strictly declarative Hozo TSX components
  into standalone Apple SwiftUI (WidgetKit, AppIntents, Live Activities) and
  Android Jetpack Glance 1.1 source files with no JavaScript runtime.
- **[NitroUI](./nitro-ui/)** (experimental): `@hozo/nitro-ui` compiles the
  same components to NitroUI host views instead of React Native's. It emits
  no accessibility props yet, so it is not for apps people use.
