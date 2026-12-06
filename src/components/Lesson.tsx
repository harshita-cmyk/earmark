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
import { useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { chartPosition } from '../graph/coordinates.ts'
import { buildPreamble, SHORT_LABEL_HEADER_STYLE, sonify } from '../audio/sonification.ts'
import { usePlayer } from '../audio/usePlayer.ts'
import { getGraph } from '../data/graphs.ts'
import { QUESTIONS, TEST_QUESTIONS } from '../data/questions.ts'
import { checkAnswer, orderQuestions, scoreAnswers } from '../quiz/quiz.ts'
import { INITIAL_LISTENING, listeningReducer } from '../quiz/listening.ts'
import type { AnswerRecord, Graph, HeaderStyle, LessonPhase, Question } from '../types.ts'
import { ProtocolSummary } from './ProtocolSummary.tsx'
import { StoppedPosition } from './StoppedPosition.tsx'
import { DataTable } from './DataTable.tsx'
import { GraphReveal } from './GraphReveal.tsx'
import { ProgressBar } from './ProgressBar.tsx'
import { ProtocolIntro } from './ProtocolIntro.tsx'
import { QuestionCard } from './QuestionCard.tsx'
import { PrototypeTranscripts } from './PrototypeComparison.tsx'
import { Results } from './Results.tsx'

export interface LessonBank { questions: Question[]; graphs: Record<string, Graph> }

function initialPhase(bank?: LessonBank): LessonPhase {
  return bank ? { kind: 'question', index: 0, stage: 'listen' } : { kind: 'intro' }
}

export function Lesson({ mode = 'tutorial', showGraph = mode !== 'test', bank, prototyping }: { mode?: 'tutorial' | 'test'; showGraph?: boolean; bank?: LessonBank; prototyping?: { style: HeaderStyle; onRestarted: () => void } }) {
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

  const style = prototyping?.style
  const [previousStyle, setPreviousStyle] = useState(style)
  if (style !== previousStyle) {
    setPreviousStyle(style)
    if (phase.kind === 'question' && question) {
      dispatchListening({ type: 'reset' })
      setAnswers((previous) => previous.filter((answer) => answer.questionId !== question.id))
      setPhase({ ...phase, stage: 'listen' })
    }
  }

  const resetPlayback = player.reset
  useLayoutEffect(() => {
    if (style) resetPlayback()
  }, [style, resetPlayback])

  const restart = () => {
    player.reset()
    if (!prototyping) setQuestions(orderQuestions(questionBank))
    setAnswers([])
    dispatchListening({ type: 'reset' })
    setPhase(initialPhase(bank))
    prototyping?.onRestarted()
  }

  const goToQuestion = (index: number) => {
    focusAfterNavigation.current = Boolean(prototyping)
    player.reset()
    dispatchListening({ type: 'reset' })
    if (index >= questions.length) setPhase({ kind: 'results' })
    else setPhase({ kind: 'question', index, stage: 'listen' })
  }

  const play = () => {
    if (!sonification || !graph) return
    const preamble = buildPreamble(sonification, graph, style ?? SHORT_LABEL_HEADER_STYLE)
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
    focusAfterNavigation.current = Boolean(prototyping)
    setPhase({ ...phase, stage: 'reveal' })
  }

  if (phase.kind === 'intro') {
    return <ProtocolIntro player={player} mode={mode} onStart={() => goToQuestion(0)} />
  }

  if (phase.kind === 'results') {
    const results = <Results result={scoreAnswers(answers)} questions={questions} onRestart={restart} />
    return prototyping ? <div ref={(element) => { questionFocus.current = element }} tabIndex={-1} role="group" aria-label="Prototyping results">{results}</div> : results
  }

  if (!question || !graph || !sonification) return null
  const busy = player.status !== 'idle' && player.status !== 'error'
  const activePosition = chartPosition(sonification, player.activeIndex, player.stoppedPosition)

  const revealed = phase.stage === 'reveal'
  const graphVisible = revealed || (!prototyping && showGraph)
  const progress = <ProgressBar current={phase.index + 1} total={questions.length} />
  const playback = <>
    {!prototyping && progress}
    <div className="controls">
      <button type="button" onClick={busy ? () => {
        if (prototyping) player.stop()
        else player.stopAndAnnounce(graph)
      } : play}>
        {busy ? 'Stop' : listening.attempted && !prototyping ? 'Replay' : 'Play'}
      </button>
    </div>

    <p id={instructionsId} className="hint" role="status">
      {current ? 'Answer recorded. Continue to the next question when ready.'
        : hasListened ? 'Graph playback complete. You can answer now or replay the graph.'
        : listening.attempted && !busy ? 'Playback did not complete. Replay the entire graph to answer.'
        : 'Listen to the entire graph before answering. Answers become available when playback finishes.'}
    </p>
    {!prototyping && <StoppedPosition graph={graph} position={player.stoppedPosition} />}
    {player.error && <p role="alert">{player.error}</p>}
  </>
  const graphReveal = graphVisible && <GraphReveal graph={graph} sonification={sonification}
    activePosition={activePosition} includeTable={false} headingLevel={prototyping ? 4 : 3} />

  return (
    <section className="lesson">
      {prototyping ? <>
        <h3 ref={revealed ? undefined : (element) => { questionFocus.current = element }} tabIndex={-1}>
          Question {phase.index + 1} of {questions.length}
        </h3>
        {playback}
      </> : <ProtocolSummary graph={graph} sonification={sonification} playback={playback}>{graphReveal}</ProtocolSummary>}
      <QuestionCard
        question={question}
        chosenIndex={current?.chosenIndex ?? null}
        disabled={!hasListened}
        instructionsId={instructionsId}
        onAnswer={answer}
        feedbackRef={prototyping ? (element) => { questionFocus.current = element } : undefined}
      />

      {prototyping && revealed && <>
        <ProtocolSummary graph={graph} sonification={sonification} headingLevel={3}>{graphReveal}</ProtocolSummary>
        <DataTable graph={graph} />
        <PrototypeTranscripts graph={graph} sonification={sonification} />
      </>}
      {revealed && (
        <button type="button" onClick={() => goToQuestion(phase.index + 1)}>
          {phase.index + 1 < questions.length ? 'Next question' : 'See results'}
        </button>
      )}
      {!prototyping && graphVisible && <DataTable graph={graph} />}
    </section>
  )
}
