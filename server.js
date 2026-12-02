// Tiny zero-dependency static file server.   Run:  node server.js
// Then open http://localhost:3000
const http = require('http')
const fs = require('fs')
const path = require('path')

// PORT mula sa environment variable ang prayoridad; 3000 ang default para madaling patakbuhin nang lokal.
const PORT = process.env.PORT || 3000
// Gagamitin ang folder ng server.js bilang pinagmumulan ng mga static asset.
const ROOT = __dirname

// Mapa ng file extension at MIME type para makilala ng browser ang bawat resource.
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js':   'text/javascript; charset=utf-8',
    '.mjs':  'text/javascript; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
    '.json': 'application/json',
    '.glb':  'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.bin':  'application/octet-stream',
    '.png':  'image/png',
    '.jpg':  'image/jpeg',
    '.svg':  'image/svg+xml',
    '.ico':  'image/x-icon'
}

// Gumawa ng HTTP server na tumatanggap ng request at nagbabalik ng katumbas na file.
http.createServer((req, res) =>
{
    let urlPath
    // Alisin ang query string at i-decode ang URL; maling encoding ay ibinabalik bilang 400.
    try { urlPath = decodeURIComponent(req.url.split('?')[0]) }
    catch { res.writeHead(400); return res.end('Bad request') }

    // Ipakita ang pahina ng laro kapag binuksan ang root address.
    if(urlPath === '/') urlPath = '/index.html'

    // I-normalize ang path bago gamitin upang matukoy kung pasok ito sa project root.
    const file = path.normalize(path.join(ROOT, urlPath))
    // Huwag maghatid ng file na lumalabas sa root directory.
    if(!file.startsWith(ROOT))
    {
        res.writeHead(403)
        return res.end('Forbidden')
    }

    // Suriin muna kung umiiral at regular na file ang hinihingi bago ito ipadala.
    fs.stat(file, (err, stat) =>
    {
        if(err || !stat.isFile())
        {
            res.writeHead(404, { 'Content-Type': 'text/plain' })
            return res.end('Not found: ' + urlPath)
        }

        // Ipadala ang tamang content type, laki, at no-cache header, saka i-stream ang file.
        res.writeHead(200, {
            'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache'
        })
        fs.createReadStream(file).pipe(res)
    })
// Simulan ang pakikinig sa port at ipaalam sa console ang lokal na address.
}).listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`))
