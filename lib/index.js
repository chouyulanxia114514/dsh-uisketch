// dsh-uisketch host 半区 —— 把 ui-sketch-to-ai 画板编辑器嵌入 DSH Web 界面。
//
// 架构：
//   - host：把包内 dist/ 构建产物（或环境变量 DSH_UISKETCH_DIST 指向的本地
//     构建）经 webServer 前缀路由托管到 /ui-sketch-to-ai/，浏览器同源 iframe 加载。
//   - client（lib/client.js，dsh.client 双面包）：侧栏底部开关 + 全屏浮层。
//
// 说明：index.html 里的资源路径是绝对路径（/assets/...），路由层统一改写为
// 本站点前缀，保证 iframe 内正确加载。
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PREFIX = '/ui-sketch-to-ai'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
}

/** 托管目录：默认包内 dist/，可用 DSH_UISKETCH_DIST 指向本地重新构建的产物。 */
function distRoot() {
  return process.env.DSH_UISKETCH_DIST
    ?? fileURLToPath(new URL('../dist/', import.meta.url))
}

async function loadDist() {
  const root = distRoot()
  const files = new Map()
  const walk = async (rel) => {
    const entries = await readdir(join(root, rel), { withFileTypes: true })
    for (const entry of entries) {
      const child = rel === '' ? entry.name : `${rel}/${entry.name}`
      if (entry.isDirectory()) {
        await walk(child)
      } else if (entry.isFile()) {
        if (child === 'index.html') {
          const html = await readFile(join(root, child), 'utf8')
          const served = html
            .replaceAll('src="/assets/', `src="${PREFIX}/assets/`)
            .replaceAll('href="/assets/', `href="${PREFIX}/assets/`)
            .replace('href="/favicon.svg"', `href="${PREFIX}/favicon.svg"`)
          files.set(child, Buffer.from(served, 'utf8'))
        } else {
          files.set(child, await readFile(join(root, child)))
        }
      }
    }
  }
  await walk('')
  return files
}

export const name = 'dsh-uisketch'
export const inject = ['webServer']

export async function apply(ctx) {
  const files = await loadDist()
  const dispose = ctx.webServer.register({
    kind: 'prefix',
    path: PREFIX,
    handler: (req, res) => {
      const pathname = new URL(req.url ?? '/', 'http://uisketch.local').pathname
      let rel = null
      if (pathname === PREFIX || pathname === `${PREFIX}/`) {
        rel = 'index.html'
      } else if (pathname.startsWith(`${PREFIX}/`)) {
        rel = decodeURIComponent(pathname.slice(PREFIX.length + 1))
      }
      const body = rel !== null ? files.get(rel) : undefined
      if (!body) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end(`not found: ${pathname}`)
        return
      }
      const dot = rel.lastIndexOf('.')
      const type = dot >= 0 ? MIME[rel.slice(dot)] : undefined
      res.writeHead(200, {
        'Content-Type': type ?? 'application/octet-stream',
        'Content-Length': body.length,
      })
      res.end(body)
    },
  })
  ctx.effect(() => dispose)
  ctx.logger.info(`dsh-uisketch: serving ${files.size} files at ${PREFIX}/ (${distRoot()})`)
}
