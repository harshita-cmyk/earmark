import { useMemo, useState } from 'react'
import { HEADER_STYLES } from '../audio/sonification.ts'
import { generate, toBank } from '../generator/generate.ts'
import type { GraphDifficulty, HeaderStyle } from '../types.ts'
import { Lesson } from './Lesson.tsx'

export function ParallelPrototyping() {
  const [level, setLevel] = useState<GraphDifficulty>('medium')
  const [style, setStyle] = useState<HeaderStyle>('labels')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const bank = useMemo(() => toBank(generate(seed, level)), [seed, level])
  const chosen = HEADER_STYLES.find((h) => h.id === style)!
  return (
    <section className="prototyping" aria-labelledby="prototyping-title">
      <header>
        <h2 id="prototyping-title">Parallel Prototyping</h2>
        <p className="lede">Compare three ways to communicate graph context through audio before the graph plays.</p>
        <p><strong>Research question</strong><br />
          How does the amount and structure of spoken contextual information influence users' ability to interpret sonified graphs?
        </p>
        <p>Switching prototypes keeps the current graph and questions the same so you can compare the introductions directly.</p>
      </header>
      <div className="prototyping-setup">
        <label>
          <span>Graph difficulty</span>
          <select value={level} onChange={(e) => setLevel(e.target.value as GraphDifficulty)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label>
          <span>Narration prototype</span>
          <select value={style} onChange={(e) => setStyle(e.target.value as HeaderStyle)}>
            {HEADER_STYLES.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <button type="button" className="secondary" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>New set</button>
        <span className="hint">Set #{seed}</span>
      </div>
      <p className="hint">{chosen.tests} Changing the header keeps the same graphs and questions.</p>
      <Lesson key={`${seed}-${level}`} mode="tutorial" showGraph bank={bank} headerStyle={style} />
    </section>
  )
}
