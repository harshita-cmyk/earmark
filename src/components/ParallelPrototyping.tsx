/**
 * Practice: training-style lesson (graph visible) on generated graphs.
 * Pick a difficulty, press "New set" for a fresh seed. Same seed, same set.
 * The header switch plays the same graph with one of the three header
 * prototypes (Part A, parallel prototyping).
 */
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
    <>
      <div className="controls practice-controls">
        <label>
          Difficulty{' '}
          <select value={level} onChange={(e) => setLevel(e.target.value as GraphDifficulty)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label>
          Header{' '}
          <select value={style} onChange={(e) => setStyle(e.target.value as HeaderStyle)}>
            {HEADER_STYLES.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <button type="button" className="secondary" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>New set</button>
        <span className="hint">Set #{seed}</span>
      </div>
      <p className="hint">{chosen.tests} Changing the header keeps the same graphs and questions.</p>
      <Lesson key={`${seed}-${level}`} mode="tutorial" showGraph bank={bank} headerStyle={style} />
    </>
  )
}
