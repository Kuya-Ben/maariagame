/* Lupain at daan papunta sa tarangkahan ng kastilyo. */
(function () {
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE

    const LAND_WIDTH = 1000  // x axis
    const LAND_DEPTH = 1000  // z axis

    // Gumawa ng procedural na damo sa canvas gamit ang seeded random function para pare-pareho ang resulta.
    function makeGrassTexture(rng, repeatX, repeatY) {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const ctx = canvas.getContext('2d')

        ctx.fillStyle = '#4a7a3a'
        ctx.fillRect(0, 0, size, size)

        for (let i = 0; i < 4000; i++) {
            const shade = 90 + Math.floor(rng() * 60)
            ctx.fillStyle = `rgb(${40 + rng() * 30}, ${shade}, ${30 + rng() * 30})`
            ctx.fillRect(rng() * size, rng() * size, 2, 2)
        }

        const tex = new THREE.CanvasTexture(canvas)
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping
        tex.repeat.set(repeatX, repeatY)
        tex.anisotropy = 8
        return tex
    }

    GAME.buildLand = function (root, rng)
    {
        // Malapad na ground plane na nakasentro sa origin; tumatanggap ito ng mga anino.
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(LAND_WIDTH, LAND_DEPTH),
            new THREE.MeshLambertMaterial({
                map: makeGrassTexture(rng, LAND_WIDTH / 8, LAND_DEPTH / 8)
            })
        )
        ground.rotation.x = -Math.PI / 2
        ground.position.set(0, 0, 0)
        ground.receiveShadow = true
        root.add(ground)

        // Daan na bahagyang nakaangat sa lupa upang maiwasan ang z-fighting.
        const path = new THREE.Mesh(
            new THREE.PlaneGeometry(7, 25),
            new THREE.MeshLambertMaterial({ map: GAME.makeStoneTexture(rng, 2, 8) })
        )
        path.rotation.x = -Math.PI / 2
        path.position.set(0, 0.03, 24)
        path.receiveShadow = true
        root.add(path)
    }

    // Tawagin ang builder kapag nakakabit ang component sa scene; gumamit ng nakapirming seed.
    AFRAME.registerComponent('land', {
        init() {
            GAME.buildLand(this.el.object3D, GAME.createRng(2026))
        }
    })
})()
