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

  /* Let the first card fade in before anything can be swiped */
  var locked = !reduced;
  function unlock() {
    locked = false;
    carousel.classList.remove('is-locked');
  }
  if (locked) setTimeout(unlock, 1300); else unlock();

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
    resizeTimer = setTimeout(function () { track.scrollLeft = index * track.clientWidth; }, 100);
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
