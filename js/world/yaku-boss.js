/* Pumpkin Hulk boss: independent animation, chase, attack, health and death logic. */
(function () {
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE
    const ATTACK_CLIPS = [
        'Mutant_Swiping',
        'Standing_Melee_Combo_Attack_Ver_1',
        'Standing_Melee_Combo_Attack_Ver_2'
    ]

    AFRAME.registerComponent('yaku-boss', {
        // Mga gameplay value ng boss: buhay, pinsala, bilis, abot ng atake, cooldown at gantimpala.
        schema: {
            hp: { default: 500 }, damage: { default: 25 }, speed: { default: 2.2 },
            attackRange: { default: 3.2 }, attackCooldown: { default: 2.2 }, manaReward: { default: 60 }
        },
        init() {
            // Ihanda ang estado ng boss, listener para sa GLTF at pangalan na lilitaw sa ibabaw nito.
            this.health = this.data.hp
            this.dead = false
            this.ready = false
            this.state = { current: null }
            this.lastAttack = 0
            this.el.classList.add('enemy', 'boss')
            this.el.setAttribute('scale', '2.6 2.6 2.6')
            // Ipakita ang boss health sa ibabaw nito, gaya ng ibang kalaban.
            this.healthBar = GAME.createEnemyHealthBar(this.el, { width: 1.8, height: 0.18, headOffset: 0.45 })
            this.onModelLoaded = (event) => this.setupModel(
                event.detail.model,
                event.detail.animations || event.detail.gltf?.animations
            )
            this.el.addEventListener('model-loaded', this.onModelLoaded)
            this.el.setAttribute('gltf-model', 'url(models/PumpkinHulk_all_animations.glb)')
            const mesh = this.el.getObject3D('mesh')
            if (mesh) this.setupModel(mesh)
            const marker = document.createElement('a-text')
            marker.setAttribute('value', 'PUMPKIN BOSS')
            marker.setAttribute('color', '#ffd45b')
            marker.setAttribute('align', 'center')
            marker.setAttribute('width', '8')
            marker.setAttribute('position', '0 2.8 0')
            marker.setAttribute('look-at', '#cam')
            this.el.appendChild(marker)
        },
        setupModel(model, loadedClips) {
            // Gumawa lamang ng mixer kapag may model at hindi pa ito naihanda.
            if (this.ready || !model) return
            // A-Frame versions differ in whether GLTF animations are attached to
            // the scene root or included in model-loaded's detail object.
            const gltfComponent = this.el.components['gltf-model']
            const clips = loadedClips || model.animations || gltfComponent?.gltf?.animations || []
            if (!clips.length) {
                console.error('Pumpkin Hulk loaded without animation clips.', model)
                return
            }
            this.mixer = new THREE.AnimationMixer(model)
            // I-index ang mga clip ayon sa pangalan para madaling piliin ang idle, atake at death.
            this.actions = {}
            clips.forEach((clip) => { this.actions[clip.name] = this.mixer.clipAction(clip) })
            this.idleAction = this.actions.Chapa_2 || null
            this.attackActions = ATTACK_CLIPS.map((name) => this.actions[name]).filter(Boolean)
            this.deathAction = this.actions.Dying || null
            if (!this.idleAction || this.attackActions.length !== ATTACK_CLIPS.length || !this.deathAction) {
                console.warn('Pumpkin Hulk animation clip mismatch', {
                    available: clips.map((clip) => clip.name),
                    idle: !!this.idleAction,
                    attacks: this.attackActions.map((action) => action.getClip().name),
                    death: !!this.deathAction
                })
            }
            this.ready = true
            this.onAnimationFinished = (event) => {
                if (!this.dead && event.action === this.state.current && event.action !== this.deathAction)
                    this.play(this.idleAction, false)
            }
            this.mixer.addEventListener('finished', this.onAnimationFinished)
            this.play(this.idleAction, false)
        },
        play(action, once) {
            // I-set ang repeat para sa idle o one-shot para sa atake at death.
            if (!action || this.state.current === action) return
            action.reset().setEffectiveWeight(1).fadeIn(0.18)
            if (once) {
                action.setLoop(THREE.LoopOnce, 1)
                action.clampWhenFinished = true
            } else {
                action.setLoop(THREE.LoopRepeat, Infinity)
                action.clampWhenFinished = false
            }
            action.play()
            if (this.state.current && this.state.current !== action) this.state.current.fadeOut(0.18)
            this.state.current = action
        },
        tick(time, deltaMs) {
            // I-update ang animation at subukang muli ang model setup kung nauna ang event listener.
            const dt = Math.min(deltaMs / 1000, 0.05)
            if (this.mixer) this.mixer.update(dt)
            if (this.healthBar && !this.dead && time >= (this.nextBarUpdate || 0)) {
                this.nextBarUpdate = time + 200
                this.healthBar.update(this.health, this.data.hp, false)
            }
            // Retry once A-Frame has finished attaching the glTF object. This
            // also covers model-loaded events emitted before this component's
            // listener is installed on some A-Frame builds.
            if (!this.ready && this.el.getObject3D('mesh')) {
                const mesh = this.el.getObject3D('mesh')
                this.setupModel(mesh, mesh.animations || this.el.components['gltf-model']?.gltf?.animations)
            }
            if (this.dead || !this.ready) return
            const hero = GAME.Zombie.getHero()
            if (!hero) return
            const p = this.el.object3D.position
            const hp = hero.object3D.position
            const dx = hp.x - p.x, dz = hp.z - p.z
            const distance = Math.hypot(dx, dz)
            if (GAME.Zombie.isInsideSafeZone(hp.x, hp.z)) {
                // Hindi hahabulin o aatake ang boss habang nasa loob ng ligtas na lugar ang player.
                this.play(this.idleAction, false)
                return
            }
            if (distance <= this.data.attackRange) {
                // Kung abot na ang target at tapos na cooldown, magpatugtog ng atake at magdulot ng pinsala.
                if (time / 1000 - this.lastAttack >= this.data.attackCooldown) {
                    this.lastAttack = time / 1000
                    const action = GAME.Zombie.randomChoice(this.attackActions)
                    this.play(action, true)
                    hero.emit('hero-damage', { damage: this.data.damage, source: this.el })
                }
                return
            }
            // Chapa_2 is the only non-attack standing motion in this model.
            // Use it while advancing until the asset includes a walking clip.
            this.play(this.idleAction, false)
            const invDistance = 1 / Math.max(distance, 0.001)
            const step = this.data.speed * dt
            const nx = p.x + dx * invDistance * step
            const nz = p.z + dz * invDistance * step
            if (!GAME.Zombie.isInsideSafeZone(nx, nz)) { p.x = nx; p.z = nz }
            this.el.object3D.rotation.y = Math.atan2(dx, dz)
        },
        takeDamage(amount) {
            // Ibaba ang buhay hanggang zero; isang beses lamang magsisimula ang death flow.
            if (this.dead) return
            this.health = Math.max(0, this.health - amount)
            if (this.health === 0) this.die()
        },
        die() {
            // Ibigay ang mana at abisuhan ang eksena, saka patugtugin ang death animation bago maglinis.
            this.dead = true
            this.healthBar.update(0, this.data.hp, true)
            if (this.state.current) this.state.current.stop()
            const hero = GAME.Hero
            if (hero) hero.addMana(this.data.manaReward)
            this.el.sceneEl.emit('zombie-defeated', { reward: this.data.manaReward, enemy: this.el, boss: true })
            if (this.deathAction && this.mixer) {
                this.play(this.deathAction, true)
                const finish = (event) => {
                    if (event.action !== this.deathAction) return
                    this.mixer.removeEventListener('finished', finish)
                    this.removeBody()
                }
                this.mixer.addEventListener('finished', finish)
                setTimeout(() => this.removeBody(), 4700)
            } else {
                this.el.object3D.rotation.x = -Math.PI / 2
                setTimeout(() => this.removeBody(), 1000)
            }
        },
        removeBody() {
            // Idempotent cleanup: alisin ang event listener, animation resources at entity.
            if (this.removed) return
            this.removed = true
            if (this.healthBar) this.healthBar.dispose()
            this.el.removeEventListener('model-loaded', this.onModelLoaded)
            if (this.mixer) {
                this.mixer.removeEventListener('finished', this.onAnimationFinished)
                this.mixer.stopAllAction()
                this.mixer.uncacheRoot(this.mixer.getRoot())
            }
            if (this.el.parentNode) this.el.parentNode.removeChild(this.el)
        }
    })

    GAME.spawnYakuBoss = function (sceneEl, x, z) {
        // Ilayo ang spawn point sa safe-zone boundary para hindi agad mapigil ang boss AI.
        const safe = GAME.Zombie.safeZone
        const radius = Math.hypot(x - safe.x, z - safe.z)
        if (radius < safe.radius + 5) {
            const angle = Math.atan2(z - safe.z, x - safe.x) || 0
            x = safe.x + Math.cos(angle) * (safe.radius + 8)
            z = safe.z + Math.sin(angle) * (safe.radius + 8)
        }
        const boss = document.createElement('a-entity')
        boss.setAttribute('position', `${x} 0 ${z}`)
        boss.setAttribute('yaku-boss', '')
        sceneEl.appendChild(boss)
        return boss
    }
    GAME.spawnYakuBossAtDemonCastle = function (sceneEl) {
        // Ilagay ang boss sa courtyard ng Demon Castle, gamit ang fallback coordinates kung wala ito.
        const demon = document.querySelector('#demon')
        const position = demon && demon.object3D
            ? demon.object3D.getWorldPosition(new THREE.Vector3())
            : new THREE.Vector3(-13, 0, 418)
        // Demon Castle's gate faces -Z; this is in the courtyard, clear of the keep.
        return GAME.spawnYakuBoss(sceneEl, position.x, position.z - 28)
    }
})()
