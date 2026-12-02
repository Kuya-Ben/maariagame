/* Hero combat stats, castle safe-zone display, and HUD bars. */
(function () {
    // Ibahagi ang stats sa ibang gameplay systems at irehistro ang A-Frame hero component.
    const GAME = (window.GAME = window.GAME || {})
    AFRAME.registerComponent('hero-stats', {
        // Mga configurable na base value na maaaring palitan sa HTML component attribute.
        schema: {
            maxHp: { default: 100 }, maxMana: { default: 100 }, attackRange: { default: 4.1 },
            attackDamage: { default: 80 }
        },
        init() {
            // Simulan ang HP/mana state, global Hero reference, at HUD element references.
            this.hp = this.data.maxHp
            this.mana = 35
            this.respawning = false
            GAME.Hero = this
            this.hpFill = document.querySelector('#hero-hp-fill')
            this.manaFill = document.querySelector('#hero-mana-fill')
            this.statsText = document.querySelector('#hero-stats-text')
            // I-render ang paunang bars at makinig sa event na nagdudulot ng damage sa hero.
            this.render()
            this.onDamage = (event) => this.takeDamage(event.detail && event.detail.damage || 0)
            this.el.addEventListener('hero-damage', this.onDamage)
        },
        takeDamage(amount) {
            // Huwag tumanggap ng dagdag na damage kung patay na o kasalukuyang nagre-respawn.
            if (this.hp <= 0 || this.respawning) return
            this.hp = Math.max(0, this.hp - Math.max(0, amount))
            this.render()
            if (this.hp === 0) {
                // I-lock ang death state, ipaalam sa eksena, at ipakita ang mensahe habang naghihintay.
                this.respawning = true
                this.el.emit('hero-defeated')
                if (this.statsText) this.statsText.textContent = 'Defeated — returning to the castle…'
                setTimeout(() => {
                    // Kung naalis na ang entity, huwag galawin ang stale component reference.
                    if (!this.el.isConnected) return
                    // The castle courtyard at (0, 0, 0) is inside the safe zone.
                    this.el.object3D.position.set(0, 0, 0)
                    const controller = this.el.components['maria-controller']
                    if (controller && controller.input) controller.input.keys.clear()
                    // I-reset ang HP/state, linisin ang movement keys, at ipahayag ang matagumpay na respawn.
                    this.hp = this.data.maxHp
                    this.respawning = false
                    this.render()
                    this.el.emit('hero-respawned', { position: { x: 0, y: 0, z: 0 } })
                }, 2000)
            }
        },
        addMana(amount) {
            // Dagdagan ang mana ngunit huwag lumampas sa configured maximum.
            this.mana = Math.min(this.data.maxMana, this.mana + amount)
            this.render()
        },
        spendMana(amount) {
            // Hindi gagalawin ang mana kapag kulang; kung sapat, ibawas at i-update ang HUD.
            if (this.mana < amount) return false
            this.mana -= amount
            this.render()
            return true
        },
        render() {
            // I-sync ang visual bar widths at tekstuwal na buod sa kasalukuyang stats.
            if (this.hpFill) this.hpFill.style.width = (100 * this.hp / this.data.maxHp) + '%'
            if (this.manaFill) this.manaFill.style.width = (100 * this.mana / this.data.maxMana) + '%'
            if (this.statsText) this.statsText.textContent = `HP ${this.hp}/${this.data.maxHp}  |  Mana ${this.mana}/${this.data.maxMana}  |  Range ${this.data.attackRange}m  |  Damage ${this.data.attackDamage}`
        },
        remove() {
            // Tanggalin ang event listener at alisin lamang ang global reference kung ito pa rin ang active hero.
            this.el.removeEventListener('hero-damage', this.onDamage)
            if (GAME.Hero === this) GAME.Hero = null
        }
    })
})()
