import { useId, useMemo, useRef, useState } from 'react'
import { generate, toBank } from '../generator/generate.ts'
import type { GraphDifficulty, HeaderStyle } from '../types.ts'
import { Lesson } from './Lesson.tsx'
import { PrototypeChoices } from './PrototypeComparison.tsx'

export function ParallelPrototyping() {
  const [level, setLevel] = useState<GraphDifficulty>('medium')
  const [style, setStyle] = useState<HeaderStyle>('labels')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const difficultyId = useId()
  const newSetButton = useRef<HTMLButtonElement>(null)
  const newSet = () => setSeed((previous) => (previous + 1) % 1e9)
  const bank = useMemo(() => toBank(generate(seed, level)), [seed, level])
  return (
    <section className="prototyping" aria-labelledby="prototyping-title">
      <header>
        <h2 id="prototyping-title">Parallel Prototyping</h2>
        <p className="lede">Which method of communicating graph context through audio helps users answer graph interpretation questions most accurately?</p>
        <p>The three prototypes describe graph context differently. The same sonification method turns each graph into piano notes. Choose a prototype, then listen and answer. Changing prototypes starts a fresh set at the same difficulty.</p>
      </header>
      <PrototypeChoices selected={style} onSelect={(prototype) => {
        setStyle(prototype)
        newSet()
      }} />
      <div className="prototyping-setup">
        <label htmlFor={difficultyId}>Graph difficulty</label>
        <div className="prototyping-setup-controls">
          <div className="prototyping-difficulty">
            <select id={difficultyId} value={level} onChange={(e) => {
              setLevel(e.target.value as GraphDifficulty)
              newSet()
            }}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <button type="button" className="secondary" ref={newSetButton} onClick={newSet}>New set</button>
          <span className="prototyping-set-id">Set #{seed}</span>
        </div>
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
