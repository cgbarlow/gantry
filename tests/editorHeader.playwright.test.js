// The Instance editor's header on a laptop: the instance's name reads on one line, and the header's buttons move to a line of their own when they don't fit beside it, rather than squeezing the name into a narrow column.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, DEFAULT_TIMEOUT } from './helpers/launchBrowser.js'
import { withRunningExamplesServer } from './helpers/lifecycle.js'

for (const width of [1440, 1024]) {
  test(`Instance editor header at ${width} pixels: the name is on one line and every button shows whole`, async () => {
    await withRunningExamplesServer({}, async (base) => {
      const browser = await launchBrowser()
      try {
        const page = await browser.newPage()
        page.setDefaultTimeout(DEFAULT_TIMEOUT)
        await page.setViewportSize({ width, height: 900 })
        await page.goto(`${base}/instance/examples`)
        await page.waitForSelector('.instance-switcher')
        const header = await page.evaluate(() => {
          // How many lines an element's text is laid out on: the distinct tops of its text's line boxes.
          const lines = (el) => {
            const range = document.createRange()
            range.selectNodeContents(el)
            return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size
          }
          const h1 = document.querySelector('.app-header h1')
          const buttons = [...document.querySelectorAll('.app-header .brand .btn, .app-header .brand button')].map((b) => ({ text: b.textContent.trim(), lines: lines(b), right: b.getBoundingClientRect().right }))
          return { title: h1.textContent, titleLines: lines(h1), buttons, pageWidth: document.documentElement.clientWidth }
        })
        assert.equal(header.titleLines, 1, `"${header.title}" should read on one line`)
        for (const b of header.buttons) {
          assert.ok(b.right <= header.pageWidth, `${b.text} should be on screen`)
          assert.ok(b.lines <= 1, `${b.text} should not wrap inside its button`)
        }
      } finally {
        await browser.close()
      }
    })
  })
}
