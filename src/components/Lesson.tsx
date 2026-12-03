/**
 * The lesson state machine. Connects graphs (P1), audio (P2) and quiz (P3).
 * Owner: Person 4.
 *
 * Flow:  intro -> [listen -> answer -> reveal] x N -> results
 *
 * `showGraph` is the only difference between Training and Test: Training
 * shows the chart (with the playhead) while the clip plays and while the
 * listener answers; Test keeps it hidden until the answer is in.
 *
 * TODO (Person 4): persist progress in localStorage, limit replays per
 * question (and record the count), keyboard shortcuts (space = play).
 */
import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
import { chartPosition } from '../graph/coordinates.ts'
import { buildPreamble, sonify } from '../audio/sonification.ts'
import type { PlaybackMode } from '../audio/player.ts'
import { usePlayer } from '../audio/usePlayer.ts'
import { getGraph } from '../data/graphs.ts'
import { QUESTIONS, TEST_QUESTIONS } from '../data/questions.ts'
import { checkAnswer, orderQuestions, scoreAnswers } from '../quiz/quiz.ts'
import { INITIAL_LISTENING, listeningReducer } from '../quiz/listening.ts'
import type { AnswerRecord, Graph, LessonPhase, Question } from '../types.ts'
import { ProtocolSummary } from './ProtocolSummary.tsx'
import { StoppedPosition } from './StoppedPosition.tsx'
import { DataTable } from './DataTable.tsx'
import { GraphReveal } from './GraphReveal.tsx'
import { ProgressBar } from './ProgressBar.tsx'
import { ProtocolIntro } from './ProtocolIntro.tsx'
import { QuestionCard } from './QuestionCard.tsx'
import { PrototypeComparison } from './PrototypeComparison.tsx'
import type { ComponentProps } from 'react'
import { Results } from './Results.tsx'

export interface LessonBank { questions: Question[]; graphs: Record<string, Graph> }

function initialPhase(bank?: LessonBank): LessonPhase {
  return bank ? { kind: 'question', index: 0, stage: 'listen' } : { kind: 'intro' }
}

export function Lesson({ mode = 'tutorial', showGraph = mode !== 'test', bank, comparison }: { mode?: 'tutorial' | 'test'; showGraph?: boolean; bank?: LessonBank; comparison?: Omit<ComponentProps<typeof PrototypeComparison>, 'graph' | 'sonification'> }) {
  const questionBank = bank?.questions ?? (mode === 'test' ? TEST_QUESTIONS : QUESTIONS)
  const lookup = (id: string) => bank?.graphs[id] ?? getGraph(id)

  const [questions, setQuestions] = useState(() => orderQuestions(questionBank))
  const [phase, setPhase] = useState<LessonPhase>(() => initialPhase(bank))
  const [answers, setAnswers] = useState<AnswerRecord[]>([])
  const [listening, dispatchListening] = useReducer(listeningReducer, INITIAL_LISTENING)
  const hasListened = listening.completed
  const instructionsId = useId()
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const player = usePlayer()
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('complete')
  const [introductionComplete, setIntroductionComplete] = useState(false)
  const questionFocus = useRef<HTMLElement>(null)
  const focusAfterNavigation = useRef(false)
  useEffect(() => {
    if (focusAfterNavigation.current) {
      questionFocus.current?.focus()
      focusAfterNavigation.current = false
    }
  }, [phase])

  const question = phase.kind === 'question' ? questions[phase.index] : null
  const graph = question ? lookup(question.graphId) : null
  const sonification = useMemo(() => (graph ? sonify(graph) : null), [graph])
  const current = answers.find((a) => a.questionId === question?.id) ?? null

  const restart = () => {
    focusAfterNavigation.current = Boolean(comparison)
    setIntroductionComplete(false)
    player.reset()
    setQuestions(orderQuestions(questionBank))
    setAnswers([])
    dispatchListening({ type: 'reset' })
    setPhase(initialPhase(bank))
  }

  const goToQuestion = (index: number) => {
    focusAfterNavigation.current = Boolean(comparison)
    setIntroductionComplete(false)
    player.reset()
    dispatchListening({ type: 'reset' })
    if (index >= questions.length) setPhase({ kind: 'results' })
    else setPhase({ kind: 'question', index, stage: 'listen' })
  }

  const play = (mode: PlaybackMode = 'complete') => {
    if (!sonification || !graph) return
    setPlaybackMode(mode)
    setIntroductionComplete(false)
    const preamble = buildPreamble(sonification, graph, comparison?.selected)
    if (mode === 'introduction') {
      const request = player.play(sonification, preamble, mode)
      void request.finished.then((outcome) => {
        if (mounted.current && outcome.kind === 'completed') setIntroductionComplete(true)
      })
      return
    }
    const generation = listening.generation
    dispatchListening({ type: 'started', generation })
    const request = player.play(sonification, preamble)
    void request.finished.then((outcome) => {
      if (mounted.current) dispatchListening({ type: 'settled', generation, outcome: outcome.kind })
    })
  }

  const answer = (chosenIndex: number) => {
    if (!question || phase.kind !== 'question' || !hasListened || current) return
    player.stop()
    setAnswers((prev) => [...prev, checkAnswer(question, chosenIndex)])
    setPhase({ ...phase, stage: 'reveal' })
  }

  if (phase.kind === 'intro') {
    return <ProtocolIntro player={player} mode={mode} onStart={() => goToQuestion(0)} />
  }

  if (phase.kind === 'results') {
    const results = <Results result={scoreAnswers(answers)} questions={questions} onRestart={restart} />
    return comparison ? <div ref={(element) => { questionFocus.current = element }} tabIndex={-1} role="group" aria-label="Prototyping results">{results}</div> : results
  }

  if (!question || !graph || !sonification) return null
  const busy = player.status !== 'idle' && player.status !== 'error'
  const activePosition = chartPosition(sonification, player.activeIndex, player.stoppedPosition)

  const graphVisible = showGraph || phase.stage === 'reveal'

  return (
    <section className="lesson">
      {comparison && <PrototypeComparison {...comparison} graph={graph} sonification={sonification}
        onSelect={(style) => {
          player.reset()
          setIntroductionComplete(false)
          comparison.onSelect(style)
        }} />}
      {comparison && <h3 ref={(element) => { questionFocus.current = element }} tabIndex={-1}>Graph {phase.index + 1} of {questions.length}</h3>}
      <ProtocolSummary graph={graph} sonification={sonification} headingLevel={comparison ? 3 : 2} playback={<>
          <ProgressBar current={phase.index + 1} total={questions.length} />

          <div className="controls">
            {comparison ? <>
              <button type="button" className="secondary" onClick={() => play('introduction')}>Listen to introduction only</button>
              <button type="button" onClick={() => play()}>Listen to complete graph</button>
              <button type="button" className="secondary" aria-disabled={!busy}
                onClick={() => { if (busy) player.stopAndAnnounce(graph) }}>Stop</button>
            </> : <button type="button" onClick={busy ? () => player.stopAndAnnounce(graph) : () => play()}>
              {busy ? 'Stop' : listening.attempted ? 'Replay' : 'Play'}
            </button>}
          </div>

          <p id={instructionsId} className="hint" role="status">
            {current ? 'Answer recorded. Continue to the next question when ready.'
              : comparison && busy ? playbackMode === 'introduction' ? 'Playing the introduction.' : 'Playing the complete graph and introduction.'
              : hasListened ? 'Graph playback complete. You can answer now or replay the graph.'
              : introductionComplete ? 'Introduction complete. Listen to the complete graph to answer.'
              : listening.attempted && !busy ? 'Playback did not complete. Replay the entire graph to answer.'
              : 'Listen to the entire graph before answering. Answers become available when playback finishes.'}
          </p>
          <StoppedPosition graph={graph} position={player.stoppedPosition} />
          {player.error && <p role="alert">{player.error}</p>}
        </>}>
        {graphVisible && <GraphReveal graph={graph} sonification={sonification} activePosition={activePosition} includeTable={false} headingLevel={comparison ? 4 : 3} />}
      </ProtocolSummary>
      <QuestionCard
        question={question}
        chosenIndex={current?.chosenIndex ?? null}
        disabled={!hasListened}
        instructionsId={instructionsId}
        onAnswer={answer}
      />

      {phase.stage === 'reveal' && (
        <button type="button" onClick={() => goToQuestion(phase.index + 1)}>
          {phase.index + 1 < questions.length ? 'Next question' : 'See results'}
        </button>
      )}
      {graphVisible && <DataTable graph={graph} />}
    </section>
  )
}
