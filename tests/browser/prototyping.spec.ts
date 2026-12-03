import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    testSpeech: string[]
    speechCancelled: number
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.testSpeech = []
    window.speechCancelled = 0
    speechSynthesis.speak = (utterance) => {
      window.testSpeech.push(utterance.text)
      window.setTimeout(() => utterance.onend?.(new SpeechSynthesisEvent('end', { utterance })), 15)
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

test('compares introductions by keyboard and preserves the graph, question, and answers', async ({ page }) => {
  await page.goto('/#practice')
  const navigation = page.getByRole('navigation', { name: 'Earmark' })
  await expect(navigation.getByRole('link', { name: 'Parallel Prototyping' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Parallel Prototyping' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start training' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))

  const set = page.getByText(/^Set #/)
  const originalSet = await set.textContent()
  const graph = page.getByRole('region', { name: 'Graph information' }).getByRole('heading', { level: 3 })
  const title = await graph.textContent()
  const choices = page.locator('.question')
  const question = await choices.locator('legend').textContent()
  const selected = page.getByRole('radio', { name: 'B. Short labels' })
  await expect(selected).toBeChecked()
  await selected.focus()
  await page.keyboard.press('ArrowLeft')
  const fullSentences = page.getByRole('radio', { name: 'A. Full sentences' })
  await expect(fullSentences).toBeChecked()
  await expect(fullSentences).toBeFocused()
  await expect(graph).toHaveText(title!)
  await expect(choices.locator('legend')).toHaveText(question!)

  const transcript = page.getByText('Compare introduction transcripts', { exact: true })
  await transcript.focus()
  await page.keyboard.press('Space')
  const list = page.locator('.prototype-transcripts section').filter({ has: page.getByRole('heading', { name: 'A. Full sentences' }) })
  await expect(list).toBeVisible()
  const lines = await list.getByRole('listitem').allTextContents()
  expect(lines.filter((line) => line.startsWith('Reference note: '))).toHaveLength(5)
  const introduction = page.getByRole('button', { name: 'Listen to introduction only' })
  await introduction.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Introduction complete. Listen to the complete graph to answer.')).toBeVisible()
  expect(await page.evaluate(() => window.testSpeech)).toEqual(lines.filter((line) => !line.startsWith('Reference note: ')))
  const answer = choices.getByRole('button').first()
  await expect(answer).toBeDisabled()

  const complete = page.getByRole('button', { name: 'Listen to complete graph' })
  const stop = page.getByRole('button', { name: 'Stop', exact: true })
  await introduction.press('Enter')
  await expect(stop).toBeEnabled()
  await expect.poll(() => page.evaluate(() => window.testSpeech.length)).toBeGreaterThan(lines.length - 5)
  const cancellations = await page.evaluate(() => window.speechCancelled)
  await fullSentences.focus()
  await page.keyboard.press('ArrowRight')
  await expect(selected).toBeChecked()
  await expect(stop).toBeDisabled()
  await expect.poll(() => page.evaluate(() => window.speechCancelled)).toBeGreaterThan(cancellations)
  await expect(answer).toBeDisabled()
  await complete.press('Enter')
  await expect(stop).toBeEnabled()
  await stop.press('Enter')
  await expect(answer).toBeDisabled()
  await complete.press('Enter')
  await expect(answer).toBeEnabled({ timeout: 20_000 })
  await answer.press('Enter')
  await expect(page.getByText('Answer recorded. Continue to the next question when ready.')).toBeVisible()
  const order = page.getByText(/^Order:/)
  const originalOrder = await order.textContent()
  await page.getByRole('button', { name: 'Shuffle prototype order' }).press('Enter')
  await expect(order).not.toHaveText(originalOrder!)
  await expect(selected).toBeChecked()
  await expect(set).toHaveText(originalSet!)
  await expect(graph).toHaveText(title!)
  await expect(choices.locator('legend')).toHaveText(question!)
  await page.getByRole('radio', { name: 'C. Numbers and notes only' }).press('Space')
  await expect(page.getByText('Answer recorded. Continue to the next question when ready.')).toBeVisible()

  await page.getByRole('button', { name: 'Next question' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Graph 2 of 10' })).toBeFocused()
  await expect(choices.getByRole('button').first()).toBeDisabled()
  await page.getByLabel('Graph difficulty').selectOption('hard')
  await expect(page.getByRole('heading', { name: 'Graph 1 of 10' })).toBeVisible()
  await expect(order).not.toHaveText(originalOrder!)
  await page.getByRole('button', { name: 'New set' }).press('Enter')
  await expect(set).not.toHaveText(originalSet!)

  const results = await new AxeBuilder({ page }).include('.prototyping').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([])
})

test('keeps Training and Test full playback and reveal behavior', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start training' }).click()
  await expect(page.locator('svg.chart')).toBeVisible()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('.choice').first()).toBeDisabled()

  await page.getByRole('link', { name: 'Test', exact: true }).click()
  await page.getByRole('button', { name: 'Start test' }).click()
  await expect(page.locator('svg.chart')).toHaveCount(0)
  const answer = page.locator('.choice').first()
  await expect(answer).toBeDisabled()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(answer).toBeEnabled({ timeout: 20_000 })
  await answer.click()
  await expect(page.locator('svg.chart')).toBeVisible()
  await page.getByText('Recorded graph data (accessible table)', { exact: true }).click()
  await expect(page.getByRole('table')).toBeVisible()
})
