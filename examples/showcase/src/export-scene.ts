import type { CanvasScene } from '@hozo/canvas'
import { height, width } from './png-pixels.ts'

export const exportViewport = { width, height, viewBox: [10, 5, width, height] as const }

// Metro supplies a resource ID. The Web host imports the same PNG inline
// so the standalone SVG can carry its pixels without fetching a URL.
export function exportScene(texture: string | number) {
  return [
    {
      kind: 'group',
      props: { transform: { translateX: 20, translateY: 15 } },
      children: [
        {
          kind: 'group',
          props: { transform: { translateX: 4 } },
          children: [
            {
              kind: 'clip',
              props: { x: 0, y: 0, width: 48, height: 40 },
              children: [{ kind: 'path', props: { path: 'M0 0 H75 V40 H0 Z', fill: '#2563eb' } }],
            },
            {
              kind: 'triangle-mesh',
              props: {
                vertices: [
                  { x: 76, y: 0 },
                  { x: 116, y: 0 },
                  { x: 116, y: 40 },
                  { x: 76, y: 40 },
                ],
                indices: [0, 1, 2, 0, 2, 3],
                texture: {
                  source: texture,
                  filter: 'nearest',
                  coordinates: [
                    { x: 0, y: 0 },
                    { x: 1, y: 0 },
                    { x: 1, y: 1 },
                    { x: 0, y: 1 },
                  ],
                },
              },
            },
            {
              kind: 'text',
              props: {
                text: 'Harbour',
                x: 0,
                y: 70,
                fontSize: 18,
                fill: '#0f172a',
                decorative: true,
              },
            },
          ],
        },
      ],
    },
  ] as const satisfies CanvasScene
}
