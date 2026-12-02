/* Places the zombie wave beyond the castle boundary with safe spacing. */
(function () {
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE
    AFRAME.registerComponent('zombie-spawner', {
        // Bilang, layo, spacing, model at panimulang buhay ng mga zombie.
        schema: {
            count: { default: 100 }, minRadius: { default: 68 }, maxRadius: { default: 300 },
            minSpacing: { default: 9 }, model: { default: 'models/YakuZombie_all_animations.glb' }, hp: { default: 20 }
        },
        init() {
            // Isang beses lamang mag-spawn, pagkatapos makumpleto ang pag-load ng scene.
            this.spawned = false
            const start = () => this.spawnAll()
            if (this.el.sceneEl.hasLoaded) start()
            else this.el.sceneEl.addEventListener('loaded', start, { once: true })
        },
        obstacleBoxes() {
            // I-cache ang world-space bounds ng pader, bato, puno at iba pang spawn obstacle.
            this.el.sceneEl.object3D.updateMatrixWorld(true)
            const boxes = []
            this.el.sceneEl.querySelectorAll('.solid, .rock, .tree, [data-spawn-obstacle]').forEach((part) => {
                if (!part.object3D) return
                const box = new THREE.Box3().setFromObject(part.object3D)
                if (!box.isEmpty()) boxes.push(box)
            })
            return boxes
        },
        canSpawn(x, z, positions, obstacles) {
            // Tanggihan ang lokasyong masyadong malapit sa safe zone, labas ng mapa,
            // sa Demon Castle, sa kapwa zombie, o sa isang obstacle.
            if (Math.hypot(x - GAME.Zombie.safeZone.x, z - GAME.Zombie.safeZone.z) < this.data.minRadius) return false
            if (Math.abs(x) > 470 || Math.abs(z) > 470) return false
            // Keep zombie spawns out of the second (Demon) castle grounds too.
            if (x > -67 && x < 41 && z > 366 && z < 470) return false
            if (positions.some((p) => Math.hypot(x - p.x, z - p.z) < this.data.minSpacing)) return false
            if (obstacles.some((b) => x > b.min.x - 2.5 && x < b.max.x + 2.5 && z > b.min.z - 2.5 && z < b.max.z + 2.5)) return false
            return true
        },
        spawnAll() {
            // Pigilan ang dobleng wave at alisin muna ang mga zombie na nakalagay na sa HTML.
            if (this.spawned) return
            this.spawned = true
            this.el.sceneEl.querySelectorAll('[yaku-zombie]').forEach((entity) => entity.parentNode && entity.parentNode.removeChild(entity))
            const positions = []
            const obstacles = this.obstacleBoxes()
            let attempts = 0
            while (positions.length < this.data.count && attempts++ < this.data.count * 250) {
                // Pumili ng random na anggulo at radius; sqrt para pantay ang distribusyon sa area.
                const angle = Math.random() * Math.PI * 2
                const radius = Math.sqrt(this.data.minRadius ** 2 + Math.random() * (this.data.maxRadius ** 2 - this.data.minRadius ** 2))
                const x = GAME.Zombie.safeZone.x + Math.cos(angle) * radius
                const z = GAME.Zombie.safeZone.z + Math.sin(angle) * radius
                if (this.canSpawn(x, z, positions, obstacles)) positions.push({ x, z })
            }
            positions.forEach(({ x, z }) => {
                // Bawat enemy ay sariling entity na may GLTF, AI component at randomized na gait/speed.
                const enemy = document.createElement('a-entity')
                enemy.setAttribute('position', `${x} 0 ${z}`)
                enemy.setAttribute('gltf-model', `url(${this.data.model})`)
                enemy.setAttribute('yaku-zombie', `crawling: ${Math.random() < 0.25}; hp: ${this.data.hp}; maxHp: ${this.data.hp}; speed: ${1.5 + Math.random() * 0.8}`)
                enemy.classList.add('enemy')
                this.el.sceneEl.appendChild(enemy)
            })
            console.info(`Spawned ${positions.length}/${this.data.count} zombies outside the castle.`)
            if (!this.initialMutantSpawned && GAME.MutantBoss) {
                // The boss belongs at the Demon Castle, separate from the outside zombie wave.
                GAME.MutantBoss.spawn(this.el.sceneEl, -13, 390)
                this.initialMutantSpawned = true
            }
        },
        tick(time) {
            // I-refresh ang nearest-enemy tracker kada segundo sa halip na bawat frame.
            if (time < (this.nextTrackerUpdate || 0)) return
            this.nextTrackerUpdate = time + 1000
            const tracker = document.querySelector('#zombie-tracker')
            const hero = GAME.Zombie.getHero()
            if (!tracker || !hero) return
            const p = hero.object3D.position
            let closest = null, closestDistance = Infinity
            document.querySelectorAll('.enemy').forEach((enemy) => {
                const q = enemy.object3D && enemy.object3D.position
                if (!q) return
                const distance = Math.hypot(q.x - p.x, q.z - p.z)
                if (distance < closestDistance) { closest = q; closestDistance = distance }
            })
            tracker.textContent = closest
                ? `Nearest enemy: ${Math.round(closestDistance)} m away (X: ${closest.x.toFixed(0)}, Z: ${closest.z.toFixed(0)})`
                : 'No enemies nearby.'
        },
        // Walang interval o global listener na kailangang alisin kapag natanggal ang spawner.
        remove() {}
    })
})()
