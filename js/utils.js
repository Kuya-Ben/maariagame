/* Small shared helpers: math, seeded random, stone texture */
(function () {
    // Ibahagi ang mga helper sa iisang namespace para magamit ng iba pang game script.
    const GAME = (window.GAME = window.GAME || {})
    // Kunin ang THREE mula sa A-Frame, na naglalantad ng parehong Three.js instance ng eksena.
    const THREE = AFRAME.THREE

    // Limitahan ang numero sa saklaw [a, b]; gamit ito sa camera at animation calculations.
    GAME.clamp = (v, a, b) => Math.min(b, Math.max(a, v))

    // I-interpolate ang mga anggulo sa pinakamaikling paikot na direksyon upang maiwasan ang biglang pag-ikot.
    GAME.lerpAngle = (a, b, t) =>
    {
        const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
        return a + d * t
    }

    // small seeded random so the park is the same every time
    // Gumagawa ng deterministic pseudo-random generator: pareho ang seed, pareho ang sunod-sunod na resulta.
    GAME.createRng = (seed) => () =>
    {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
        return ((t ^ t >>> 14) >>> 0) / 4294967296
    }

    GAME.makeStoneTexture = (rng, repeatX, repeatY) =>
    {
        // Ihanda ang canvas at punuin ito ng neutral na kulay bilang batayang texture.
        const c = document.createElement('canvas')
        c.width = c.height = 256
        const g = c.getContext('2d')
        g.fillStyle = '#b9b9b9'
        g.fillRect(0, 0, 256, 256)

        // Hatiin sa 8x8 na tile at bahagyang baguhin ang kulay gamit ang seeded RNG.
        const n = 8, s = 256 / n
        for(let y = 0; y < n; y++)
        {
            for(let x = 0; x < n; x++)
            {
                const v = 205 + Math.floor(rng() * 38)
                g.fillStyle = `rgb(${v},${v},${v})`
                g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3)
            }
        }

        // I-convert ang canvas sa texture at itakda ang pag-uulit at color space para sa materyal.
        const tex = new THREE.CanvasTexture(c)
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping
        tex.repeat.set(repeatX, repeatY)
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = 8
        return tex
    }
})()
