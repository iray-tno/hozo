---
title: "Graphics & Embedded Content"
description: "Choose how to draw, play, or embed content in a Hozo app."
---

Use [Components](../components/) for controls such as Button, Input, and
Dialog. The packages below handle drawing, playback, and embedded documents,
can be installed separately, and work standalone in an existing React or React
Native app without the Hozo compiler (see [Use packages standalone](../standalone/)).

## Choose a starting point

- **[Charts](./charts/)** — turn data into accessible plots, with a summary and a data table.
- **[SVG](./svg/)** — draw scalable icons, diagrams, and filtered vector graphics.
- **[2D Canvas](./canvas/)** — draw and interact with a retained 2D scene on browser Canvas and Native Skia.
- **[Three.js & 3D](./three/)** — choose portable projection or a GPU renderer for a Three.js scene.
- **[Video & Audio](./media/)** — play media and wire up accessible controls, seeking, and captions.
- **[WebView](./webview/)** — embed a web document and, when needed, [receive messages](./webview/messaging/) from it.
- **[Maps](./maps/)** — show an interactive MapLibre map, with a list of its places a screen reader can walk.
- **[Commit graph](./commit-graph/)** — list commits with their branches and merges drawn beside them.

Each guide names the dependencies it needs on Web and Native. See the
[Conformance Matrix](../../conformance/) for the scope of compatibility checks.
