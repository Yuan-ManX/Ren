import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { generate } from './build.mjs'
import { addIdentityPreviews } from './identity/index.mjs'

const types = {
  html:'text/html; charset=utf-8', css:'text/css', svg:'image/svg+xml', png:'image/png',
  jpg:'image/jpeg', mp4:'video/mp4', mjs:'text/javascript', js:'text/javascript',
  gz:'application/gzip', json:'application/json', woff2:'font/woff2'
}
export async function serve(port = 0) {
  const pages = await generate()
  await addIdentityPreviews(pages)
  const server = createServer((req, res) => {
    let name = req.url.split('?')[0].slice(1)
    if (!name || name.endsWith('/')) name += 'index.html'
    if (!pages.has(name) || !['GET','HEAD'].includes(req.method) ||
        req.headers.host !== '127.0.0.1:'+server.address().port) return res.writeHead(404).end()
    const data = pages.get(name)
    res.setHeader('Content-Type',types[name.split('.').at(-1)] ?? 'text/plain; charset=utf-8')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self'; frame-ancestors 'none'")
    res.setHeader('Content-Length',Buffer.byteLength(data))
    if (name.endsWith('.mp4')) {
      res.setHeader('Accept-Ranges','bytes')
      const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
      if (match) {
        const start = Number(match[1]), end = Math.min(Number(match[2] || data.length-1), data.length-1)
        if (start > end) return res.writeHead(416, {'Content-Length':0, 'Content-Range':'bytes */'+data.length}).end()
        res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1})
        return res.end(data.subarray(start,end+1))
      }
    }
    res.end(data)
  })
  return new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen(port,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port}))
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {url} = await serve(Number(process.env.PORT ?? 8888))
  console.log('Ren · English '+url+'/  ·  简体中文 '+url+'/zh/')
}
