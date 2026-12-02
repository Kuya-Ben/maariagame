/* maria-controller: glues input + movement + animator + camera + sun together.
   Valorant-style: Maria always faces where you look; WASD is relative to that. */
(function () {
    // Namespace at config reference para sa controller; component ang nag-uugnay ng gameplay systems.
    const GAME = (window.GAME = window.GAME || {})
    const CFG = GAME.CFG

    // Global multiplier ng bilis para sa kasalukuyang tuning ng laro.
    const SPEED_MULTIPLIER = 2.5     // 1 = original speed, change to taste

    AFRAME.registerComponent('maria-controller', {
        init()
        {
            // Paunang yaw at timer/lista para sa pagsubaybay sa direksiyon at mga static collider.
            this.yaw = Math.PI               // Maria's own yaw (the model faces +Z, so camYaw + PI)

            this.solidTimer = 0              // for re-scanning .solid walls
            this.worldColliders = []

            // Kunin ang mga DOM element na kailangan para sa modelo, camera, at loading overlay.
            this.modelEl = this.el.querySelector('#maria')
            this.camEl = document.querySelector('#cam')
            this.loadingEl = document.getElementById('loading')

            // Buuin ang input, animation, at araw-following helper; callback-isaayos ang jump at atake.
            this.animator = new GAME.MariaAnimator()
            this.input = new GAME.Input(
                this.el.sceneEl,
                document.getElementById('clickToPlay'),
                () => this.animator.tryJump(),
                (attack) => { if(this.combat) this.combat.attack(attack) }
            )
            this.sun = new GAME.SunFollow(document.querySelector('#sun'), this.el.object3D)

            // Panatilihin ang context ng component sa model-loaded callback at humawak sa error ng asset.
            this.onModelLoaded = this.onModelLoaded.bind(this)
            this.modelEl.addEventListener('model-loaded', this.onModelLoaded)
            this.modelEl.addEventListener('model-error', (e) =>
            {
                console.error('Failed to load model', e.detail)
                if(this.loadingEl) this.loadingEl.textContent = 'Could not load the model – see the console'
            })
        },

        remove()
        {
            // Linisin ang mga global input listener at combat resources kapag tinanggal ang component.
            this.input.dispose()
            if(this.combat) this.combat.dispose()
        },

        onModelLoaded(e)
        {
            // Kunin ang GLB scene at i-enable ang shadow; huwag i-frustum-cull ang skinned meshes.
            const model = e.detail.model     // the GLB scene (already in meters, ~1.75 m tall)

            model.traverse((o) =>
            {
                if(o.isMesh)
                {
                    o.castShadow = true
                    o.receiveShadow = true
                    o.frustumCulled = false   // skinned meshes can be culled wrongly
                }
            })

            // I-setup lamang ang combat at alisin ang loading indicator kapag matagumpay ang animation setup.
            if(this.animator.setup(model))
            {
                this.combat = new GAME.MeleeCombat(this.el, this.modelEl, this.animator)
                this.combat.setup(model)
                if(this.loadingEl) this.loadingEl.remove()
            }
        },

        // collect every .solid wall outside the castle (the castle builds its own)
        scanSolids()
        {
            // Muling buuin ang world-space bounding boxes ng solid objects na wala sa castle.
            const THREE = AFRAME.THREE
            const castle = document.querySelector('#castle')
            const list = []
            document.querySelectorAll('.solid').forEach((el) =>
            {
                if(castle && castle.contains(el)) return
                if(!el.object3D) return
                el.object3D.updateMatrixWorld(true)
                const b = new THREE.Box3().setFromObject(el.object3D)
                if(!b.isEmpty()) list.push({
                    minX: b.min.x, maxX: b.max.x,
                    minZ: b.min.z, maxZ: b.max.z
                })
            })
            this.worldColliders = list
        },

        tick(time, deltaMs)
        {
            // Limitahan ang delta time para manatiling kontrolado ang galaw kapag bumagal ang frame rate.
            const dt = Math.min(deltaMs / 1000, 0.05)
            const pos = this.el.object3D.position
            const input = this.input
            const c = input.camYaw

            /* --- input -> move direction, relative to where the camera looks --- */
            // Basahin ang axes at i-convert ang mga ito sa galaw na kaugnay ng direksiyon ng camera.
            const { side, fwd } = input.axes()
            const moving = side !== 0 || fwd !== 0
            const running = moving && input.isRunning()

            // camera forward / right on the ground plane
            const fx = -Math.sin(c), fz = -Math.cos(c)
            const rx = Math.cos(c),  rz = -Math.sin(c)

            // Panatilihing normalized ang diagonal movement upang hindi bumilis ang diagonal na pagtakbo.
            let mx = 0, mz = 0
            let speed = 0
            if(moving)
            {
                mx = fx * fwd + rx * side
                mz = fz * fwd + rz * side
                const len = Math.hypot(mx, mz)
                mx /= len
                mz /= len

                speed = (running ? CFG.runSpeed : CFG.walkSpeed) * SPEED_MULTIPLIER
                if(this.animator.jumping) speed *= CFG.airSpeedFactor
            }

            /* --- collision lists --- */
            this.solidTimer -= dt
            if(this.solidTimer <= 0)
            {
                // Periodic rescan upang maisama ang mga collider na nahuli sa pag-load ng scene.
                this.solidTimer = 1          // re-scan every second, so late-loading walls are caught
                this.scanSolids()
            }

            // Iwasan ang ground collision habang sapat ang taas ng model; kunin ang optional park colliders.
            const airborne = this.modelEl.object3D.position.y > 0.35
            // The park system is optional in the castle scene.
            const parkSystem = this.el.sceneEl.systems.park
            const colliders = (parkSystem ? parkSystem.colliders : [])
                .concat(GAME.castleColliders || [])
                .concat(this.worldColliders)

            /* --- move in small steps so she can't skip over thin walls at high speed --- */
            // Hatiin ang displacement sa maiikling hakbang para hindi makalusot sa manipis na pader.
            const dist = speed * dt
            const steps = Math.max(1, Math.ceil(dist / 0.5))
            for(let i = 0; i < steps; i++)
            {
                pos.x += mx * dist / steps
                pos.z += mz * dist / steps
                GAME.resolveCollisions(pos, airborne, colliders)
            }

            /* --- Maria always faces where the crosshair points --- */
            // I-smooth ang pagharap ni Maria patungo sa crosshair sa halip na mag-snap agad.
            this.yaw = GAME.lerpAngle(this.yaw, c + Math.PI, 1 - Math.exp(-CFG.turnSharpness * dt))
            this.el.object3D.rotation.y = this.yaw

            /* --- camera --- */
            GAME.updateCamera(this.camEl.object3D, pos, input, rx, rz)

            /* --- animation --- */
            if(this.animator.mixer)
            {
                // Piliin ang locomotion animation ayon sa direksiyon, bilis, at combat state.
                // moving away from where she's looking? play the run backwards
                const facing = Math.sin(this.yaw) * mx + Math.cos(this.yaw) * mz
                if(!this.combat || !this.combat.busy)
                    this.animator.updateLocomotion(moving, running, facing < CFG.backpedalThreshold)
                // I-advance ang animation/combat at ilapat ang dagdag na taas mula sa jump arc.
                this.animator.update(dt)
                if(this.combat) this.combat.update(dt)
                this.modelEl.object3D.position.y = this.animator.jumpLift()
            }

            /* --- sun --- */
            // Panatilihing nakasunod ang direksiyon/posisyon ng araw sa player position.
            this.sun.update(pos)
        }
    })
})()
