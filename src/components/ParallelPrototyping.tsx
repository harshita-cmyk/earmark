import { useMemo, useRef, useState } from 'react'
import { generate, toBank } from '../generator/generate.ts'
import type { GraphDifficulty, HeaderStyle } from '../types.ts'
import { Lesson } from './Lesson.tsx'
import { PrototypeChoices } from './PrototypeComparison.tsx'

export function ParallelPrototyping() {
  const [level, setLevel] = useState<GraphDifficulty>('medium')
  const [style, setStyle] = useState<HeaderStyle>('labels')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const newSetButton = useRef<HTMLButtonElement>(null)
  const newSet = () => setSeed((previous) => (previous + 1) % 1e9)
  const bank = useMemo(() => toBank(generate(seed, level)), [seed, level])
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
      <PrototypeChoices selected={style} onSelect={(prototype) => {
        setStyle(prototype)
        newSet()
      }} />
      <div className="prototyping-setup">
        <label>
          <span>Graph difficulty</span>
          <select value={level} onChange={(e) => {
            setLevel(e.target.value as GraphDifficulty)
            newSet()
          }}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <button type="button" className="secondary" ref={newSetButton} onClick={newSet}>New set</button>
        <span className="hint">Set #{seed}</span>
      </div>
      <Lesson key={`${seed}-${level}`} bank={bank} prototyping={{
        style,
        onRestart: () => {
          newSet()
          newSetButton.current?.focus()
        },
      }} />
    </section>
  )
}
