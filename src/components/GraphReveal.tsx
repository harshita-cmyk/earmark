import type { Graph, Point, Sonification } from '../types.ts'
import { LineChart } from './LineChart.tsx'
import { DataTable } from './DataTable.tsx'

export function GraphReveal({ graph, activePosition = null, includeTable = true, headingLevel = 3 }: { graph: Graph; sonification: Sonification; activePosition?: Point | null; includeTable?: boolean; headingLevel?: 3 | 4 }) {
  const Heading = headingLevel === 4 ? 'h4' : 'h3'
  return <section className="reveal" aria-label="Graph">
    <Heading>Graph and playback position</Heading>
    <LineChart series={graph} activePosition={activePosition} />
    {includeTable && <DataTable graph={graph} />}
  </section>
}
