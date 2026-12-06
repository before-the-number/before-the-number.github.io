/* Before the Number: carousel. Native swipe on touch (scroll-snap), arrows/keys/wheel on desktop. */
(function () {
  var carousel = document.querySelector('.carousel');
  var track = document.querySelector('.track');
  if (!track || !carousel) return;

  var cards = Array.prototype.slice.call(track.children);
  var prev = document.querySelector('.arrow--prev');
  var next = document.querySelector('.arrow--next');
  var onward = document.querySelector('.onward');
  var counter = document.querySelector('[data-current]');
  var dots = Array.prototype.slice.call(document.querySelectorAll('.dots span'));
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var index = -1;

  cards.forEach(function (card, i) {
    card.setAttribute('aria-roledescription', 'slide');
    card.setAttribute('aria-label', (i + 1) + ' of ' + cards.length);
  });

  /* Keep every line on one line: on very narrow screens, shrink a card's type
     just enough for its longest line to fit, rather than let the browser re-break it */
  function fit() {
    document.querySelectorAll('.card .line').forEach(function (line) {
      var card = line.parentElement;
      var cs = getComputedStyle(card);
      var room = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var current = parseFloat(line.style.getPropertyValue('--fit')) || 1;
      var widest = 0;
      line.querySelectorAll('.l').forEach(function (l) {
        var r = document.createRange();
        r.selectNodeContents(l);
        widest = Math.max(widest, r.getBoundingClientRect().width);
      });
      var natural = widest / current;             /* width at the normal size */
      var next = natural > room ? Math.floor(room / natural * 99) / 100 : 1;
      if (next !== current) {
        if (next === 1) line.style.removeProperty('--fit');
        else line.style.setProperty('--fit', next);
      }
    });
  }
  var fitQueued = false;
  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(function () { fitQueued = false; fit(); });
  }
  fit();
  if (document.fonts) {
    if (document.fonts.ready) document.fonts.ready.then(queueFit);
    if (document.fonts.load) document.fonts.load('400 1em Manrope').then(queueFit, function () {});
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', queueFit);
  }
  window.addEventListener('load', queueFit);
  if (window.ResizeObserver) new ResizeObserver(queueFit).observe(track);

  /* Sentence-by-sentence fade: plays the first time a card is reached */
  function show(card) {
    if (!card || card.classList.contains('is-shown')) return;
    void card.offsetWidth; /* make sure the starting state is drawn, so the fade plays */
    card.classList.add('is-shown');
  }

  /* Let the first card fade in before anything can be swiped */
  var locked = !reduced;
  function unlock() {
    locked = false;
    carousel.classList.remove('is-locked');
  }
  requestAnimationFrame(function () { show(cards[0]); });
  if (locked) setTimeout(unlock, parseInt(cards[0].getAttribute('data-unlock'), 10) || 1300); else unlock();

  function goTo(i) {
    if (locked) return;
    i = Math.max(0, Math.min(cards.length - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  }

  function update() {
    var i = Math.round(track.scrollLeft / track.clientWidth);
    if (i === index) return;
    var left = cards[index];
    index = i;
    var atEnd = index === cards.length - 1;
    if (counter) counter.textContent = index + 1;
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = atEnd;
    if (onward) onward.tabIndex = atEnd ? 0 : -1;
    dots.forEach(function (d, n) { d.classList.toggle('is-current', n === index); });
    document.body.classList.toggle('is-end', atEnd);
    if (left !== undefined) show(cards[index]);
    pauseFilm(left);
  }
  update();

  var ticking = false;
  track.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  }, { passive: true });

  if (prev) prev.addEventListener('click', function () { goTo(index - 1); });
  if (next) next.addEventListener('click', function () { goTo(index + 1); });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && e.target === document.body)) {
      e.preventDefault();
      if (index === cards.length - 1 && onward && e.key === 'ArrowRight') return; /* stay put; the arrow is there */
      goTo(index + 1);
    }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goTo(index - 1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(cards.length - 1); }
    else if (e.key === 'Escape') { window.location.href = '/'; }
  });

  /* A vertical mouse wheel moves one card at a time. Trackpad side-swipes stay native. */
  var wheelLock = false;
  track.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (wheelLock || Math.abs(e.deltaY) < 8) return;
    wheelLock = true;
    goTo(index + (e.deltaY > 0 ? 1 : -1));
    setTimeout(function () { wheelLock = false; }, 650);
  }, { passive: false });

  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { queueFit(); track.scrollLeft = index * track.clientWidth; }, 100);
  });

  /* Films load YouTube only when played */
  document.querySelectorAll('.film').forEach(function (film) {
    var id = film.getAttribute('data-youtube');
    var btn = film.querySelector('.film__play');
    if (!id || !btn) return;
    btn.addEventListener('click', function () {
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
        '?autoplay=1&rel=0&playsinline=1&enablejsapi=1';
      iframe.title = film.getAttribute('data-title') || 'Video';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      film.appendChild(iframe);
      film.classList.add('is-playing');
    });
  });

  function pauseFilm(card) {
    var iframe = card && card.querySelector('.film iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
    }
  }
})();
