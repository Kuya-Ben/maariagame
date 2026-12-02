/* demon-castle.js - 100 x 100 demon fortress for A-Frame
   <a-entity id="demon" demon-castle position="150 0 -150"></a-entity>
   Local layout (gate faces +z):
     - 100 x 100 black curtain walls with spikes, gate gap 10 wide
     - 2 gate towers, 4 horned corner towers
     - big keep with a glowing demon face, horns and a spire
     - lava pools, braziers with red lights
   Everything with class "solid" blocks the player.
*/
AFRAME.registerComponent('demon-castle', {
  // Mga parameter sa hitsura at point light ng kuta; solid ang mga pangunahing pader at tore.
  schema: {
    stone:  { default: '#1d171b' },
    trim:   { default: '#3b1518' },
    roof:   { default: '#4a0d10' },
    glow:   { default: '#ff3a0a' },
    lights: { default: true }
  },

  init: function () {
    // Ihanda ang lokal na sukat ng kuta at ang lapad ng puwang para sa tarangkahan.
    var el = this.el, d = this.data;
    var Y0 = 0.2, H = 14, T = 3;       // ground, wall height, wall thickness
    var W = 50, D = 50;                // half size: 100 x 100
    var WY = Y0 + H / 2;
    var GATE = 5;                      // half width of the gate gap (10 wide)

    function mat(color, glow) {
      // Nagdaragdag ng emissive material para sa mga bahaging kumikinang gaya ng mga mata at lava.
      return glow ? 'color: ' + color + '; emissive: ' + color + '; emissiveIntensity: 1.2'
                  : 'color: ' + color + '; roughness: 1';
    }
    function put(e, kind, solid, x, y, z) {
      // I-tag ang bahagi at idugtong sa entity upang maisama sa eksena at sa collision query.
      e.setAttribute('class', (solid ? 'solid ' : '') + kind);
      e.setAttribute('position', x + ' ' + y + ' ' + z);
      el.appendChild(e);
      return e;
    }
    function box(kind, x, y, z, w, h, dp, color, solid, glow, rz) {
      // Bumuo ng box; opsyonal ang pag-ikot para sa mga mata at angled na detalye.
      var e = document.createElement('a-box');
      e.setAttribute('width', w); e.setAttribute('height', h); e.setAttribute('depth', dp);
      if (rz) e.setAttribute('rotation', '0 0 ' + rz);
      e.setAttribute('material', mat(color, glow));
      return put(e, kind, solid, x, y, z);
    }
    function cyl(kind, x, y, z, r, h, color, solid, glow) {
      // Helper para sa mga bilog na katawan, tore, singsing at brazier.
      var e = document.createElement('a-cylinder');
      e.setAttribute('radius', r); e.setAttribute('height', h); e.setAttribute('segments-radial', 16);
      e.setAttribute('material', mat(color, glow));
      return put(e, kind, solid, x, y, z);
    }
    function cone(kind, x, y, z, rb, h, color, seg, rz, ry, glow) {
      // Helper para sa mga bubong at sungay; hindi ito minamarkahang solid.
      var e = document.createElement('a-cone');
      e.setAttribute('radius-bottom', rb); e.setAttribute('radius-top', 0);
      e.setAttribute('height', h); e.setAttribute('segments-radial', seg || 12);
      e.setAttribute('rotation', '0 ' + (ry || 0) + ' ' + (rz || 0));
      e.setAttribute('material', mat(color, glow));
      return put(e, kind, false, x, y, z);
    }
    function spikes(x1, z1, x2, z2, y) {
      // Pantay-pantay na maglagay ng mga tulis sa kahabaan ng pader.
      var len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.floor(len / 3));
      for (var i = 0; i <= n; i++) {
        var t = i / n;
        cone('spike', x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t, 0.6, 2.2, d.trim, 6);
      }
    }
    function brazier(x, z) {
      // Dekorasyong apoy na may opsyonal na pulang ilaw para sa paligid.
      cyl('brazier', x, Y0 + 1, z, 0.35, 2, '#2a2024', false);
      var s = document.createElement('a-sphere');
      s.setAttribute('radius', 0.6);
      s.setAttribute('material', mat(d.glow, true));
      put(s, 'fire', false, x, Y0 + 2.4, z);
      if (d.lights) {
        var l = document.createElement('a-light');
        l.setAttribute('type', 'point'); l.setAttribute('color', '#ff4a1a');
        l.setAttribute('intensity', 1.2); l.setAttribute('distance', 30);
        put(l, 'fire-light', false, x, Y0 + 3.2, z);
      }
    }
    function cornerTower(x, z) {
      // Solidong tore sa sulok na may bubong, sungay at kumikinang na mata.
      var h = 28, r = 6;
      cyl('tower', x, Y0 + h / 2, z, r, h, d.stone, true);                       // SOLID
      cyl('ring', x, Y0 + h + 0.4, z, r + 0.8, 0.8, d.trim, false);
      cone('roof', x, Y0 + h + 0.8 + 7, z, r + 1.5, 14, d.roof, 12);
      cone('horn', x - 5.2, Y0 + h + 6, z, 0.9, 9, '#c9bfae', 8, 22);            // left horn
      cone('horn', x + 5.2, Y0 + h + 6, z, 0.9, 9, '#c9bfae', 8, -22);           // right horn
      box('eye', x, Y0 + h * 0.65, z + r * 0.98, 2.4, 0.9, 0.4, d.glow, false, true);
    }

    /* ---- Pundasyon, sahig at landas mula sa tarangkahan patungo sa keep. ---- */
    box('base', 0, Y0 / 2, 0, 2 * W + 8, Y0, 2 * D + 8, '#0f0b0d', false);
    box('floor', 0, Y0 + 0.02, 0, 2 * W, 0.04, 2 * D, '#2a2226', false);
    box('path', 0, Y0 + 0.05, 26, 8, 0.03, 48, '#3b1518', false);               // gate to keep

    /* ---- Mga pader sa paligid: solid ang mga ito, maliban sa sadyang puwang ng tarangkahan. ---- */
    var fw = W + T / 2 - GATE;                      // front wall segment length
    var fc = (W + T / 2 + GATE) / 2;                // its center distance from x = 0
    box('wall', 0, WY, -D, 2 * W + T, H, T, d.stone, true);                      // back
    box('wall', -W, WY, 0, T, H, 2 * D, d.stone, true);                          // left
    box('wall',  W, WY, 0, T, H, 2 * D, d.stone, true);                          // right
    box('wall', -fc, WY, D, fw, H, T, d.stone, true);                            // front left
    box('wall',  fc, WY, D, fw, H, T, d.stone, true);                            // front right
    spikes(-W, -D, W, -D, Y0 + H + 1);
    spikes(-W, -D, -W, D, Y0 + H + 1);
    spikes( W, -D,  W, D, Y0 + H + 1);
    spikes(-W, D, -GATE - 6, D, Y0 + H + 1);
    spikes(GATE + 6, D, W, D, Y0 + H + 1);

    /* ---- Dalawang tore ng pasukan, lintel at kumikinang na palamuti sa ibabaw ng gate. ---- */
    [-1, 1].forEach(function (s) {
      var gx = s * (GATE + 3);                       // tower covers x = 5..11
      box('tower', gx, Y0 + 11, D, 6, 22, 6, d.stone, true);                     // SOLID
      box('cap', gx, Y0 + 22.4, D, 7, 0.8, 7, d.trim, false);
      cone('roof', gx, Y0 + 22.8 + 4, D, 4.6, 8, d.roof, 4, 0, 45);
      box('eye', gx, Y0 + 15, D + 3.05, 1.6, 2.4, 0.2, d.glow, false, true);
      brazier(s * (GATE - 1.5), D + 5);
    });
    box('lintel', 0, Y0 + 17, D, 2 * GATE + 2, 6, 6, d.trim, false);             // above the gate
    box('lintel', 0, Y0 + 19.6, D + 3.1, 6, 0.8, 0.2, d.glow, false, true);

    /* ---- Mga tore sa apat na sulok ng kuta. ---- */
    cornerTower(-W, -D);
    cornerTower( W, -D);
    cornerTower(-W,  D);
    cornerTower( W,  D);

    /* ---- Sentral na keep; solidong harang na may bubong at dekorasyong mukha ng demonyo. ---- */
    var cz = -12, kw = 36, kd = 28, kh = 34;
    box('keep', 0, Y0 + kh / 2, cz, kw, kh, kd, d.stone, true);                  // SOLID
    box('cap', 0, Y0 + kh + 0.5, cz, kw + 2, 1, kd + 2, d.trim, false);
    cone('roof', 0, Y0 + kh + 1 + 10, cz, 25, 20, d.roof, 4, 0, 45);             // pyramid roof
    cone('horn', -13, Y0 + kh + 8, cz + 2, 2, 18, '#c9bfae', 8, 18);
    cone('horn',  13, Y0 + kh + 8, cz + 2, 2, 18, '#c9bfae', 8, -18);
    // demon face on the front
    var fz = cz + kd / 2 + 0.15;
    box('eye', -6, Y0 + 24, fz, 6, 1.6, 0.4, d.glow, false, true, -20);
    box('eye',  6, Y0 + 24, fz, 6, 1.6, 0.4, d.glow, false, true, 20);
    box('mouth', 0, Y0 + 17, fz, 14, 1.2, 0.4, d.glow, false, true);
    brazier(-8, cz + kd / 2 + 4);
    brazier( 8, cz + kd / 2 + 4);

    /* ---- Mga pool ng lava na patag sa lupa at may banayad na pulso ng liwanag. ---- */
    [[-28, 22], [28, 22]].forEach(function (p) {
      var lava = document.createElement('a-plane');
      lava.setAttribute('width', 16); lava.setAttribute('height', 12);
      lava.setAttribute('material', mat(d.glow, true));
      lava.setAttribute('rotation', '-90 0 0');
      lava.setAttribute('animation', 'property: material.emissiveIntensity; from: 0.7; to: 1.5; dir: alternate; dur: 1400; loop: true; easing: easeInOutSine');
      put(lava, 'lava', false, p[0], Y0 + 0.08, p[1]);
    });
  }
});