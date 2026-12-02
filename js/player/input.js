/* Keyboard + mouse. Owns the "look" state (camYaw / pitch / zoom).
   Valorant-style: the mouse rotates the view; pointer lock on click. */
(function () {
    // Ibahagi ang input class sa game namespace at kunin ang camera settings at clamp helper.
    const GAME = (window.GAME = window.GAME || {})
    const CFG = GAME.CFG, clamp = GAME.clamp

    GAME.Input = class
    {
        constructor(sceneEl, overlayEl, onJump, onAttack)
        {
            // Itago ang scene/overlay at gameplay callbacks na tatawagin ng keyboard o mouse events.
            this.sceneEl = sceneEl
            this.overlayEl = overlayEl
            this.onJump = onJump
            this.onAttack = onAttack || function () {}

            // State ng mga hawak na key at camera look; nagsisimula sa default camera angle at zoom.
            this.keys = new Set()
            this.camYaw = 0                  // 0 = looking up the path (-Z)
            this.pitch = CFG.pitchStart
            this.zoom = 1
            this.locked = false
            this.dragging = false

            // Keyboard: pigilan ang browser defaults para sa movement keys; Space jump, X ultimate.
            this.onKeyDown = (e) =>
            {
                if(e.code === 'Space' || e.code.startsWith('Arrow'))
                    e.preventDefault()
                this.keys.add(e.code)
                if(e.code === 'Space' && !e.repeat)
                    this.onJump()
                if(!e.repeat && e.code === 'KeyX')
                    this.onAttack('ultimate')
            }
            // Panatilihing tama ang key state kapag binitawan ang key o nawalan ng focus ang window.
            this.onKeyUp = (e) => this.keys.delete(e.code)
            this.onBlur = () => this.keys.clear()

            // Mouse movement ang nagbabago sa yaw at naka-clamp na pitch habang may pointer lock o drag.
            this.onMouseMove = (e) =>
            {
                if(!this.locked && !this.dragging)
                    return
                this.camYaw -= e.movementX * CFG.mouseSensitivity
                this.pitch = clamp(this.pitch + e.movementY * CFG.mouseSensitivity, CFG.pitchMin, CFG.pitchMax)
            }

            // Gulong ng mouse ang nag-a-adjust ng zoom sa pinapayagang minimum at maximum.
            this.onWheel = (e) =>
            {
                this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.08), CFG.zoomMin, CFG.zoomMax)
            }

            // Subukang kunin ang pointer lock kapag may canvas; hindi fatal ang browser rejection.
            this.requestLock = () =>
            {
                const canvas = this.sceneEl.canvas
                if(!canvas || this.locked) return
                try
                {
                    const p = canvas.requestPointerLock()
                    if(p && p.catch) p.catch(() => {})
                }
                catch(err) { /* pointer lock not available */ }
            }

            // I-sync ang UI overlay sa kasalukuyang pointer-lock state ng browser.
            this.onLockChange = () =>
            {
                this.locked = document.pointerLockElement === this.sceneEl.canvas
                if(this.overlayEl) this.overlayEl.style.display = this.locked ? 'none' : 'flex'
            }

            // fallback if pointer lock is blocked (e.g. inside an iframe): hold the mouse button and drag
            // Fallback dragging kapag walang pointer lock; left click sa canvas habang naglalaro ay normal attack.
            this.onMouseDown = (e) =>
            {
                this.dragging = !this.locked
                // The first click on the overlay is only for pointer lock. Once
                // playing, left click performs the normal attack.
                const onCanvas = this.sceneEl.canvas && this.sceneEl.canvas.contains(e.target)
                if(e.button === 0 && (this.locked || onCanvas) && !e.target.closest('#clickToPlay'))
                    this.onAttack('normal')
            }
            this.onMouseUp = () => { this.dragging = false }

            // Ikabit ang global at scene listeners matapos ihanda ang handlers.
            window.addEventListener('keydown', this.onKeyDown)
            window.addEventListener('keyup', this.onKeyUp)
            window.addEventListener('blur', this.onBlur)
            window.addEventListener('mousemove', this.onMouseMove)
            window.addEventListener('mousedown', this.onMouseDown)
            window.addEventListener('mouseup', this.onMouseUp)
            window.addEventListener('wheel', this.onWheel, { passive: true })
            document.addEventListener('pointerlockchange', this.onLockChange)
            sceneEl.addEventListener('click', this.requestLock)
            if(overlayEl)
                overlayEl.addEventListener('click', this.requestLock)
        }

        // { side: -1..1 (A/D), fwd: -1..1 (S/W) }
        axes()
        {
            // Bumuo ng signed horizontal/forward axes; maaaring magkasabay ang key at arrow input.
            const k = this.keys
            let side = 0, fwd = 0
            if(k.has('KeyD') || k.has('ArrowRight')) side += 1
            if(k.has('KeyA') || k.has('ArrowLeft'))  side -= 1
            if(k.has('KeyW') || k.has('ArrowUp'))    fwd += 1
            if(k.has('KeyS') || k.has('ArrowDown'))  fwd -= 1
            return { side, fwd }
        }

        isRunning()
        {
            // Shift ang sprint modifier, kaliwa man o kanan.
            return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
        }

        dispose()
        {
            // Tanggalin ang eksaktong parehong handlers upang walang natitirang listener pagkatapos ng cleanup.
            window.removeEventListener('keydown', this.onKeyDown)
            window.removeEventListener('keyup', this.onKeyUp)
            window.removeEventListener('blur', this.onBlur)
            window.removeEventListener('mousemove', this.onMouseMove)
            window.removeEventListener('mousedown', this.onMouseDown)
            window.removeEventListener('mouseup', this.onMouseUp)
            window.removeEventListener('wheel', this.onWheel)
            document.removeEventListener('pointerlockchange', this.onLockChange)
            this.sceneEl.removeEventListener('click', this.requestLock)
            if(this.overlayEl)
                this.overlayEl.removeEventListener('click', this.requestLock)
        }
    }
})()
