import { useId } from 'react'
import { buildPreamble, HEADER_STYLES } from '../audio/sonification.ts'
import type { Graph, HeaderStyle, Sonification } from '../types.ts'

export function PrototypeComparison({ graph, sonification, order, selected, onSelect, onShuffle }: {
  graph: Graph
  sonification: Sonification
  order: typeof HEADER_STYLES
  selected: HeaderStyle
  onSelect: (style: HeaderStyle) => void
  onShuffle: () => void
}) {
  const group = useId()
  return (
    <section className="prototype-comparison" aria-labelledby={`${group}-heading`}>
      <h3 id={`${group}-heading`}>Compare narration prototypes</h3>
      <fieldset className="prototype-options">
        <legend>Narration prototype</legend>
        <div className="prototype-grid">
          {order.map(({ id, name, description }) => (
            <label className="prototype-card" key={id}>
              <input type="radio" name={group} value={id} checked={selected === id}
                aria-labelledby={`${group}-${id}-name`} aria-describedby={`${group}-${id}`} onChange={() => onSelect(id)} />
              <strong id={`${group}-${id}-name`}>{name}</strong>
              <span id={`${group}-${id}`}>{description}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="controls">
        <button type="button" className="secondary" onClick={onShuffle}>Shuffle prototype order</button>
        <output className="hint" aria-live="polite">Order: {order.map(({ name }) => name[0]).join(', ')}</output>
      </div>
      <details className="prototype-transcripts">
        <summary>Compare introduction transcripts</summary>
        <p className="hint">Each transcript uses the current graph. Reference notes appear in playback order.</p>
        <div className="prototype-grid">
          {order.map(({ id, name }) => (
            <section key={id}>
              <h4>{name}</h4>
              <ol>
                {buildPreamble(sonification, graph, id).map((item, index) => (
                  <li key={index}>{'say' in item ? item.say : `Reference note: ${item.name}`}</li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </details>
    </section>
  )
}
