import { Svg } from '@hozo/svg'

export function FilterComparison({ idPrefix }: { idPrefix: string }) {
  const soft = `${idPrefix}-soft`
  const expanded = `${idPrefix}-expanded`
  return (
    <Svg
      width="100%"
      height={112}
      viewBox="0 0 300 112"
      accessibilityLabel="Three blue badges: original, grayscale with soft edges, and expanded with sharp edges"
    >
      <Svg.Defs>
        <Svg.Filter id={soft} x="-25%" y="-25%" width="150%" height="150%">
          <Svg.FeColorMatrix in="SourceGraphic" type="saturate" values="0" result="gray" />
          <Svg.FeGaussianBlur in="gray" stdDeviation="2" />
        </Svg.Filter>
        <Svg.Filter id={expanded} x="-25%" y="-25%" width="150%" height="150%">
          <Svg.FeMorphology in="SourceGraphic" operator="dilate" radius="5" />
        </Svg.Filter>
      </Svg.Defs>
      <Svg.Rect width={300} height={112} rx={8} fill="#f8fafc" />
      <Svg.Circle cx={50} cy={44} r={20} fill="#2563eb" />
      <Svg.Circle cx={150} cy={44} r={20} fill="#2563eb" filter={`url(#${soft})`} />
      <Svg.Circle cx={250} cy={44} r={20} fill="#2563eb" filter={`url(#${expanded})`} />
      <Svg.Text x={50} y={93} textAnchor="middle" fontSize={13} fill="#0f172a">
        Original
      </Svg.Text>
      <Svg.Text x={150} y={93} textAnchor="middle" fontSize={13} fill="#0f172a">
        Core blur
      </Svg.Text>
      <Svg.Text x={250} y={93} textAnchor="middle" fontSize={13} fill="#0f172a">
        Extended dilate
      </Svg.Text>
    </Svg>
  )
}
