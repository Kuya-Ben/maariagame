/* Sinusundan ng araw ang player para manatiling malinaw ang mga anino habang gumagalaw. */
(function () {
    const GAME = (window.GAME = window.GAME || {})

    GAME.SunFollow = class
    {
        constructor(sunEl, targetObject3D)
        {
            // Itago ang entity ng directional light, target nito at kung naitakda na ang shadow setup.
            this.sunEl = sunEl
            this.target = targetObject3D
            this.ready = false
        }

        update(pos)
        {
            // Ilipat ang ilaw kasabay ng player; itakda ang target at bias kapag handa na ang light object.
            if(!this.sunEl)
                return

            this.sunEl.object3D.position.set(pos.x + 10, 18, pos.z + 8)

            if(!this.ready)
            {
                const light = this.sunEl.getObject3D('light')
                if(light)
                {
                    light.target = this.target
                    light.shadow.normalBias = 0.03
                    this.ready = true
                }
            }
        }
    }
})()
