(function () {
  'use strict';

  var fallbackEl = document.getElementById('fallback');
  var canvasWrap = document.getElementById('canvas-wrap');

  function getPerformanceTier() {
    var w = typeof window !== 'undefined' ? window.innerWidth : 1920;
    var h = typeof window !== 'undefined' ? window.innerHeight : 1080;
    var dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1;
    var cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
    var mobile = typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    var pixels = w * h * dpr * dpr;
    var high = !mobile && cores >= 4 && pixels > 1.5e6;
    var low = mobile || cores <= 2 || pixels < 4e5;
    return {
      particleCount: low ? 1200 : high ? 6000 : 3500,
      pixelRatioMax: low ? 1.5 : high ? 2 : 2,
      useToneMapping: !low
    };
  }

  function warmUpGPU() {
    if (isIOS()) return;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      var gl = canvas.getContext('webgl', { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
      if (gl) {
        gl.getExtension('WEBGL_debug_renderer_info');
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.getParameter(gl.VERSION);
        if (gl.getExtension) gl.getExtension('OES_vertex_array_object');
      }
    } catch (e) { }
  }

  function isSafari() {
    var ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    var vendor = typeof navigator !== 'undefined' ? (navigator.vendor || '') : '';
    return (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg/i.test(ua)) || /^Apple/.test(vendor);
  }

  function isIOS() {
    var ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    var plat = typeof navigator !== 'undefined' ? navigator.platform : '';
    var touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints;
    return /iPhone|iPad|iPod/i.test(ua) || (plat === 'MacIntel' && touch > 1);
  }

  function showFallback() {
    fallbackEl.classList.add('show');
  }

  function createHeartGeometry(scale, segments) {
    var i, j, u, v, t, x, y, z, phi;
    var vertices = [];
    var indices = [];
    var uSeg = segments || 24;
    var vSeg = Math.max(12, Math.floor(uSeg * 0.6));

    for (j = 0; j <= vSeg; j++) {
      v = j / vSeg;
      t = v * Math.PI * 2;
      x = 16 * Math.pow(Math.sin(t), 3);
      y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      var r = Math.abs(x) * 0.04;
      var y0 = y * 0.04;
      for (i = 0; i <= uSeg; i++) {
        u = i / uSeg;
        phi = u * Math.PI * 2;
        x = r * Math.cos(phi) * scale;
        z = r * Math.sin(phi) * scale;
        y = y0 * scale;
        vertices.push(x, y, z);
      }
    }

    for (j = 0; j < vSeg; j++) {
      for (i = 0; i < uSeg; i++) {
        var a = j * (uSeg + 1) + i;
        var b = a + uSeg + 1;
        var c = a + 1;
        var d = b + 1;
        indices.push(a, b, c);
        indices.push(c, b, d);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function createStarTextureData() {
    var size = 16;
    var data = new Uint8Array(size * size * 4);
    var cx = size / 2 - 0.5;
    var cy = cx;
    var r2 = (size / 2) * (size / 2);
    var i, j, dx, dy, d2, a;
    for (j = 0; j < size; j++) {
      for (i = 0; i < size; i++) {
        dx = i - cx;
        dy = j - cy;
        d2 = dx * dx + dy * dy;
        a = d2 <= r2 ? (1 - d2 / r2) * 255 : 0;
        var idx = (j * size + i) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = a;
      }
    }
    var tex = new THREE.DataTexture(data, size, size);
    tex.format = THREE.RGBAFormat;
    tex.type = THREE.UnsignedByteType;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function createStarTexture() {
    if (isIOS()) return createStarTextureData();
    var size = 64;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.5, 'rgba(200,220,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    tex.flipY = false;
    if (isSafari()) {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
    }
    return tex;
  }

  function createUniverseParticles(count, radius) {
    var positions = [];
    var colors = [];
    var sizes = [];
    var i, phi, theta, r, x, y, z, color;
    var colorChoices = [0xffeedd, 0xffffff, 0xddddff, 0xffdddd, 0xddffdd];

    for (i = 0; i < count; i++) {
      phi = Math.random() * Math.PI * 2;
      theta = Math.acos(2 * Math.random() - 1);
      r = radius * (0.3 + 0.7 * Math.random());
      x = r * Math.sin(theta) * Math.cos(phi);
      y = r * Math.sin(theta) * Math.sin(phi);
      z = r * Math.cos(theta);
      positions.push(x, y, z);
      color = colorChoices[Math.floor(Math.random() * colorChoices.length)];
      colors.push(
        ((color >> 16) & 255) / 255,
        ((color >> 8) & 255) / 255,
        (color & 255) / 255
      );
      sizes.push(0.5 + Math.random() * 1.5);
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    return geo;
  }

  function init() {
    if (!window.THREE) {
      showFallback();
      return null;
    }

    var tier = getPerformanceTier();
    var safari = isSafari();
    var ios = isIOS();
    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a12);

    var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
    camera.position.set(0, 0, 4.5);
    camera.lookAt(0, 0, 0);

    var rendererOptions = {
      alpha: !ios,
      antialias: !safari && !ios,
      powerPreference: (safari || ios) ? 'default' : 'high-performance',
      premultipliedAlpha: false,
      preserveDrawingBuffer: safari || ios,
      failIfMajorPerformanceCaveat: false,
      stencil: false,
      depth: true
    };
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer(rendererOptions);
    } catch (e) {
      showFallback();
      return null;
    }
    renderer.setClearColor(0x0a0a12, 1);
    var pixelRatio = ios ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, tier.pixelRatioMax);
    renderer.setPixelRatio(pixelRatio);
    var cw = window.innerWidth;
    var ch = window.innerHeight;
    if (ios && renderer.domElement) {
      renderer.domElement.width = cw * pixelRatio;
      renderer.domElement.height = ch * pixelRatio;
      renderer.domElement.style.width = cw + 'px';
      renderer.domElement.style.height = ch + 'px';
    }
    renderer.setSize(cw, ch);
    if (!safari && tier.useToneMapping && typeof THREE.ACESFilmicToneMapping !== 'undefined') {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.9;
    }
    if (!safari && typeof renderer.outputColorSpace !== 'undefined' && typeof THREE.SRGBColorSpace !== 'undefined') {
      try { renderer.outputColorSpace = THREE.SRGBColorSpace; } catch (e) { }
    }
    canvasWrap.appendChild(renderer.domElement);

    try {
      if (!renderer.getContext()) {
        showFallback();
        return null;
      }
    } catch (e) {
      showFallback();
      return null;
    }

    var heartScale = 1.2;
    var heartGeo = createHeartGeometry(heartScale, 32);
    var HeartMaterial = safari ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
    var heartMatOptions = {
      color: 0xcc2244,
      emissive: 0x330011,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      roughness: 0.6,
      metalness: 0.1,
    };
    if (!safari) {
      heartMatOptions.clearcoat = 0.2;
    }
    var heartMat = new HeartMaterial(heartMatOptions);
    var heart = new THREE.Mesh(heartGeo, heartMat);
    scene.add(heart);

    var starGeo = createUniverseParticles(tier.particleCount, 0.8);
    var starTex = createStarTexture();
    var starMat = new THREE.PointsMaterial({
      size: 0.08,
      map: starTex,
      transparent: true,
      opacity: 0,
      vertexColors: true,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    scene.add(new THREE.AmbientLight(0x332244, 0.6));
    var key = new THREE.PointLight(0xff6688, 1.2, 20);
    key.position.set(2, 2, 3);
    scene.add(key);
    var fill = new THREE.PointLight(0x4488ff, 0.4, 15);
    fill.position.set(-2, -1, 2);
    scene.add(fill);

    var clock = new THREE.Clock();
    var time = 0;
    var fadeDuration = 2;

    function animate() {
      time = clock.getElapsedTime();
      var fade = Math.min(1, time / fadeDuration);
      heartMat.opacity = 0.75 * fade;
      starMat.opacity = 0.9 * fade;
      heart.rotation.y = time * 0.15;
      heart.rotation.x = Math.sin(time * 0.1) * 0.1;
      stars.rotation.y = time * 0.05;
      stars.rotation.x = Math.sin(time * 0.08) * 0.05;
      renderer.render(scene, camera);
    }

    renderer.domElement.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
    }, false);

    function loop() {
      requestAnimationFrame(loop);
      animate();
    }

    function onResize() {
      var w = window.innerWidth;
      var h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      var pr = ios ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, tier.pixelRatioMax);
      renderer.setPixelRatio(pr);
      if (ios && renderer.domElement) {
        renderer.domElement.width = w * pr;
        renderer.domElement.height = h * pr;
        renderer.domElement.style.width = w + 'px';
        renderer.domElement.style.height = h + 'px';
      }
    }

    window.addEventListener('resize', onResize);
    onResize();
    loop();

    return { scene: scene, camera: camera, renderer: renderer };
  }

  function boot() {
    warmUpGPU();
    if (isIOS()) {
      var overlay = document.getElementById('ios-overlay');
      if (overlay) {
        overlay.classList.add('show');
        function startOnGesture(e) {
          e.preventDefault();
          overlay.classList.remove('show');
          overlay.removeEventListener('touchstart', startOnGesture, { passive: false });
          overlay.removeEventListener('click', startOnGesture);
          try { init(); } catch (err) { showFallback(); }
        }
        overlay.addEventListener('touchstart', startOnGesture, { passive: false });
        overlay.addEventListener('click', startOnGesture);
      } else {
        try { init(); } catch (err) { showFallback(); }
      }
    } else {
      try {
        init();
      } catch (err) {
        showFallback();
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
