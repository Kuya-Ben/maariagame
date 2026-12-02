/* AI, kalusugan, at state machine ng animation ng pangkaraniwang at gumagapang na Yaku zombie. */
(function () {
    // Gamitin ang global na GAME object o gumawa ng bago kung wala pa itong inililikha.
    const GAME = (window.GAME = window.GAME || {})
    // Ang THREE ay ibinibigay ng A-Frame at naglalaman ng mga animation class na kailangan.
    const THREE = AFRAME.THREE

    // Irehistro ang yaku-zombie component para magamit ito sa HTML bilang yaku-zombie="".
    AFRAME.registerComponent('yaku-zombie', {
        // Mga halagang puwedeng baguhin para sa zombie na ito.
        // Maaaring i-overwrite ang mga ito sa yaku-zombie attribute ng entity.
        schema: { crawling: { default: false }, hp: { default: 20 }, maxHp: { default: 20 }, speed: { default: 1.8 }, damage: { default: 8 }, attackRange: { default: 1.65 }, attackCooldown: { default: 1.8 }, manaReward: { default: 8 } },

        // Tumatakbo ang init() isang beses kapag inattach ang component sa entity.
        init() {
            // Iimbak ang pinakamataas at panimulang kalusugan.
            this.maxHealth = this.data.maxHp
            this.health = Math.min(this.data.hp, this.maxHealth)
            this.healthPercent = 100 * this.health / this.maxHealth

            // Subaybayan ang timing ng pag-atake, kamatayan, pagiging handa ng model, at AI update.
            this.lastAttack = 0
            this.state = { current: null }
            this.dead = false
            this.ready = false
            this.nextAIUpdate = 0
            this.nextBarUpdate = 0

            // Makinig sa A-Frame GLTF model-loaded event.
            // Ang event.detail.model ay ang Three.js model na may meshes at animations.
            this.onModelLoaded = (event) => this.setupModel(event.detail.model)
            this.el.addEventListener('model-loaded', this.onModelLoaded)

            // Gumawa ng nakalutang na health bar na nakakabit sa zombie entity.
            this.healthBar = GAME.createEnemyHealthBar(this.el, { width: 0.72, height: 0.09, headOffset: 0.22, maxDistance: 42 })

            // Maaaring na-load na ang model; i-set up agad ito kung available.
            if (this.el.getObject3D('mesh')) this.setupModel(this.el.getObject3D('mesh'))
        },

        // Ihanda ang lahat ng Three.js animation action pagkatapos ma-load ang GLTF model.
        setupModel(model) {
            // Pigilan ang setup na tumakbo nang dalawang beses kung makita ang model sa dalawang loading path.
            if (this.ready || !model) return

            // Ibahagi ang katugmang mesh assets sa iba pang zombie para hindi madoble ang resources.
            GAME.Zombie.shareSkinnedAssets(model)
            const clips = model.animations || []
            // Kailangan ng zombie ng kahit isang animation clip; huminto kung wala.
            if (!clips.length) { console.warn('Yaku zombie model has no animation clips'); return }

            // Kinokontrol at pinagsasama ng mixer ang mga animation clip ng model.
            this.mixer = new THREE.AnimationMixer(model)
            this.actions = {
                // Hanapin ang mga clip na idle, lakad, at gumagapang.
                idle: GAME.Zombie.makeAction(this.mixer, clips, 'Thriller_Part_2'),
                walk: GAME.Zombie.makeAction(this.mixer, clips, 'Zombie_Walk'),
                crawl: GAME.Zombie.makeAction(this.mixer, clips, 'Zombie_Crawl'),

                // Ituring ang bawat clip na hindi idle, lakad, o kamatayan bilang posibleng atake.
                attacks: clips.filter((clip) => !['Thriller_Part_2', 'Zombie_Walk', 'Zombie_Crawl', 'Zombie_Die', 'Zombie_Death', 'Dying', 'Death'].includes(clip.name)).map((clip) => this.mixer.clipAction(clip)),

                // Suportahan ang iba't ibang pangkaraniwang death clip name; gamitin ang unang tugma.
                death: GAME.Zombie.makeAction(this.mixer, clips, 'Zombie_Die') || GAME.Zombie.makeAction(this.mixer, clips, 'Zombie_Death') || GAME.Zombie.makeAction(this.mixer, clips, 'Dying') || GAME.Zombie.makeAction(this.mixer, clips, 'Death')
            }

            // Markahan ang zombie na handa sa AI at simulan ito sa idle animation.
            this.ready = true
            GAME.Zombie.setAnimation(this.state, this.actions.idle, 0)
        },

        // Tumatakbo ang tick() sa bawat frame at nag-update ng animation, AI, at combat.
        tick(time, deltaMs) {
            // Limitahan ang frame time para hindi laktawan ng mabagal na frame ang movement o animation.
            const dt = Math.min(deltaMs / 1000, 0.05)
            // I-advance ang animation mixer sa bawat frame.
            if (this.mixer) this.mixer.update(dt)

            // Huwag tumakbo ang combat o movement pagkatapos ng kamatayan at hintayin ang handang model.
            if (this.dead || !this.ready) return

            // I-update ang health bar apat na beses lamang kada segundo, hindi sa bawat frame.
            if (time >= this.nextBarUpdate) {
                this.nextBarUpdate = time + 250
                this.healthBar.update(this.health, this.maxHealth, false)
            }

            // Mas mababang desisyon-update rate para sa malalayong zombie; mabilis pa rin
            // ang movement at atake sa malapit habang nagpapatuloy ang lahat ng mixer.
            if (time < this.nextAIUpdate) return

            // Hanapin ang player entity at huminto kung hindi pa ito available.
            const hero = GAME.Zombie.getHero()
            if (!hero) return

            // Basahin ang posisyon ng zombie at player.
            const p = this.el.object3D.position
            const hp = hero.object3D.position
            const distance = GAME.Zombie.distance(p, hp)

            // Pumili ng mas mabagal na AI update interval para sa malalayong zombie.
            const interval = distance > 160 ? 1800 : distance > 70 ? 900 : 220
            this.nextAIUpdate = time + interval

            // Gawing segundo ang update interval at limitahan ito para sa ligtas na movement.
            const aiDt = Math.min(interval / 1000, 1.8)

            // Protektado ang bayani sa loob ng castle radius; naghihintay ang mga mob sa labas.
            if (GAME.Zombie.isInsideSafeZone(hp.x, hp.z)) {
                GAME.Zombie.setAnimation(this.state, this.actions.idle)
                return
            }

            // Masyadong malayo: huminto sa paggalaw at bumalik sa idle.
            if (distance > 24) {
                GAME.Zombie.setAnimation(this.state, this.actions.idle)
                return
            }

            // Lampas sa attack range: lakad o gumapang at lumapit sa player.
            if (distance > this.data.attackRange) {
                GAME.Zombie.setAnimation(this.state, this.data.crawling ? this.actions.crawl : this.actions.walk)

                // I-normalize ang X/Z difference para hindi maapektuhan ang bilis ng distance.
                const dx = (hp.x - p.x) / Math.max(distance, 0.001)
                const dz = (hp.z - p.z) / Math.max(distance, 0.001)
                const step = this.data.speed * aiDt
                const nx = p.x + dx * step, nz = p.z + dz * step

                // Sinasaklaw ng radius ang castle walls at gate; tanggihan ang hakbang patungo sa loob.
                if (!GAME.Zombie.isInsideSafeZone(nx, nz)) { p.x = nx; p.z = nz }

                // Paikutin ang zombie para harapin ang direksyong tinatahak.
                this.el.object3D.rotation.y = Math.atan2(dx, dz)
                return
            }

            // Nasa attack range: ihambing ang oras sa configured cooldown.
            const now = time / 1000
            if (now - this.lastAttack >= this.data.attackCooldown) {
                this.lastAttack = now
                this.playAttack()

                // Mag-emit ng player damage event para ilapat ng hero controller ang damage.
                hero.emit('hero-damage', { damage: this.data.damage, source: this.el })
            }
        },

        // Magpatugtog ng random attack nang isang beses, o gumamit ng walking kung walang atake.
        playAttack() {
            const action = this.actions.attacks.length ? GAME.Zombie.randomChoice(this.actions.attacks) : this.actions.walk
            if (!action) return

            // Pinapatugtog nang isang beses ng LoopOnce ang atake, hindi tuloy-tuloy.
            action.setLoop(THREE.LoopOnce, 1)
            action.clampWhenFinished = true
            GAME.Zombie.setAnimation(this.state, action, 0.1)

            // Kapag natapos ang atake, cross-fade pabalik sa idle.
            const finish = (event) => {
                if (event.action !== action) return
                this.mixer.removeEventListener('finished', finish)
                if (!this.dead) GAME.Zombie.setAnimation(this.state, this.actions.idle, 0.15)
            }
            this.mixer.addEventListener('finished', finish)
        },

        // Ilapat ang incoming damage at simulan ang death process sa zero health.
        takeDamage(amount) {
            if (this.dead) return
            this.health = Math.max(0, this.health - amount)
            this.healthPercent = 100 * this.health / this.maxHealth
            if (this.health === 0) this.die()
        },

        // Markahang patay ang zombie, i-disable ito, gantimpalaan ang bayani, at patugtugin ang death animation.
        die() {
            this.dead = true

            // Pigilan ang zombie na ma-target o makabangga sa player.
            this.el.classList.remove('enemy')
            this.el.setAttribute('data-collision', 'disabled')
            this.healthBar.update(0, this.maxHealth, true)

            // Itigil ang kasalukuyang animation bago simulan ang death animation.
            if (this.state.current) this.state.current.stop()
            if (this.actions.death) {
                const action = this.actions.death
                action.reset().setLoop(THREE.LoopOnce, 1)
                action.clampWhenFinished = true
                action.play()

                // Alisin ang entity kapag nangyari ang finish event o nag-expire ang fallback timer.
                const remove = () => { this.mixer.removeEventListener('finished', finished); this.removeBody() }
                const finished = (event) => { if (event.action === action) remove() }
                this.mixer.addEventListener('finished', finished)
                setTimeout(remove, Math.max(1200, action.getClip().duration * 1000 + 150))
            } else {
                // Kung walang death clip, patihayin ang zombie at alisin ito mamaya.
                this.el.object3D.rotation.x = -Math.PI / 2
                setTimeout(() => this.removeBody(), 900)
            }

            // Magdagdag ng mana sa bayani at abisuhan ang game sa panalo.
            const hero = GAME.Hero
            if (hero) hero.addMana(this.data.manaReward)
            this.el.sceneEl.emit('zombie-defeated', { reward: this.data.manaReward, enemy: this.el, boss: this.el.classList.contains('boss') })
        },

        // Linisin nang buo ang zombie entity, health bar, at Three.js animation mixer.
        removeBody() {
            // Guard para hindi maalis nang dalawang beses ng paulit-ulit na finish event o timer.
            if (this.removed) return
            this.removed = true
            this.healthBar.dispose()
            this.el.removeEventListener('model-loaded', this.onModelLoaded)

            // Itigil at i-release ang mixer resources bago alisin ang entity.
            if (this.mixer) { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.mixer.getRoot()) }

            // Alisin ang entity mula sa parent scene node nito.
            if (this.el.parentNode) this.el.parentNode.removeChild(this.el)
        },

        // Tinatawag ng A-Frame ang remove() kapag inalis ang component.
        remove() { this.removeBody() }
    })
})()
