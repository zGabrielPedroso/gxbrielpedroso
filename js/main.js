(function () {
  'use strict';

  document.getElementById('year').textContent = new Date().getFullYear();

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.matchMedia('(max-width: 900px)').matches;

  /* ---------- Bolhas 3D ---------- */
  var canvas = document.getElementById('bubbles');
  if (window.THREE && canvas) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: !isMobile });
    } catch (e) { renderer = null; }

    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.setClearColor(0x000000, 0);

      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
      camera.position.z = 14;

      // Bolha: transparente no centro, brilho vinho nas bordas (fresnel) e um reflexo suave
      var vert = [
        'varying vec3 vN; varying vec3 vV;',
        'void main(){',
        '  vec4 mv = modelViewMatrix * vec4(position,1.0);',
        '  vN = normalize(normalMatrix * normal);',
        '  vV = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n');

      var frag = [
        'varying vec3 vN; varying vec3 vV;',
        'uniform vec3 uRim; uniform vec3 uCore; uniform float uAlpha;',
        'void main(){',
        '  float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 1.9);',
        '  vec3 L = normalize(vec3(-0.5, 0.8, 0.6));',
        '  float spec = pow(max(dot(reflect(-L, normalize(vN)), normalize(vV)), 0.0), 38.0);',
        '  vec3 col = mix(uCore, uRim, min(f * 1.4, 1.0)) + vec3(0.9,0.85,0.85) * spec * 0.55;',
        '  float a = (f * 1.25 + 0.07 + spec * 0.7) * uAlpha;',
        '  gl_FragColor = vec4(col, a);',
        '}'
      ].join('\n');

      var geo = new THREE.SphereGeometry(1, isMobile ? 24 : 40, isMobile ? 18 : 30);
      var palette = [
        { rim: 0xa3243b, core: 0x2a0710 },
        { rim: 0x7a1428, core: 0x1c050b },
        { rim: 0x8a8480, core: 0x15110f },
        { rim: 0x5c1020, core: 0x12080a }
      ];

      var COUNT = isMobile ? 14 : 30;
      var bubbles = [];
      var SPAN_Y = 34; // altura virtual que acompanha a rolagem

      for (var i = 0; i < COUNT; i++) {
        var p = palette[i % palette.length];
        var mat = new THREE.ShaderMaterial({
          vertexShader: vert,
          fragmentShader: frag,
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          uniforms: {
            uRim: { value: new THREE.Color(p.rim) },
            uCore: { value: new THREE.Color(p.core) },
            uAlpha: { value: 0.55 + Math.random() * 0.45 }
          }
        });
        var m = new THREE.Mesh(geo, mat);
        var s = 0.35 + Math.pow(Math.random(), 2.2) * 1.9;
        m.scale.setScalar(s);
        var depth = -6 + Math.random() * 10;
        m.position.set((Math.random() - 0.5) * 24, -Math.random() * SPAN_Y + 4, depth);
        m.userData = {
          baseX: m.position.x,
          baseY: m.position.y,
          z: depth,
          sp: 0.25 + Math.random() * 0.5,
          ph: Math.random() * Math.PI * 2,
          amp: 0.3 + Math.random() * 0.7,
          par: 0.4 + (depth + 6) / 10 * 0.9
        };
        scene.add(m);
        bubbles.push(m);
      }

      var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
      var scrollY = 0, scrollSmooth = 0;
      var maxScroll = 1;

      function resize() {
        var w = window.innerWidth, h = window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        maxScroll = Math.max(1, document.documentElement.scrollHeight - h);
      }
      window.addEventListener('resize', resize);
      resize();
      window.addEventListener('load', resize);

      window.addEventListener('scroll', function () { scrollY = window.pageYOffset; }, { passive: true });
      window.addEventListener('pointermove', function (e) {
        mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });

      var running = true;
      document.addEventListener('visibilitychange', function () {
        running = !document.hidden;
        if (running) requestAnimationFrame(tick);
      });

      var clock = new THREE.Clock();

      function tick() {
        if (!running) return;
        var t = clock.getElapsedTime();

        mouse.x += (mouse.tx - mouse.x) * 0.04;
        mouse.y += (mouse.ty - mouse.y) * 0.04;
        scrollSmooth += (scrollY - scrollSmooth) * 0.06;

        // a câmera desce junto com a página
        camera.position.y = -(scrollSmooth / maxScroll) * (SPAN_Y - 8);
        camera.position.x = mouse.x * 0.8;
        camera.lookAt(camera.position.x * 0.4, camera.position.y - mouse.y * 0.4, 0);

        for (var i = 0; i < bubbles.length; i++) {
          var b = bubbles[i], d = b.userData;
          var f = reduce ? 0 : 1;
          b.position.y = d.baseY + Math.sin(t * d.sp + d.ph) * d.amp * f + t * 0.0 ;
          b.position.x = d.baseX + Math.cos(t * d.sp * 0.8 + d.ph) * d.amp * 0.6 * f - mouse.x * d.par * 0.8;
          // bolhas sobem devagar e reaparecem
          if (!reduce) {
            d.baseY += 0.0035 * d.sp;
            if (d.baseY > 6) d.baseY = -SPAN_Y + 2;
          }
        }
        renderer.render(scene, camera);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    } else {
      canvas.style.display = 'none';
    }
  }

  /* ---------- Inclinação 3D dos projetos ---------- */
  if (!reduce && window.matchMedia('(hover: hover)').matches) {
    var tilts = document.querySelectorAll('.tilt');
    tilts.forEach(function (el) {
      el.addEventListener('pointerenter', function () { el.classList.add('is-active'); });
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'rotateY(' + (x * 14).toFixed(2) + 'deg) rotateX(' + (-y * 10).toFixed(2) + 'deg) translateZ(14px)';
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('is-active');
        el.style.transform = '';
      });
    });
  }
})();
