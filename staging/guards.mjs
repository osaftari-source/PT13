import {createHash} from 'node:crypto'

// Match the complete production tag. Any URL, SRI or loading-mode change
// requires a new comparison with the published cdnjs artifact.
export function localChart(html, version, bytes) {
  const tag = '<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js" defer></script>'
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (version !== '4.4.1' || html.split(tag).length !== 2 ||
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
