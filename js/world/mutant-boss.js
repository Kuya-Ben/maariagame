/* Mutant boss with a one-time half-health phase change. */
(function () {
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE
    const MAX_HP = 500
    const CLIP_NAMES = ['Standing_Idle', 'Mutant_Swiping', 'Standing_Taunt_Battlecry', 'Standing_Melee_Run_Jump_Attack', 'Walking', 'Running', 'Mutant_Dying']

    AFRAME.registerComponent('mutant-boss', {
        // Tinutukoy ng schema ang combat range, pacing, phase-two impact at tagal bago alisin ang bangkay.
        schema: {
            maxHp: { default: MAX_HP }, damage: { default: 35 }, attackRange: { default: 4.5 },
            detectionRange: { default: 42 }, speed: { default: 3.2 }, attackCooldown: { default: 2.4 },
            specialCooldown: { default: 4.5 }, impactFraction: { default: 0.42 }, removeDelay: { default: 3000 }
        },
        init() {
            // Inisyal na combat state, health bar, model listener at floating label.
            this.health = this.data.maxHp
            this.phaseTwo = false
            this.dead = false
            this.state = 'IDLE'
            this.actions = {}
            this.currentAction = null
            this.lastAttack = -Infinity
            this.attackImpacted = false
            this.phaseSequence = false
            this.lastBarUpdate = -Infinity
            this.onModelLoaded = (event) => this.setupModel(event.detail.model, event.detail.animations || event.detail.gltf?.animations)
            this.el.addEventListener('model-loaded', this.onModelLoaded)
            this.healthBar = GAME.createEnemyHealthBar(this.el, { width: 1.8, height: 0.18, headOffset: 0.45 })
            this.el.classList.add('enemy', 'mutant-boss')
            this.el.setAttribute('scale', '1.8 1.8 1.8')
            const label = document.createElement('a-text')
            label.setAttribute('value', 'MUTANT')
            label.setAttribute('color', '#ff644f')
            label.setAttribute('align', 'center')
            label.setAttribute('width', '6')
            label.setAttribute('position', '0 3.1 0')
            label.setAttribute('look-at', '#cam')
            this.el.appendChild(label)
            const mesh = this.el.getObject3D('mesh')
            if (mesh) this.setupModel(mesh)
        },
        setupModel(model, loadedClips) {
            // I-set up ang animation mixer nang isang beses kapag handa na ang GLTF at clips.
            if (!model || this.mixer) return
            const clips = loadedClips || model.animations || this.el.components['gltf-model']?.gltf?.animations || []
            if (!clips.length) { console.error('Mutant_Animations.glb loaded without animation clips'); return }
            this.mixer = new THREE.AnimationMixer(model)
            // Ihanda ang action lookup at magbabala kung may nawawalang inaasahang animation.
            clips.forEach((clip) => { this.actions[clip.name] = this.mixer.clipAction(clip) })
            CLIP_NAMES.forEach((name) => { if (!this.actions[name]) console.warn(`Mutant clip missing: ${name}`) })
            this.mixer.addEventListener('finished', (event) => this.onFinished(event))
            this.ready = true
            this.playClip('Standing_Idle', true)
        },
        playClip(name, loop) {
            // I-configure ang clip bilang paulit-ulit o one-shot at i-crossfade mula sa naunang action.
            const action = this.actions[name]
            if (!action) return null
            if (this.currentAction === action && loop) return action
            action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1)
            action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
            action.clampWhenFinished = !loop
            action.fadeIn(0.2).play()
            if (this.currentAction && this.currentAction !== action) this.currentAction.fadeOut(0.2)
            this.currentAction = action
            return action
        },
        onFinished(event) {
            // Pagkatapos ng phase taunt, simulan ang espesyal na atake; pagkatapos ng ordinaryong atake, bumalik sa idle.
            if (this.dead) return
            if (this.phaseSequence && event.action === this.actions.Standing_Taunt_Battlecry) {
                this.phaseSequence = false
                this.lastAttack = this.lastTickTime
                this.beginAttack(true)
            } else if (event.action === this.currentAction && this.state === 'ATTACK') {
                this.state = 'CHASE'
                this.playClip('Standing_Idle', true)
            }
        },
        beginAttack(special) {
            // Itala kung special ang galaw at kailan dapat tumama batay sa bahagi ng tagal ng animation.
            this.state = 'ATTACK'
            this.attackSpecial = special
            this.attackImpacted = false
            this.attackImpactAt = special ? 0.53 : this.data.impactFraction
            this.activeAttack = this.playClip(special ? 'Standing_Melee_Run_Jump_Attack' : 'Mutant_Swiping', false)
            if (!this.activeAttack) this.dealImpact()
        },
        dealImpact() {
            // Isang impact lamang bawat animation; suriin muli ang distansya bago manakit.
            if (this.attackImpacted || this.dead) return
            this.attackImpacted = true
            const hero = GAME.Zombie.getHero()
            if (!hero) return
            const distance = GAME.Zombie.distance(this.el.object3D.position, hero.object3D.position)
            if (distance <= this.data.attackRange + 0.8) {
                hero.emit('hero-damage', { damage: this.data.damage * (this.attackSpecial ? 1.5 : 1), source: this.el })
            }
        },
        tick(time, deltaMs) {
            // I-usad ang mixer, damage timing at health bar bago kalkulahin ang galaw ng AI.
            this.lastTickTime = time
            const dt = Math.min(deltaMs / 1000, 0.05)
            if (this.mixer) this.mixer.update(dt)
            if (!this.ready || this.dead) return
            if (this.state === 'ATTACK' && !this.attackImpacted && this.activeAttack) {
                if (this.activeAttack.time >= this.activeAttack.getClip().duration * this.attackImpactAt) this.dealImpact()
            }
            if (time - this.lastBarUpdate >= 200) {
                this.lastBarUpdate = time
                this.healthBar.update(this.health, this.data.maxHp, this.dead)
            }
            if (this.state === 'TAUNT' || this.state === 'ATTACK') return
            const hero = GAME.Zombie.getHero()
            if (!hero) return
            const p = this.el.object3D.position
            const hp = hero.object3D.position
            const distance = GAME.Zombie.distance(p, hp)
            if (GAME.Zombie.isInsideSafeZone(hp.x, hp.z) || distance > this.data.detectionRange) {
                // Huminto sa idle kung ligtas ang player o masyadong malayo para mapansin.
                this.state = 'IDLE'
                this.playClip('Standing_Idle', true)
                return
            }
            if (distance <= this.data.attackRange) {
                if (time - this.lastAttack >= (this.phaseTwo ? this.data.specialCooldown : this.data.attackCooldown)) {
                    this.lastAttack = time
                    this.beginAttack(this.phaseTwo)
                } else {
                    this.state = 'IDLE'
                    this.playClip('Standing_Idle', true)
                }
                return
            }
            this.state = 'CHASE'
            // Habang nasa abot ng detection pero wala pa sa attack range, lumakad patungo sa hero.
            this.playClip('Walking', true)
            const dx = (hp.x - p.x) / Math.max(distance, 0.001)
            const dz = (hp.z - p.z) / Math.max(distance, 0.001)
            const step = this.data.speed * dt
            const nx = p.x + dx * step, nz = p.z + dz * step
            if (!GAME.Zombie.isInsideSafeZone(nx, nz)) { p.x = nx; p.z = nz }
            this.el.object3D.rotation.y = Math.atan2(dx, dz)
        },
        takeDamage(amount) {
            // Sa kalahating buhay, magpalit nang isang beses sa phase two at maghanda ng taunt.
            if (this.dead) return
            this.health = Math.max(0, this.health - amount)
            if (this.health <= this.data.maxHp * 0.5 && !this.phaseTwo) {
                this.phaseTwo = true
                this.state = 'TAUNT'
                this.phaseSequence = true
            this.playClip('Standing_Taunt_Battlecry', false)
            }
            if (this.health <= 0) this.die()
        },
        die() {
            // Patayin ang targetability, itago ang health bar at maglabas ng defeat event.
            if (this.dead) return
            this.dead = true
            this.state = 'DEATH'
            this.el.classList.remove('enemy')
            this.el.setAttribute('data-collision', 'disabled')
            this.healthBar.update(0, this.data.maxHp, true)
            if (this.currentAction) this.currentAction.stop()
            const dying = this.playClip('Mutant_Dying', false)
            this.el.sceneEl.emit('mutant-defeated', { enemy: this.el })
            const delay = dying ? Math.max(this.data.removeDelay, dying.getClip().duration * 1000 + 500) : this.data.removeDelay
            setTimeout(() => this.removeBody(), delay)
        },
        removeBody() {
            // Linisin ang health bar, listener, mixer at entity; ligtas tawagin nang paulit-ulit.
            if (this.removed) return
            this.removed = true
            this.healthBar.dispose()
            this.el.removeEventListener('model-loaded', this.onModelLoaded)
            if (this.mixer) { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.mixer.getRoot()) }
            if (this.el.parentNode) this.el.parentNode.removeChild(this.el)
        },
        remove() { if (!this.dead) this.removeBody() }
    })

    GAME.MutantBoss = {
        MAX_HP,
        spawn(scene, x = 0, z = 82, options = {}) {
            // Gumawa ng boss entity, ikabit ang GLTF at combat component, saka idagdag sa eksena.
            const boss = document.createElement('a-entity')
            boss.setAttribute('position', `${x} 0 ${z}`)
            boss.setAttribute('gltf-model', 'url(models/Mutant_Animations.glb)')
            boss.setAttribute('mutant-boss', options)
            scene.appendChild(boss)
            return boss
        }
    }
})()
