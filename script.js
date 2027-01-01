(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const bed = $('.bed'), blanket = $('.fold'), cloth = $('#cloth'), canvas = $('#fabric');
  const root = $('.night'), paper = $('#paper'), head = $('.robot-head');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const smooth = (v,a,b) => { const u = Math.max(0,Math.min(1,(v-a)/(b-a))); return u*u*(3-2*u); };
  let start, end, height, run, frame, draw, previous;
  // Pin the cloth to two grips. Gravity and the changing tension let the sides trail.
  function fabricMesh() {
    const gl = canvas.getContext('webgl',{alpha:true, antialias:false, premultipliedAlpha:true});
    if (!gl) return;
    const program = gl.createProgram();
    function attach(type,source) {
      const s = gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    attach(gl.VERTEX_SHADER,`
      attribute vec2 point;
      uniform float pull;
      uniform float ratio;
      varying vec2 uv;
      varying float shade;
      vec3 surface(vec2 p) {
        float x=p.x;
        float v=p.y-.04;
        float phase=sin(3.14159*pull);
        float dx=min(abs(x-.25),abs(x-.74));
        float freeEdge=smoothstep(.005,.23,dx);
        float outside=smoothstep(.18,.45,abs(x-.495));
        float sag=(.01+phase*.041+.009*pull)*freeEdge*(1.+.75*outside);
        float w=exp(-3.8*max(0.,v));
        float pleat=cos(dx*43./(1.+v*2.2))*exp(-dx*13.)*w;
        float z=(.013*pleat-.018*freeEdge*w)*(.3+phase)+.005*sin(x*18.+v*6.)*w;
        return vec3(x*ratio,v+(sag-.005*phase*pleat)*w,z);
      }
      void main() {
        uv=point;
        vec3 q=surface(point);
        vec3 a=surface(point+vec2(.002,0.))-q;
        vec3 b=surface(point+vec2(0.,.002))-q;
        vec3 n=normalize(cross(a,b));
        shade=.82+.24*dot(n,normalize(vec3(.64,-.27,.83)));
        gl_Position=vec4(2.*q.x/ratio-1., 1.-(q.y+.10)*2./1.2, q.z, 1.);
      }`);
    attach(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec2 uv;
      varying float shade;
      uniform sampler2D textile;
      uniform float dark;
      void main(){
        vec4 color=texture2D(textile,uv);
        float alpha=smoothstep(.12,.86,color.a);
        vec3 rgb=color.rgb*shade;
        float l=dot(rgb,vec3(.27,.62,.11));
        vec3 black=vec3(.012,.015,.022)+vec3(l*.245)+rgb*.045;
        gl_FragColor=vec4(mix(rgb,black,dark)*alpha,alpha);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const pts=[], indices=[], cols=112, rows=56;
    for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
      pts.push(i/cols,j/rows);
      const k=j*(cols+1)+i;
      if (i<cols && j<rows) indices.push(k,k+1,k+cols+1,k+cols+1,k+1,k+cols+2);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    const tex=gl.TEXTURE_2D;
    gl.bindTexture(tex, gl.createTexture());
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cloth);
    const uniform=name => gl.getUniformLocation(program,name);
    const pull=uniform('pull'), dark=uniform('dark'), ratio=uniform('ratio');
    blanket.classList.add('woven');
    return (up,dusk) => {
      const width=bed.clientWidth, tall=canvas.clientHeight;
      const d=Math.min(window.devicePixelRatio || 1,2200/width,2200/tall);
      const w=Math.round(width*d), h=Math.round(tall*d);
      if (canvas.width!==w || canvas.height!==h) {
        canvas.width=w; canvas.height=h;
        gl.viewport(0,0,w,h);
      }
      gl.uniform1f(ratio,width*1.2/tall);
      gl.uniform1f(pull,up);
      gl.uniform1f(dark,dusk);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    };
  }
  function paint(){
    frame=null;
    const progress=-root.getBoundingClientRect().top/run;
    const p=reduced.matches ? +(progress>=.41) : Math.max(0,Math.min(1,progress));
    if(previous===p)return;
    previous=p;
    const lift=smooth(p,0,.71), dusk=smooth(p,.44,.8);
    const place=start+(end-start)*lift;
    const set=(key,value)=>bed.style.setProperty('--'+key,value);
    set('hem',place+'px');
    set('lift',lift);
    set('dusk',dusk);
    set('flicker',1-smooth(p,.035,.28));
    set('a',smooth(p,.63,.83));
    set('b',smooth(p,.75,.93));
    set('c',smooth(p,.85,1));
    bed.classList.toggle('covered',p>.62);
    $('.lift').tabIndex=p>.2?-1:0;
    draw?.(lift,dusk);
  }
  const schedule=()=>{ if(!frame) frame=requestAnimationFrame(paint); };
  function measure(){
    previous=undefined;
    height=bed.clientHeight;
    run=paper.offsetTop;
    start=head.offsetTop+head.offsetWidth*.952;
    end=height*.18;
    schedule();
  }
  function texture(){
    try { draw=fabricMesh(); } catch(e) { blanket.classList.remove('woven'); draw=null; }
    measure();
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault(); draw=null; blanket.classList.remove('woven');
  });
  canvas.addEventListener('webglcontextrestored',texture);
  if (cloth.complete && cloth.naturalWidth) texture();
  else cloth.addEventListener('load',texture,{once:true});
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure);
  addEventListener('pageshow',measure);
  reduced.addEventListener('change',measure);
  measure();
  // A wheel-up gesture at rest also tucks the robot in. Returning to the top
  // with an ongoing gesture must not pull the blanket up again.
  let lastWheel=-Infinity;
  bed.addEventListener('wheel',event=>{
    const now=performance.now();
    if(!event.ctrlKey && scrollY===0 && event.deltaY<0 && now-lastWheel>450){
      paper.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
    }
    lastWheel=now;
  },{passive:true});
  // Native vertical scrolling also works with keys and touch. Allow pulling with the mouse.
  let grip;
  bed.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('a,.reveal,.mast')) return;
    if(e.clientY<blanket.getBoundingClientRect().top-height*.055)return;
    grip={base:scrollY,y:e.clientY};
    bed.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  bed.addEventListener('pointermove',e=>{
    if(!grip||!bed.hasPointerCapture(e.pointerId))return;
    scrollTo({top:Math.max(0,Math.min(run,grip.base+(grip.y-e.clientY)*run/(start-end))),behavior:'instant'});
  });
  bed.addEventListener('lostpointercapture',()=>{grip=null;});
  bed.addEventListener('dragstart',e=>{if(!e.target.closest('a'))e.preventDefault();});
  const scenes = [...document.querySelectorAll('.thought img')];
  let current=0;
  setInterval(()=>{
    if(document.hidden || reduced.matches || scrollY>run*.2)return;
    scenes[current].classList.remove('current');
    current=(current+1)%scenes.length;
    scenes[current].classList.add('current');
  },5200);
  const movie=$('.screen video');
  $('.shortcut').addEventListener('click',()=>movie.play().catch(()=>{}));
  if('IntersectionObserver' in window) {
    let started=false;
    new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting) {
        if(!started && !reduced.matches) movie.play().catch(()=>{});
        started=true;
      } else if(started && !document.fullscreenElement) {
        movie.pause(); started=false;
      }
    },{threshold:.18}).observe(movie);
  }
})();

// Figure, simulation clips and citation. The original film runs independently.
(() => {
  'use strict';
  const dialog = document.querySelector('#figure-dialog');
  const preview = document.querySelector('.figure-image');
  const expand = document.getElementById('expand-figure');
  if (!dialog || !preview) return;
  const diagram = preview.querySelector('img');
  const canvas = dialog.querySelector('.diagram-viewport');
  const image = canvas.querySelector('img');
  const minus = dialog.querySelector('[data-zoom="out"]');
  const plus = dialog.querySelector('[data-zoom="in"]');
  let zoom = 1;
  let drag = null;

  function sizeDiagram(next, reset = false) {
    const cs = getComputedStyle(canvas);
    const w = canvas.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = canvas.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const ratio = diagram.naturalWidth ? diagram.naturalWidth / diagram.naturalHeight : 3576 / 1368;
    const fit = Math.floor(Math.min(w, h * ratio));
    if (fit <= 0) return;
    const x = (canvas.scrollLeft + canvas.clientWidth / 2) / canvas.scrollWidth;
    const y = (canvas.scrollTop + canvas.clientHeight / 2) / canvas.scrollHeight;
    const limit = Math.max(2, Math.min(12, 3200 / fit));
    zoom = Math.max(1, Math.min(next, limit));
    image.style.width = Math.floor(fit * zoom) + 'px';
    canvas.toggleAttribute('data-pan', zoom > 1);
    minus.disabled = zoom <= 1;
    plus.disabled = zoom >= limit;
    canvas.scrollLeft = reset ? 0 : x * canvas.scrollWidth - canvas.clientWidth / 2;
    canvas.scrollTop = reset ? 0 : y * canvas.scrollHeight - canvas.clientHeight / 2;
  }
  function openDiagram() {
    image.src = diagram.currentSrc || diagram.src;
    dialog.showModal();
    const initial = canvas.clientWidth < 740 ? 978 / Math.max(224, canvas.clientWidth - 20) : 1;
    sizeDiagram(initial, true);
    image.decode?.().then(() => { if (dialog.open) sizeDiagram(zoom); }).catch(() => {});
  }
  if (typeof dialog.showModal === 'function') {
    preview.disabled = false;
    expand.hidden = false;
    [preview, expand].forEach(el => el.addEventListener('click', openDiagram));
  }
  dialog.querySelector('.diagram-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', ev => {
    if (ev.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === '+' || ev.key === '=') sizeDiagram(zoom * 1.4);
    if (ev.key === '-') sizeDiagram(zoom / 1.4);
    if (ev.key === '0') sizeDiagram(1, true);
  });
  minus.addEventListener('click', () => sizeDiagram(zoom / 1.4));
  plus.addEventListener('click', () => sizeDiagram(zoom * 1.4));
  dialog.querySelector('[data-zoom="fit"]').addEventListener('click', () => sizeDiagram(1, true));
  window.addEventListener('resize', () => { if (dialog.open) sizeDiagram(zoom); });
  canvas.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'mouse' || ev.button !== 0 || zoom === 1 || ev.target !== image) return;
    drag = { x: ev.clientX + canvas.scrollLeft, y: ev.clientY + canvas.scrollTop };
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', ev => {
    if (drag && canvas.hasPointerCapture(ev.pointerId)) {
      canvas.scrollLeft = drag.x - ev.clientX;
      canvas.scrollTop = drag.y - ev.clientY;
    }
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });

})();

(() => {
  'use strict';
  // A single player prevents two simulations from running at once.
  const video = document.getElementById('trial-video');
  if (video) {
    const choices = [...document.querySelectorAll('.clip')];
    const start = document.getElementById('start-trial');
    const experiments = document.getElementById('experiments');
    const player = document.getElementById('trial-player');
    const match = key => choices.find(choice => choice.dataset.clip === key);
    const fromHash = () => match(location.hash === '#trial-climb' ? 'multi-terrain' : location.hash.replace(/^#trial-/, ''));
    const native = () => {
      start.hidden = true;
      video.controls = true;
    };
    const cover = () => {
      start.hidden = false;
      video.controls = false;
    };
    const play = () => {
      native();
      if (video.ended) video.currentTime = 0;
      video.play().catch(() => {
        if (video.paused && !video.error) cover();
      });
    };
    function select(choice, autoplay) {
      if (!choice) return;
      const active = choice.getAttribute('aria-current') === 'true';
      const name = choice.querySelector('.clip-name').firstChild.textContent;
      if (!active || video.error) {
        video.pause();
        for (const item of choices) item.removeAttribute('aria-current');
        choice.setAttribute('aria-current','true');
        video.setAttribute('aria-label', name + ' simulation');
        video.poster = choice.querySelector('img').src;
        video.src = choice.href;
        video.load();
        cover();
      }
      start.setAttribute('aria-label', 'Play ' + name + ' simulation');
      if (autoplay) play();
    }
    function viewTrial(choice, autoplay) {
      select(choice, autoplay);
      // Keep the heading when it fits, or lead with the player in landscape.
      const visibleHeight = player.getBoundingClientRect().bottom - experiments.getBoundingClientRect().top;
      const block = visibleHeight + 34 <= innerHeight ? experiments : player;
      block.scrollIntoView({block:'start'});
      if (autoplay) video.focus({preventScroll:true});
    }
    const setHash = key => {
      try { history.replaceState(null, '', '#trial-' + key); } catch (_) {}
    };
    start.addEventListener('click', () => { play(); video.focus({preventScroll:true}); });
    video.addEventListener('play', native);
    video.addEventListener('error', native);
    // Avoid decoding two films on a phone. Only restart a film paused here.
    if ('IntersectionObserver' in window) {
      const intro = document.querySelector('.screen video');
      const reduce = matchMedia('(prefers-reduced-motion: reduce)');
      let resumeIntro = false;
      video.addEventListener('playing', () => {
        if (!intro.paused) {
          resumeIntro = true;
          intro.pause();
        }
      });
      const watchIntro = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        if (!video.paused && !document.fullscreenElement) video.pause();
        if (resumeIntro && intro.paused && !reduce.matches) intro.play().catch(() => {});
        resumeIntro = false;
      });
      watchIntro.observe(document.querySelector('.film'));
    }
    for (const choice of choices) {
      choice.addEventListener('click', ev => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        setHash(choice.dataset.clip);
        select(choice, true);
        const r = video.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) player.scrollIntoView({block:'start'});
      });
    }
    for (const link of document.querySelectorAll('[data-choose]')) {
      link.addEventListener('click', ev => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey) return;
        ev.preventDefault();
        const choice=match(link.dataset.choose);
        if (choice) {
          try { history.pushState(null, '', '#trial-' + choice.dataset.clip); } catch (_) {}
          viewTrial(choice, true);
        }
      });
    }
    window.addEventListener('hashchange', () => {
      const choice = fromHash();
      if (choice) viewTrial(choice, false);
    });
    cover();
    if (fromHash()) viewTrial(fromHash(), false);
    else select(choices[0], false);
  }

  const copy = document.querySelector('.copy-bib');
  const source = document.getElementById('bib-code');
  const label = copy.querySelector('span');
  const notice = document.getElementById('copy-status');
  let timeout;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    clearTimeout(timeout);
    try {
      await navigator.clipboard.writeText(source.textContent);
      label.textContent = 'Copied';
      notice.textContent = 'BibTeX copied to clipboard.';
    } catch (_) {
      const details = source.closest('details');
      details.open = true;
      const selected = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(source);
      selected.removeAllRanges();
      selected.addRange(range);
      let done = false;
      try { done = document.execCommand('copy'); } catch (_) {}
      label.textContent = done ? 'Copied' : 'Select & copy';
      notice.textContent = done ? 'BibTeX copied.' : 'BibTeX selected. Copy it with your keyboard or browser menu.';
      if (done) selected.removeAllRanges();
    }
    timeout = setTimeout(() => { label.textContent = 'Copy BibTeX'; notice.textContent=''; }, 2400);
  });
})();

/* Result pictures: short silent loops that run only while visible. */
(() => {
  const loops = [...document.querySelectorAll('.result-loop')];
  if (!loops.length || !('IntersectionObserver' in window)) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const shown = new Set();
  const update = video => {
    if (shown.has(video) && !still.matches) { video.muted = true; video.play().catch(() => {}); }
    else video.pause();
  };
  const watch = new IntersectionObserver(entries => entries.forEach(({target, isIntersecting}) => {
    shown[isIntersecting ? 'add' : 'delete'](target);
    update(target);
  }), {rootMargin: '80px'});
  loops.forEach(video => watch.observe(video));
  still.addEventListener('change', () => loops.forEach(update));
})();
