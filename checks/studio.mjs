import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { start } from '../examples/studio/server.mjs'
import { languages } from '../examples/studio/languages.mjs'
import { mkdir, readFile } from 'node:fs/promises'
import { edit, open, renderPoster, verify } from '../examples/studio/score.mjs'

const {server, url} = await start()
let browser
try {
  browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']})
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, locale:'zh-CN', acceptDownloads:true})
  const errors = []
  page.on('pageerror', error => {errors.push(error); console.error(error)})
  page.on('console', msg => { if (msg.type() === 'error') console.log(msg.text().slice(0,300)) })
  page.setDefaultTimeout(6000)
  const external = []
  page.on('request', request => {
    if (request.url().startsWith('http') && !request.url().startsWith(url + '/')) external.push(request.url())
  })
  await page.goto(url)
  assert.deepEqual(await page.locator('link[rel="icon"]').evaluateAll(icons => icons.map(i=>i.getAttribute('href'))),['/mark.svg','/mark-dark.svg'])
  await page.locator('.wordmark img').evaluateAll(images => Promise.all(images.map(img => img.decode())))
  assert.equal(await page.getByRole('img', {name:'Ren', exact:true}).count(), 1)
  for (const path of ['/.git/config','/package.json','/examples/studio/cli.mjs','/audio.wav']) {
    assert.equal((await page.request.get(url+path)).status(),404)
  }
  assert.equal((await page.request.post(url+'/')).status(),404)
  await page.waitForFunction(() => !document.getElementById('png').disabled, null, {timeout: 8000})
  const captures = process.env.REN_SHOTS
  const shot = async name => {
    if (!captures) return
    await mkdir(captures, {recursive:true})
    await page.screenshot({path: captures + '/' + name + '.png', fullPage:true})
  }
  await shot('studio')
  assert.equal(await page.locator('#value').textContent(), '0.266')
  const click = id => page.locator('#'+id).click()
  async function slider(id, value) {
    await page.locator('#'+id).fill(String(value))
  }
  async function download(id) {
    await click('export')
    const [file] = await Promise.all([page.waitForEvent('download'), click(id)])
    return readFile(await file.path())
  }
  async function upload(name, buffer, mimeType = 'application/json') {
    await click('import')
    await page.locator('#upload').setInputFiles({name, mimeType, buffer})
    await page.locator('#modal').waitFor({state:'hidden'})
  }
  const before = await download('svg')
  assert.deepEqual(before, await readFile('examples/handoff/resonance.svg'))
  const base = await open(JSON.parse(await download('json')))
  assert.equal(verify(base).posterEqual, true)
  const png = await download('png')
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert(png.length > 10000)
  await click('explain')
  const trace = JSON.parse(await page.locator('#trace').textContent())
  assert.equal(trace.source.tick, 144000)
  await click('close')
  const rendered = () => page.locator('#canvas').evaluate(el => el.toDataURL())
  for (const time of [1,1.99,2,3,3.99,4,5]) {
    await slider('seek', time)
    const updated = await rendered()
    if ([1,5].includes(time)) await shot('at-'+time)
    await click('original')
    assert.equal(updated !== await rendered(), time >= 2 && time < 4, 'pixels at ' + time)
    await click('original')
    assert(updated === await rendered())
  }
  console.log('Local WebGL: only samples inside [2,4) changed at seven tested times')
  await slider('seek', 3)
  await slider('amount', 25)
  assert.equal(await page.locator('#value').textContent(), '0.133')
  assert.deepEqual(await download('svg'), before)
  const quarter = await open(JSON.parse(await download('json')))
  const cliEdit = await edit(base, {version: base.version, patch:{...base.patch, factor:0.25}})
  assert.deepEqual(cliEdit, quarter)
  await click('restore')
  await upload('edited.ren.json', Buffer.from(JSON.stringify(cliEdit)))
  assert.equal(await page.locator('#value').textContent(), '0.133')
  await click('print')
  await page.locator('#poster').evaluate(img => img.decode())
  await shot('poster')
  await click('scene')
  const handle = await page.locator('#left').boundingBox()
  await page.mouse.move(handle.x+9, handle.y+20)
  await page.mouse.down()
  await page.mouse.move(handle.x+120,handle.y+20,{steps:4})
  await page.mouse.up()
  assert(Number(await page.locator('#start').inputValue()) > 2.4)
  await click('draw')
  await click('clear')
  const pad = await page.locator('#pad').boundingBox()
  await page.mouse.move(pad.x+4,pad.y+pad.height-4)
  await page.mouse.down()
  await page.mouse.move(pad.x+pad.width-4, pad.y+4, {steps:5})
  await page.mouse.up()
  await click('apply')
  const manual = await open(JSON.parse(await download('json')))
  assert.equal(manual.source.level.unit,'control')
  assert(Math.abs(manual.source.level.values[300] - 0.5) < 0.02)
  assert.equal((await download('svg')).toString(), renderPoster(manual))
  assert.notEqual(renderPoster(manual),renderPoster(base))
  // A 250 ms constant PCM fixture tests decoding, resampling, averaging and zero padding.
  const wav = Buffer.alloc(44 + 44100)
  wav.write('RIFF'); wav.writeUInt32LE(wav.length-8, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(2,22)
  wav.writeUInt32LE(44100,24); wav.writeUInt32LE(176400,28)
  wav.writeUInt16LE(4,32); wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(wav.length-44,40)
  for (let i=44; i<wav.length; i+=4) wav.writeInt16LE(16384,i)
  await upload('input.wav', wav, 'audio/wav')
  assert.equal(await page.locator('#mute').getAttribute('aria-pressed'),'true')
  const imported = await open(JSON.parse(await download('json')))
  assert(Math.abs(imported.source.level.values[10] - 0.25) < 0.001)
  assert.equal(imported.source.level.values[30],0)
  await click('rewind')
  await click('toggle')
  await page.waitForFunction(() => Number(document.getElementById('time').value)>0.05)
  await click('toggle')
  await upload('broken.json',Buffer.from('{}'))
  assert.deepEqual(JSON.parse(await download('json')), imported)
  await click('import')
  await click('demo')
  console.log('Browser downloads, JSON exchange, waveform editing, drawing, WAV and playback passed')
  await page.setViewportSize({width:390, height:844})
  await page.waitForFunction(() => document.querySelector('#notice').hidden)
  await shot('mobile')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await slider('amount',23)
  await slider('seek',2.85)
  for (const [key,{tag}] of Object.entries(languages)) {
    const {default: words} = await import('../examples/studio/locales/'+key+'.mjs')
    await page.locator('#language').selectOption(key)
    await page.waitForFunction(tag=>document.documentElement.lang===tag,tag)
    assert.equal((await page.locator('#import').innerText()).trim(),words.import)
    assert.equal(await page.locator('#toggle').getAttribute('aria-label'),words.toggle)
    assert.equal(await page.locator('#amount').inputValue(),'23')
    assert.equal(await page.locator('#time').textContent(),'02.85')
    await page.setViewportSize({width:320,height:740})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320,key)
    await shot('studio-'+key)
  }
  assert.equal(new URL(page.url()).searchParams.get('lang'),'de')
  await page.goto(url+'/?lang=unsupported&intensity=33')
  await page.waitForFunction(()=>document.getElementById('amount').value==='33')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await click('print')
  assert(await page.locator('#poster').isVisible())
  const flat = await browser.newPage({viewport:{width:360,height:720}})
  await flat.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type.startsWith('webgl') ? null : getContext.call(this,type,...args)
    }
  })
  await flat.goto(url)
  await flat.locator('#poster').waitFor({state:'visible', timeout:5000})
  assert(await flat.locator('#scene').isDisabled())
  await flat.locator('#amount').fill('25')
  assert.equal(await flat.locator('#value').textContent(),'0.133')
  await flat.locator('#poster').evaluate(img => img.decode())
  console.log('WebGL unavailable: poster fallback and parameter edits passed')
  await flat.close()
  assert.deepEqual(external, [])
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.close()
}
