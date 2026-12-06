import { useId, useMemo, useRef, useState } from 'react'
import { generate, toBank } from '../generator/generate.ts'
import type { GraphDifficulty, HeaderStyle } from '../types.ts'
import { Lesson } from './Lesson.tsx'
import { PrototypeChoices } from './PrototypeComparison.tsx'

export function ParallelPrototyping() {
  const [level, setLevel] = useState<GraphDifficulty>('medium')
  const [style, setStyle] = useState<HeaderStyle>('labels')
  const [{ seed, difficulty }, setGraphSet] = useState(() => ({
    seed: Math.floor(Math.random() * 1e9),
    difficulty: level,
  }))
  const difficultyId = useId()
  const newSetButton = useRef<HTMLButtonElement>(null)
  const newSet = () => setGraphSet((previous) => ({
    seed: (previous.seed + 1) % 1e9,
    difficulty: level,
  }))
  const bank = useMemo(() => toBank(generate(seed, difficulty)), [seed, difficulty])
  return (
    <section className="prototyping" aria-labelledby="prototyping-title">
      <header>
        <h2 id="prototyping-title">Parallel Prototyping</h2>
        <p className="lede">Which method of communicating graph context through audio helps users answer graph interpretation questions most accurately?</p>
        <p>The three prototypes describe graph context differently. The same sonification method turns each graph into piano notes. Choose a prototype, then listen and answer. Switching prototypes keeps the current graph and question. Select a difficulty and click New set to generate a different set.</p>
      </header>
      <PrototypeChoices selected={style} onSelect={setStyle} />
      <div className="prototyping-setup">
        <label htmlFor={difficultyId}>Graph difficulty</label>
        <div className="prototyping-setup-controls">
          <div className="prototyping-difficulty">
            <select id={difficultyId} value={level} onChange={(e) => setLevel(e.target.value as GraphDifficulty)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <button type="button" className="secondary" ref={newSetButton} onClick={newSet}>New set</button>
          <span className="prototyping-set-id">Set #{seed}</span>
        </div>
      </div>
      <Lesson key={seed} bank={bank} prototyping={{
        style,
        onRestarted: () => newSetButton.current?.focus(),
      }} />
    </section>
  )
}
