// Run through staging/test.py, which rebuilds dist for HEAD before these checks.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bindActivityCancel, checkUI, checkStorage, localChart} from './guards.mjs'

const html = readFileSync('index.html','utf8')
const chart = readFileSync('staging/dist/chart.js')
const app = readFileSync('staging/dist/app.js','utf8')
assert.ok(app.startsWith("'use strict';\n"))
assert.equal(app.match(/'use strict';/g).length, 1)
checkStorage(app)
for (const extra of [
  'localStorage[key]', "localStorage['clear']()", "window['localStorage'].clear()",
  'localStorage.getItem(K.other)', 'localStorage.getItem(K.cache + key)',
  'localStorage.removeItem(k)', 'localStorage.clear()', 'const db = indexedDB',
  "globalThis['localStorage'][key]", 'const store = self.localStorage',
  'sessionStorage[key]', "window['indexedDB'].open(name)", 'caches.open(name)',
  "self['caches'].delete(name)", 'CacheStorage.prototype.keys.call(store)'
]) assert.throws(() => checkStorage(app+'\n'+extra), /storage access/)

assert.ok(localChart(html, '4.4.1', chart).includes('src="chart.js"'))
for (const args of [
  [html.replace('chart.umd.js?v=', 'https://cdnjs.cloudflare.com/chart.umd.js?v='), '4.4.1', chart],
  [html.replace('" defer></script>\n  <script src="cards.js', '" integrity="changed" defer></script>\n  <script src="cards.js'), '4.4.1', chart],
  [html, '4.5.0', chart],
  [html, '4.4.1', chart.subarray(1)]
]) assert.throws(() => localChart(...args), /Chart.js/)
console.log('Execution mode, 15 storage and 4 Chart.js negative cases passed')

const production = readFileSync('app.js','utf8')
assert.throws(() => checkUI(production), /inline UI/)
assert.throws(() => bindActivityCancel(production.replace('onclick="document.', 'onclick="window.document.')), /Cancel template/)
assert.throws(() => bindActivityCancel(production + production), /Cancel template/)
checkUI(bindActivityCancel(production))
checkUI(app)
checkUI(readFileSync('staging/dist/index.html','utf8'))
for (const fragment of [
  '<button onclick="closeModal()">', '<svg/onload=go()>', '<input OnFocus = go()>',
  "node.setAttribute('onclick', code)", '<a href="javascript:go()">',
  '<a href="java&#x09;script&colon;go()">'
]) assert.throws(() => checkUI(app + fragment), /inline UI/)
console.log('Rejected changed and duplicate templates, original handler and six executable fragments')
