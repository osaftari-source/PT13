import {createHash} from 'node:crypto'

// Match the complete production tag. chart.umd.js in the repository root is the
// published file of Chart.js 4.4.1, and the digest below has to stay the same.
export function localChart(html, version, bytes) {
  const tag = html.match(/<script src="chart\.umd\.js\?v=[\d.]+" defer><\/script>/)?.[0]
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (!tag || version !== '4.4.1' || html.split(tag).length !== 2 ||
      digest !== '74401d738dd3e03ee5dfb3b6841210fe2c4ead8a960c4011ca4ba0b78a9fd8f3')
    throw Error('Review production Chart.js dependency')
  return html.replace(tag, '<script src="chart.js" defer></script>')
}

export function checkStorage(js) {
  // Allow only the existing scoped calls. Reject other literal references,
  // including computed access, aliases, optional chaining and globalThis keys.
  const remaining = js
    .replaceAll('Object.values(K).forEach(k=>localStorage.removeItem(k))', '')
    .replace(/(?<![\w$.])localStorage\.getItem\(K\.(mask|theme|cache)\)/g, '')
    .replace(/(?<![\w$.])localStorage\.setItem\(K\.(mask|theme|cache),/g, '(')
  if (/localStorage|sessionStorage|indexedDB|IDBFactory|caches|CacheStorage|Storage\.prototype|openDatabase|storageBuckets|navigator\.storage/i.test(remaining))
    throw Error('Unexpected staging storage access (literal scan includes comments and strings)')
}

// Only the Record activity menu embeds code in an attribute. Match the
// complete button and its binding boundary once, before emitting any files.
export function bindActivityCancel(source) {
  const before = `<button class="btn btn-ghost" onclick="document.getElementById('modalHost').innerHTML=''">Cancel</button></div>\`);qa('[data-act]')`
  const after = `<button class="btn btn-ghost" type="button" id="activityCancel">Cancel</button></div>\`);$('activityCancel').addEventListener('click',closeModal);qa('[data-act]')`
  if (source.split(before).length !== 2 || source.includes('activityCancel'))
    throw Error('Review Record activity Cancel template')
  return source.replace(before, () => after)
}

export function checkUI(source) {
  // Scan literal markup including JS templates. Keep DOM property bindings
  // such as button.onclick and the known report variable out of the match.
  const text = source.replace('const oneOffDrivers=Object.values(', 'Object.values(')
    .replace(/&#(x[\da-f]+|\d+);?/gi, (_, n) =>
      String.fromCodePoint(n[0].toLowerCase() === 'x' ? parseInt(n.slice(1),16) : Number(n)))
    .replace(/&colon;/gi, ':').replace(/&(?:tab|newline);/gi, '')
    .replace(/[\t\n\r]/g, ' ')
  if (/(?:^|[\s/])on[a-z][\w:-]*\s*=|setAttribute\s*\(\s*['"`]on\w+/i.test(text) ||
      /javascript:/i.test(text.replace(/\s/g,'')))
    throw Error('Executable inline UI markup')
}
