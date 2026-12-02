/* Maria's animations: idle / walk / run / jump (+ the jump arc) */
(function () {
    // Mga shared reference para sa animator: Three.js, gameplay config, at saklaw limiter.
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE
    const CFG = GAME.CFG, clamp = GAME.clamp

    // The clips carry root motion. We move the player ourselves, so lock the
    // Hips X/Z to the first frame. Y is kept (it holds the jump / crouch motion).
    function makeInPlace(clip)
    {
        // Kopyahin muna ang clip upang hindi mabago ang orihinal na animation asset.
        const c = clip.clone()
        for(const track of c.tracks)
        {
            // I-freeze ang Hips X/Z root motion sa unang frame; pananatilihin ang Y para sa jump animation.
            if(track.name.endsWith('Hips.position'))
            {
                const v = track.values
                const x0 = v[0], z0 = v[2]
                for(let i = 0; i < v.length; i += 3)
                {
                    v[i] = x0
                    v[i + 2] = z0
                }
            }
        }
        return c
    }

    GAME.MariaAnimator = class
    {
        constructor()
        {
            // Paunang walang mixer/action; hindi pa tumatalon ang character.
            this.mixer = null
            this.actions = {}
            this.current = null
            this.jumping = false
        }

        // returns false if the model has no animations
        setup(model)
        {
            // Tanggihan ang model na walang clips bago maghanda ng AnimationMixer.
            const clips = model.animations || []
            if(!clips.length)
            {
                console.error('The model has no animations')
                return false
            }

            // Mixer ang mag-aadvance sa mga clip; pick() pumipili ng pangalan o ligtas na fallback clip.
            this.mixer = new THREE.AnimationMixer(model)

            const pick = (name) =>
            {
                const clip = clips.find((c) => c.name === name)
                if(!clip)
                    console.warn(`Clip "${name}" not found. Available:`, clips.map((c) => c.name))
                return makeInPlace(clip || clips[0])
            }

            // Gumawa ng actions para sa idle, walk, run, at one-shot jump clip.
            const a = this.actions
            a.idle = this.mixer.clipAction(pick('Standing_Idle'))
            a.walk = this.mixer.clipAction(pick('Slow_Run'))
            a.run  = this.mixer.clipAction(pick('Run_With_Sword'))
            a.jump = this.mixer.clipAction(pick('Jumping'))

            a.jump.setLoop(THREE.LoopOnce, 1)
            a.jump.clampWhenFinished = true

            // I-clear ang jumping state kapag natapos ang jump action.
            this.mixer.addEventListener('finished', (ev) =>
            {
                if(ev.action === a.jump)
                    this.jumping = false
            })

            // Simulan sa idle pose at ipahiwatig na handa na ang animator.
            this.switchTo(a.idle, 0)
            return true
        }

        switchTo(next, fade = 0.2, force = false)
        {
            // Iwasan ang walang saysay na transition; puwedeng pilitin kapag kailangang i-restart ang parehong action.
            if(!next || (next === this.current && !force))
                return

            // I-reset at i-fade in ang bagong action; i-fade out ang naunang action.
            next.reset().setEffectiveWeight(1).fadeIn(fade).play()

            if(this.current && this.current !== next)
                this.current.fadeOut(fade)

            this.current = next
        }

        tryJump()
        {
            // Payagan lamang ang jump kapag may mixer at hindi na kasalukuyang tumatalon.
            if(!this.mixer || this.jumping)
                return

            // I-update ang jump state at simulan ang clip sa configured offset at playback scale.
            this.jumping = true
            this.switchTo(this.actions.jump, 0.1, true)
            this.actions.jump.time = CFG.jumpClipStart
            this.actions.jump.setEffectiveTimeScale(CFG.jumpClipScale)
        }

        // choose idle / walk / run (and reverse when backpedalling)
        updateLocomotion(moving, running, backwards)
        {
            // Huwag palitan ang locomotion habang tumatalon; piliin ang tamang clip at direksiyon ng playback.
            if(!this.mixer || this.jumping)
                return

            if(moving)
            {
                const action = running ? this.actions.run : this.actions.walk
                this.switchTo(action)
                action.setEffectiveTimeScale((running ? CFG.runClipScale : 1) * (backwards ? -1 : 1))
            }
            else
            {
                this.switchTo(this.actions.idle)
            }
        }

        update(dt)
        {
            // Tawagin kada frame upang umusad ang animation mixer ayon sa delta time.
            if(this.mixer)
                this.mixer.update(dt)
        }

        // extra arc (m) on top of the animation's own jump height
        jumpLift()
        {
            // Magdagdag ng sinusoidal lift sa gitna ng jump, at zero kapag hindi aktibo ang jump.
            if(!this.mixer || !this.jumping)
                return 0
            const p = clamp((this.actions.jump.time - CFG.jumpLiftStart) / (CFG.jumpLiftEnd - CFG.jumpLiftStart), 0, 1)
            return CFG.jumpLift * Math.sin(Math.PI * p)
        }
    }
})()
