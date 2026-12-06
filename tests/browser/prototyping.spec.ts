import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { buildPreamble, preambleText, sonify } from '../../src/audio/sonification.ts'
import { GRAPHS, TEST_GRAPHS, TUTORIAL_GRAPHS } from '../../src/data/graphs.ts'

declare global {
  interface Window {
    testSpeech: string[]
    speechCancelled: number
    speechDelay: number
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.testSpeech = []
    window.speechCancelled = 0
    window.speechDelay = 15
    speechSynthesis.speak = (utterance) => {
      window.testSpeech.push(utterance.text)
      window.setTimeout(() => utterance.onend?.(new SpeechSynthesisEvent('end', { utterance })), window.speechDelay)
    }
    speechSynthesis.cancel = () => { window.speechCancelled++ }
  })
  if (process.env.EARMARK_REAL_PIANO) return

  // A short PCM tone keeps browser tests independent of the piano sample CDN.
  const sampleRate = 8000
  const pcm = Buffer.alloc(44 + sampleRate * 2)
  pcm.write('RIFF', 0)
  pcm.writeUInt32LE(pcm.length - 8, 4)
  pcm.write('WAVEfmt ', 8)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(1, 22)
  pcm.writeUInt32LE(sampleRate, 24)
  pcm.writeUInt32LE(sampleRate * 2, 28)
  pcm.writeUInt16LE(2, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(sampleRate * 2, 40)
  for (let index = 0; index < sampleRate; index++) {
    pcm.writeInt16LE(Math.round(1500 * Math.sin(2 * Math.PI * 440 * index / sampleRate)), 44 + index * 2)
  }

  await page.route('https://tonejs.github.io/audio/salamander/**', (route) => route.fulfill({
    contentType: 'audio/wav',
    headers: { 'access-control-allow-origin': '*' },
    body: pcm,
  }))
})

async function expectAuditoryAssessment(page: Page) {
  await expect(page.locator('svg.chart')).toHaveCount(0)
  await expect(page.locator('.graph-information, .prototype-transcripts, .stopped-position, table')).toHaveCount(0)
  const tree = await page.locator('.prototyping').ariaSnapshot()
  expect(tree).not.toMatch(/Graph information|Recorded graph data|Compare introduction transcripts|Horizontal axis|Vertical axis/)
}

test('assesses interpretation by keyboard and reveals graph information only after an answer', async ({ page }) => {
  await page.goto('/#practice')
  await expect(page.getByRole('link', { name: 'Parallel Prototyping' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Parallel Prototyping' })).toBeVisible()
  await expect(page.getByText('Which method of communicating graph context through audio helps users answer graph interpretation questions most accurately?')).toBeVisible()
  const radios = page.getByRole('radio')
  await expect(radios).toHaveCount(3)
  await expect(radios.nth(0)).toHaveAccessibleName('A. Full sentences')
  await expect(radios.nth(1)).toHaveAccessibleName('B. Short labels')
  await expect(radios.nth(2)).toHaveAccessibleName('C. Numbers and notes only')
  await expect(page.getByRole('button', { name: /Shuffle|introduction only|complete graph/ })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))
  await expectAuditoryAssessment(page)

  const set = page.getByText(/^Set #/)
  const originalSet = await set.textContent()
  const difficulty = page.getByLabel('Graph difficulty')
  const labels = page.getByRole('radio', { name: 'B. Short labels' })
  const fullSentences = page.getByRole('radio', { name: 'A. Full sentences' })
  await expect(labels).toBeChecked()
  await labels.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(fullSentences).toBeChecked()
  await expect(fullSentences).toBeFocused()
  await expect(set).toHaveText(originalSet!)
  await expect(difficulty).toHaveValue('medium')
  await expect(page.getByRole('heading', { name: 'Question 1 of 10' })).toBeVisible()

  const play = page.getByRole('button', { name: 'Play', exact: true })
  const stop = page.getByRole('button', { name: 'Stop', exact: true })
  const answer = page.locator('.question').getByRole('button').first()
  await expect(answer).toBeDisabled()
  await page.evaluate(() => { window.speechDelay = 1200 })
  await play.press('Enter')
  await expect(stop).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.testSpeech.length)).toBeGreaterThan(0)
  await expectAuditoryAssessment(page)
  const cancellations = await page.evaluate(() => window.speechCancelled)
  await fullSentences.focus()
  await page.keyboard.press('ArrowRight')
  await expect(labels).toBeChecked()
  await expect(play).toBeVisible()
  await expect(set).toHaveText(originalSet!)
  await expect.poll(() => page.evaluate(() => window.speechCancelled)).toBeGreaterThan(cancellations)
  await page.evaluate(() => { window.speechDelay = 15 })
  await expect(answer).toBeDisabled()

  await play.press('Enter')
  await stop.press('Enter')
  await expect(answer).toBeDisabled()
  await expectAuditoryAssessment(page)

  await page.evaluate(() => { window.testSpeech = [] })
  await play.press('Enter')
  await expect(answer).toBeEnabled({ timeout: 20_000 })
  await expectAuditoryAssessment(page)
  await answer.press('Enter')
  await expect(page.locator('.feedback')).toBeFocused()
  await expect(page.getByRole('region', { name: 'Graph information' })).toBeVisible()
  await expect(page.locator('svg.chart')).toBeVisible()
  await page.getByText('Recorded graph data (accessible table)', { exact: true }).press('Enter')
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByText('Compare introduction transcripts', { exact: true }).press('Enter')
  const list = page.locator('.prototype-transcripts section').filter({ has: page.getByRole('heading', { name: 'B. Short labels' }) })
  await expect(list).toBeVisible()
  const lines = await list.getByRole('listitem').allTextContents()
  expect(lines.filter((line) => line.startsWith('Reference note: '))).toHaveLength(5)
  expect(await page.evaluate(() => window.testSpeech)).toEqual(lines.filter((line) => !line.startsWith('Reference note: ')))

  const revealAudit = await new AxeBuilder({ page }).include('.prototyping').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(revealAudit.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([])

  await page.getByRole('button', { name: 'Next question' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Question 2 of 10' })).toBeFocused()
  await expect(answer).toBeDisabled()
  await expectAuditoryAssessment(page)
  const prompt = page.locator('.question legend')
  const secondPrompt = await prompt.textContent()
  const secondChoices = await page.locator('.choice').allTextContents()
  await page.getByRole('radio', { name: 'C. Numbers and notes only' }).press('Space')
  await expect(page.getByRole('heading', { name: 'Question 2 of 10' })).toBeVisible()
  await expect(set).toHaveText(originalSet!)
  await expect(difficulty).toHaveValue('medium')
  await expect(answer).toBeDisabled()
  await expectAuditoryAssessment(page)

  await difficulty.selectOption('hard')
  await expect(set).toHaveText(originalSet!)
  await expect(page.getByRole('heading', { name: 'Question 2 of 10' })).toBeVisible()
  await expect(prompt).toHaveText(secondPrompt!)
  await expect(page.locator('.choice')).toHaveText(secondChoices)
  await page.getByRole('button', { name: 'New set' }).press('Enter')
  await expect(set).not.toHaveText(originalSet!)
  await expect(difficulty).toHaveValue('hard')
  await expect(page.getByRole('heading', { name: 'Question 1 of 10' })).toBeVisible()
  const assessmentAudit = await new AxeBuilder({ page }).include('.prototyping').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(assessmentAudit.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([])
})

test('compares all three introductions on the same graph until New set is clicked', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/#parallel-prototyping')

  const set = page.getByText(/^Set #/)
  const originalSet = (await set.textContent())!
  const prompt = page.locator('.question legend')
  const choices = page.locator('.choice')
  const originalPrompt = (await prompt.textContent())!
  const originalChoices = await choices.allTextContents()
  const difficulty = page.getByLabel('Graph difficulty')
  const chart = page.locator('svg.chart path.line')
  const rows = page.locator('.graph-data tbody tr')
  const answer = choices.first()

  async function playAndAnswer() {
    await page.evaluate(() => { window.testSpeech = [] })
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(answer).toBeEnabled({ timeout: 20_000 })
    await answer.click()
  }

  const graphPaths = []
  const data = []
  const referenceNotes = []
  const introductions = []
  for (const name of ['A. Full sentences', 'B. Short labels', 'C. Numbers and notes only']) {
    await page.getByRole('radio', { name }).check()
    if (name === 'B. Short labels') await difficulty.selectOption('hard')
    await expect(set).toHaveText(originalSet)
    await expect(prompt).toHaveText(originalPrompt)
    await expect(choices).toHaveText(originalChoices)
    await expect(answer).toBeDisabled()
    await expect(page.locator('.feedback')).toHaveCount(0)
    await expectAuditoryAssessment(page)

    await playAndAnswer()
    graphPaths.push(await chart.getAttribute('d'))
    await expect(rows).toHaveCount(12)
    data.push(await rows.allTextContents())
    await page.getByText('Compare introduction transcripts', { exact: true }).click()
    const transcript = page.locator('.prototype-transcripts section').filter({ has: page.getByRole('heading', { name, exact: true }) })
    const lines = await transcript.getByRole('listitem').allTextContents()
    referenceNotes.push(lines.filter((line) => line.startsWith('Reference note: ')))
    const spoken = await page.evaluate(() => window.testSpeech)
    expect(spoken).toEqual(lines.filter((line) => !line.startsWith('Reference note: ')))
    introductions.push(spoken.join(' '))
  }
  expect(new Set(graphPaths).size).toBe(1)
  expect(data[1]).toEqual(data[0])
  expect(data[2]).toEqual(data[0])
  expect(referenceNotes[0]).toHaveLength(5)
  expect(referenceNotes[1]).toEqual(referenceNotes[0])
  expect(referenceNotes[2]).toEqual(referenceNotes[0])
  expect(new Set(introductions).size).toBe(3)

  await page.getByRole('button', { name: 'New set' }).click()
  await expect(set).not.toHaveText(originalSet)
  await playAndAnswer()
  await expect(rows).toHaveCount(16)
  expect(await chart.getAttribute('d')).not.toBe(graphPaths[0])
})

for (const { name, route, graphs, showsGraph } of [
  { name: 'Training', route: '/', graphs: TUTORIAL_GRAPHS, showsGraph: true },
  { name: 'Test', route: '/#test', graphs: TEST_GRAPHS, showsGraph: false },
]) {
  test(`${name} uses Prototype B for the sample and scored playback`, async ({ page }) => {
    await page.goto(route)

    const speech = () => page.evaluate(() => window.testSpeech)
    const labels = (intro: ReturnType<typeof buildPreamble>) => intro.flatMap((item) => 'say' in item ? [item.say] : [])
    const sample = GRAPHS[0]
    const sampleIntro = buildPreamble(sonify(sample), sample, 'labels')
    const transcript = page.getByText('Read the sample narration', { exact: true })
    await transcript.click()
    await expect(page.locator('.intro details').filter({ has: transcript }).locator('p')).toHaveText(preambleText(sampleIntro))
    await page.getByRole('button', { name: 'Play sample' }).click()
    await expect.poll(speech, { timeout: 20_000 }).toEqual(labels(sampleIntro))

    await page.getByRole('button', { name: `Start ${name.toLowerCase()}` }).click()
    const graphPanel = page.getByRole('region', { name: 'Graph information' })
    const title = await graphPanel.getByRole('heading', { level: 2 }).textContent()
    const graph = graphs.find((item) => item.title === title)
    expect(graph).toBeDefined()

    const chart = page.locator('svg.chart')
    if (showsGraph) await expect(chart).toBeVisible()
    else await expect(chart).toHaveCount(0)
    const answer = page.locator('.choice').first()
    const play = page.getByRole('button', { name: 'Play', exact: true })
    await expect(answer).toBeDisabled()
    await play.click()
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await expect(answer).toBeDisabled()
    await page.evaluate(() => { window.testSpeech = [] })
    await page.getByRole('button', { name: 'Replay', exact: true }).click()
    await expect(answer).toBeEnabled({ timeout: 20_000 })
    expect(await speech()).toEqual(labels(buildPreamble(sonify(graph!), graph!, 'labels')))

    await answer.click()
    await expect(page.locator('.feedback')).toBeVisible()
    await expect(chart).toBeVisible()
    await page.getByText('Recorded graph data (accessible table)', { exact: true }).click()
    await expect(page.getByRole('table')).toBeVisible()
  })
}
