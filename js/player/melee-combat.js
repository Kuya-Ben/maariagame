/* Reusable melee attacks, hit testing and short lived effects for Maria. */
(function () {
    // Irehistro ang combat helper sa namespace at gamitin ang A-Frame na THREE instance.
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE

    GAME.MeleeCombat = class {
        constructor(playerEl, modelEl, animator) {
            // Itago ang mga reference sa player, model, at animation controller para sa mga susunod na update.
            this.playerEl = playerEl
            this.modelEl = modelEl
            this.animator = animator
            // Mga state para pigilan ang sabayang atake, subaybayan ang effects, at iwasan ang dobleng tama.
            this.busy = false
            this.effects = []
            this.hitTargets = new Set()
            // Attack schema: pangalan ng clip, damage, abot, lawak ng effect, cooldown, at kulay.
            this.attacks = {
                normal: { clip: 'normal_slash', damage: 25, range: 2.6, radius: 1.15, cooldown: 0.55, color: 0x65eaff },
                ultimate: { clip: 'altimate_slash', damage: 80, range: 4.1, radius: 2.0, cooldown: 1.6, color: 0xffb13b }
            }
            // Simulan ang cooldown clocks sa -Infinity upang agad payagan ang unang atake.
            this.lastAttack = { normal: -Infinity, ultimate: -Infinity }
            // Kailangang pareho ang callback reference sa pagrehistro at pagtanggal ng mixer listener.
            this.onFinished = this.onFinished.bind(this)
        }

        setup(model) {
            // Kunin ang animation clips mula sa na-load na modelo, o sa object3D bilang fallback.
            const clips = (model && model.animations) || this.modelEl.object3D.animations || []
            const mixer = this.animator.mixer
            if (!mixer) return
            // Iugnay ang bawat configured attack sa clip action; LoopOnce at clamp ang nagpapatigil sa huling pose.
            Object.keys(this.attacks).forEach((type) => {
                const config = this.attacks[type]
                const clip = clips.find((c) => c.name === config.clip)
                if (!clip) { console.warn(`Attack animation "${config.clip}" not found`); return }
                config.action = mixer.clipAction(clip)
                config.action.setLoop(THREE.LoopOnce, 1)
                config.action.clampWhenFinished = true
            })
            // Makinig sa pagtatapos ng animation para maibalik sa idle ang combat state.
            mixer.addEventListener('finished', this.onFinished)
        }

        attack(type) {
            // Huwag simulan kung walang config/clip, may tumatakbong attack, o hindi pa tapos ang cooldown.
            const config = this.attacks[type]
            const now = performance.now() / 1000
            if (!config || !config.action || this.busy || now - this.lastAttack[type] < config.cooldown) return
            // Itala ang oras at i-reset ang per-attack hit tracking bago simulan ang animation.
            this.lastAttack[type] = now
            this.busy = true
            this.hitTargets.clear()
            this.activeType = type
            const action = config.action
            // I-play ang atake at i-fade ang dating animation upang maging maayos ang transition.
            action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play()
            if (this.animator.current && this.animator.current !== action) this.animator.current.fadeOut(0.12)
            this.animator.current = action
            // Ilabas ang visual slash at buksan ang maikling hit window na sinusuri sa update().
            this.spawnSlash(config)
            this.hitStart = now
            this.hitDuration = type === 'ultimate' ? 0.62 : 0.42
        }

        onFinished(event) {
            // Tanging pagtatapos ng kasalukuyang attack clip ang dapat maglinis ng attack state.
            if (!this.busy || event.action !== this.attacks[this.activeType].action) return
            this.busy = false
            this.activeType = null
            this.animator.switchTo(this.animator.actions.idle, 0.18, true)
        }

        update(dt) {
            // Sa active hit window, subukan ang mga target; pagkatapos ay i-update ang buhay ng visual effects.
            const now = performance.now() / 1000
            if (this.busy && now - this.hitStart <= this.hitDuration) this.checkHits(this.attacks[this.activeType])
            // Baliktad na iteration para ligtas mag-alis ng effect habang iniikot ang array.
            for (let i = this.effects.length - 1; i >= 0; i--) {
                const effect = this.effects[i]
                effect.life += dt
                effect.object.scale.multiplyScalar(1 + dt * (effect.expand || 0))
                const opacity = Math.max(0, 1 - effect.life / effect.duration)
                effect.object.traverse((child) => {
                    if (child.material && child.material.transparent) child.material.opacity = opacity
                })
                if (effect.life >= effect.duration) {
                    // Alisin sa eksena at i-dispose ang GPU resources kapag nag-expire upang maiwasan ang leak.
                    this.playerEl.sceneEl.object3D.remove(effect.object)
                    effect.object.traverse((child) => {
                        if (child.geometry) child.geometry.dispose()
                        if (child.material) {
                            if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose())
                            else child.material.dispose()
                        }
                    })
                    this.effects.splice(i, 1)
                }
            }
        }

        forward() {
            // Maria's rig faces local +Z (the controller yaw accounts for that).
            // Kunin ang direksiyon ng model sa world space, alisin ang vertical component, at gawing unit vector.
            const direction = new THREE.Vector3(0, 0, 1)
            direction.applyQuaternion(this.playerEl.object3D.getWorldQuaternion(new THREE.Quaternion()))
            direction.y = 0
            return direction.normalize()
        }

        checkHits(config) {
            // Sentro ng attack test ay bahagyang mataas sa player; forward vector ang tumutukoy sa attack cone.
            const origin = this.playerEl.object3D.getWorldPosition(new THREE.Vector3())
            origin.y += 1
            const forward = this.forward()
            // Kolektahin ang enemy element at anumang scene object na may enemy/health metadata.
            const targets = new Set()
            document.querySelectorAll('.enemy, [data-enemy], [enemy]').forEach((el) => {
                if (el.object3D) targets.add(el.object3D)
            })
            this.playerEl.sceneEl.object3D.traverse((obj) => {
                if (obj.userData && (obj.userData.enemy || obj.userData.health !== undefined)) targets.add(obj)
            })
            targets.forEach((target) => {
                // Laktawan ang paulit-ulit na tama, ang player mismo, at ang sariling model hierarchy.
                if (this.hitTargets.has(target) || target === this.playerEl.object3D || this.modelEl.object3D.getObjectById(target.id)) return
                target.updateMatrixWorld(true)
                const box = new THREE.Box3().setFromObject(target)
                if (box.isEmpty()) return
                const point = box.getCenter(new THREE.Vector3())
                const offset = point.clone().sub(origin)
                const distance = offset.length()
                // Suriin ang layo at kung nasa harapang kono ang target, saka tiyakin ang lapit ng bounding box.
                if (distance > config.range || offset.normalize().dot(forward) < 0.25) return
                const contact = box.clampPoint(origin.clone().addScaledVector(forward, Math.min(distance, config.range)), new THREE.Vector3())
                if (contact.distanceTo(origin) > config.range + config.radius) return
                this.hitTargets.add(target)
                this.applyDamage(target, config.damage)
                this.spawnHit(contact, config.color)
            })
        }

        applyDamage(target, amount) {
            // Ipadala ang event at gamitin ang available na damage API o health field ng target.
            const el = target.el || target
            if (el && el.emit) el.emit('melee-hit', { damage: amount, source: this.playerEl })
            if (target.userData && typeof target.userData.takeDamage === 'function') target.userData.takeDamage(amount)
            else if (target.userData && typeof target.userData.health === 'number') target.userData.health = Math.max(0, target.userData.health - amount)
            else if (el && el.components) {
                const component = el.components['yaku-zombie'] || el.components['mutant-boss'] || el.components['yaku-boss'] || el.components.enemy
                if (component && typeof component.takeDamage === 'function') component.takeDamage(amount)
            }
        }

        addEffect(object, duration, expand) {
            // Ilagay ang effect sa scene at itala ang lifetime nito para sa update loop.
            this.playerEl.sceneEl.object3D.add(object)
            this.effects.push({ object, duration, expand: expand || 0, life: 0 })
        }

        spawnSlash(config) {
            // Gumawa ng arc mesh sa harap ng player bilang maikling visual cue ng atake.
            const group = new THREE.Group()
            const geometry = new THREE.TorusGeometry(config.range * 0.53, config.radius * 0.09, 8, 48, Math.PI * 0.78)
            const material = new THREE.MeshBasicMaterial({ color: config.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
            const arc = new THREE.Mesh(geometry, material)
            arc.rotation.x = Math.PI / 2
            group.add(arc)
            const p = this.playerEl.object3D.getWorldPosition(new THREE.Vector3())
            const dir = this.forward()
            group.position.copy(p).addScaledVector(dir, config.range * 0.58)
            group.position.y += 1.05
            group.rotation.y = Math.atan2(dir.x, dir.z)
            this.addEffect(group, 0.45, config === this.attacks.ultimate ? 1.8 : 0.8)
        }

        spawnHit(point, color) {
            // Gumawa ng maiikling radial line particles sa puntong tinamaan.
            const group = new THREE.Group()
            const geometry = new THREE.BufferGeometry()
            const positions = []
            for (let i = 0; i < 10; i++) {
                const a = Math.random() * Math.PI * 2
                const r = 0.15 + Math.random() * 0.45
                positions.push(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * r)
            }
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
            const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending })
            group.add(new THREE.LineSegments(geometry, material))
            group.position.copy(point)
            this.addEffect(group, 0.28, 0.6)
        }

        dispose() {
            // Alisin ang event listener at lahat ng effect, geometry, at material kapag component naaalis.
            if (this.animator.mixer) this.animator.mixer.removeEventListener('finished', this.onFinished)
            this.effects.forEach((e) => {
                this.playerEl.sceneEl.object3D.remove(e.object)
                e.object.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() })
            })
            this.effects.length = 0
        }
    }
})()
