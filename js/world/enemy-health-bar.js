/* Shared lightweight billboard bars for animated enemies. */
(function () {
    const GAME = (window.GAME = window.GAME || {})
    const THREE = AFRAME.THREE
    const sharedGeometry = new THREE.PlaneGeometry(1, 1)
    const backgroundMaterial = new THREE.MeshBasicMaterial({ color: 0x171717, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
    const fillMaterialBase = new THREE.MeshBasicMaterial({ color: 0x27dc57, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
    const green = new THREE.Color(0x27dc57)
    const yellow = new THREE.Color(0xe3d52b)
    const red = new THREE.Color(0xe22c24)
    const colorScratch = new THREE.Color()

    GAME.createEnemyHealthBar = function (entity, options) {
        // Pagsamahin ang default at caller options; ang bar ay billboard na laging nakaharap sa camera.
        const config = Object.assign({ width: 1, height: 0.12, maxDistance: Infinity, headOffset: 0.25 }, options)
        const root = new THREE.Group()
        root.renderOrder = 1000
        const background = new THREE.Mesh(sharedGeometry, backgroundMaterial)
        background.scale.set(config.width, config.height, 1)
        background.renderOrder = 1000
        const fillMaterial = fillMaterialBase.clone()
        // Magkahiwalay ang fill material ng bawat bar para hindi magpalit-palit ang kulay ng ibang kaaway.
        const fill = new THREE.Mesh(sharedGeometry, fillMaterial)
        fill.scale.set(config.width * 0.94, config.height * 0.65, 1)
        fill.position.z = 0.002
        fill.renderOrder = 1001
        root.add(background, fill)
        entity.sceneEl.object3D.add(root)

        let head = null
        function findHead() {
            // Hanapin ang bone na may "head" sa pangalan upang sundan ng bar ang ulo ng animated model.
            const model = entity.getObject3D('mesh')
            if (!model) return
            model.traverse((node) => {
                if (!head && node.isBone && /head/i.test(node.name)) head = node
            })
        }
        findHead()
        const cameraPosition = new THREE.Vector3()
        const headPosition = new THREE.Vector3()
        const parentQuaternion = new THREE.Quaternion()
        return {
            update(value, maxValue, forceHidden) {
                // Itago kapag walang camera, patay/nakatago ang kaaway, o lampas sa itinakdang layo.
                if (!head) findHead()
                const scene = entity.sceneEl
                const camera = scene.camera
                if (!camera || forceHidden || !entity.parentNode) { root.visible = false; return }
                camera.getWorldPosition(cameraPosition)
                if (config.maxDistance < Infinity) {
                    entity.object3D.getWorldPosition(headPosition)
                    if (headPosition.distanceTo(cameraPosition) > config.maxDistance) { root.visible = false; return }
                }
                root.visible = true
                if (head) head.getWorldPosition(headPosition)
                else entity.object3D.getWorldPosition(headPosition)
                headPosition.y += head ? config.headOffset : (config.headOffset + 1.7)
                root.position.copy(headPosition)
                camera.getWorldQuaternion(parentQuaternion)
                root.quaternion.copy(parentQuaternion)
                const ratio = THREE.MathUtils.clamp(value / Math.max(maxValue, 1), 0, 1)
                // I-scale at i-center ang fill ayon sa natitirang buhay, at magpalit mula pula tungo sa berde.
                const innerWidth = config.width * 0.94
                fill.scale.x = innerWidth * ratio
                fill.position.x = -innerWidth * (1 - ratio) / 2
                if (ratio > 0.5) colorScratch.copy(yellow).lerp(green, (ratio - 0.5) * 2)
                else colorScratch.copy(red).lerp(yellow, ratio * 2)
                fillMaterial.color.copy(colorScratch)
            },
            dispose() {
                // Alisin ang billboard sa scene at itapon ang per-enemy material para maiwasan ang leak.
                entity.sceneEl.object3D.remove(root)
                fillMaterial.dispose()
            }
        }
    }
})()
