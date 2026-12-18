(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReduced = () => reducedMotion.matches;

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------------------------------------------------------------------
     Global navigation: mobile menu
     --------------------------------------------------------------------- */

  const menuToggle = document.getElementById('menuToggle');
  const mobileNav = document.getElementById('mobileNav');

  function setMenu(open) {
    if (!menuToggle || !mobileNav) return;
    mobileNav.hidden = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
    document.body.classList.toggle('menu-open', open);
    if (open) setSearch(false);
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', () => {
      setMenu(mobileNav.hidden);
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });

    mobileNav.querySelector('[data-reserve]')?.addEventListener('click', () => setMenu(false));
  }

  /* ---------------------------------------------------------------------
     Global navigation: search
     --------------------------------------------------------------------- */

  const searchToggle = document.getElementById('searchToggle');
  const searchPanel = document.getElementById('searchPanel');
  const searchInput = document.getElementById('searchInput');
  const searchClose = document.getElementById('searchClose');
  const searchForm = document.getElementById('searchForm');
  const searchLinks = [...document.querySelectorAll('#searchLinks a')];
  const searchEmpty = document.querySelector('.searchpanel__empty');

  function setSearch(open) {
    if (!searchToggle || !searchPanel) return;
    searchPanel.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      setMenu(false);
      window.setTimeout(() => searchInput?.focus(), 30);
    }
  }

  if (searchToggle && searchPanel) {
    searchToggle.addEventListener('click', () => setSearch(searchPanel.hidden));

    searchClose?.addEventListener('click', () => {
      setSearch(false);
      searchToggle.focus();
    });

    searchInput?.addEventListener('input', () => {
      const query = searchInput.value.trim().toLowerCase();
      let visible = 0;
      searchLinks.forEach((link) => {
        const match = !query || link.textContent.toLowerCase().includes(query);
        link.hidden = !match;
        if (match) visible += 1;
      });
      if (searchEmpty) searchEmpty.hidden = visible !== 0;
    });

    searchForm?.addEventListener('submit', (event) => {
      event.preventDefault();
      const first = searchLinks.find((link) => !link.hidden);
      if (first) {
        setSearch(false);
        first.click();
      }
    });

    searchLinks.forEach((link) => {
      link.addEventListener('click', () => setSearch(false));
    });

    document.addEventListener('pointerdown', (event) => {
      if (searchPanel.hidden) return;
      if (searchPanel.contains(event.target) || searchToggle.contains(event.target)) return;
      setSearch(false);
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (searchPanel && !searchPanel.hidden) {
      setSearch(false);
      searchToggle.focus();
    }
    if (mobileNav && !mobileNav.hidden) {
      setMenu(false);
      menuToggle.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 833 && mobileNav && !mobileNav.hidden) setMenu(false);
  });

  /* ---------------------------------------------------------------------
     Local navigation: active section
     --------------------------------------------------------------------- */

  const navLinks = [...document.querySelectorAll('.localnav__links a')];
  const navSections = navLinks
    .map((link) => document.getElementById(link.dataset.nav))
    .filter(Boolean);

  let navTick = false;

  function updateNav() {
    navTick = false;
    const marker = window.scrollY + 140;
    let activeId = '';

    navSections.forEach((section) => {
      const top = section.getBoundingClientRect().top + window.scrollY;
      if (top <= marker) activeId = section.id;
    });

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      activeId = navSections[navSections.length - 1]?.id || activeId;
    }

    navLinks.forEach((link) => {
      const active = link.dataset.nav === activeId;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  window.addEventListener('scroll', () => {
    if (!navTick) {
      navTick = true;
      window.requestAnimationFrame(updateNav);
    }
  }, { passive: true });

  updateNav();

  /* ---------------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------------- */

  const revealItems = [...document.querySelectorAll('.reveal')];

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });

    revealItems.forEach((item) => revealObserver.observe(item));

    // Safety net: never leave content invisible.
    window.setTimeout(() => {
      revealItems.forEach((item) => item.classList.add('is-visible'));
    }, 4000);
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  /* ---------------------------------------------------------------------
     Highlights carousel
     --------------------------------------------------------------------- */

  const track = document.getElementById('featuresTrack');
  const dotsContainer = document.getElementById('carouselDots');
  const prevButton = document.getElementById('carouselPrev');
  const nextButton = document.getElementById('carouselNext');
  const playbackToggle = document.getElementById('carouselToggle');

  if (track && dotsContainer) {
    const cards = [...track.querySelectorAll('.feature-card')];
    const slideTitles = ['Тишина', 'Обзор', 'Пространство', 'Возвращение'];
    const dots = [];
    let index = 0;
    let playing = !prefersReduced();
    let hovered = false;
    let focused = false;
    let inView = false;
    let timer = null;

    cards.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'playback__dot';
      dot.setAttribute('aria-label', `Слайд ${i + 1}: ${slideTitles[i] || ''}`);
      if (i === 0) {
        dot.classList.add('is-active');
        dot.setAttribute('aria-current', 'true');
      }
      dot.addEventListener('click', () => {
        goTo(i);
        pauseOnInteraction();
      });
      dotsContainer.appendChild(dot);
      dots.push(dot);
    });

    function metrics() {
      const styles = window.getComputedStyle(track);
      const gap = parseFloat(styles.columnGap || styles.gap) || 20;
      const width = cards[0]?.getBoundingClientRect().width || 1;
      return { step: width + gap, max: Math.max(0, track.scrollWidth - track.clientWidth) };
    }

    function scrollToIndex(i, behavior) {
      const { step, max } = metrics();
      const left = Math.min(i * step, max);
      track.scrollTo({ left, behavior: behavior === false ? 'auto' : (prefersReduced() ? 'auto' : 'smooth') });
    }

    function goTo(i) {
      index = (i + cards.length) % cards.length;
      scrollToIndex(index);
      setActiveDot(index);
    }

    function setActiveDot(i) {
      dots.forEach((dot, j) => {
        const active = j === i;
        dot.classList.toggle('is-active', active);
        if (active) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    }

    function setPlaying(next) {
      playing = next;
      if (playbackToggle) {
        playbackToggle.classList.toggle('is-paused', !playing);
        playbackToggle.setAttribute('aria-label', playing ? 'Остановить автопрокрутку' : 'Включить автопрокрутку');
      }
      schedule();
    }

    function schedule() {
      window.clearInterval(timer);
      timer = null;
      if (!playing || hovered || focused || !inView || prefersReduced()) return;
      timer = window.setInterval(() => {
        if (document.hidden) return;
        goTo(index + 1);
      }, 7000);
    }

    function pauseOnInteraction() {
      // A manual swipe or drag takes over playback.
      if (playing) setPlaying(false);
    }

    function syncFromScroll() {
      const { step } = metrics();
      const current = Math.round(track.scrollLeft / step);
      const clamped = Math.max(0, Math.min(cards.length - 1, current));
      if (clamped !== index) {
        index = clamped;
        setActiveDot(index);
      }
    }

    let scrollTick = false;
    track.addEventListener('scroll', () => {
      if (scrollTick) return;
      scrollTick = true;
      window.requestAnimationFrame(() => {
        scrollTick = false;
        syncFromScroll();
      });
    }, { passive: true });

    prevButton?.addEventListener('click', () => {
      goTo(index - 1);
      pauseOnInteraction();
    });
    nextButton?.addEventListener('click', () => {
      goTo(index + 1);
      pauseOnInteraction();
    });

    playbackToggle?.addEventListener('click', () => setPlaying(!playing));

    track.addEventListener('pointerenter', () => { hovered = true; schedule(); });
    track.addEventListener('pointerleave', () => { hovered = false; schedule(); });
    track.addEventListener('focusin', () => { focused = true; schedule(); });
    track.addEventListener('focusout', () => { focused = false; schedule(); });
    track.addEventListener('pointerdown', pauseOnInteraction);
    track.addEventListener('touchstart', pauseOnInteraction, { passive: true });

    document.addEventListener('visibilitychange', schedule);

    if ('IntersectionObserver' in window) {
      const carouselObserver = new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        schedule();
      }, { threshold: 0.2 });
      carouselObserver.observe(track);
    } else {
      inView = true;
      schedule();
    }

    setPlaying(playing);

    // Keep the active dot honest on resize.
    window.addEventListener('resize', () => {
      scrollToIndex(index, false);
      syncFromScroll();
    });
  }

  /* ---------------------------------------------------------------------
     Missions
     --------------------------------------------------------------------- */

  const missionData = {
    leo: {
      altitude: '400 км',
      duration: '3 дня',
      seats: '8 мест',
      price: 'от $450 000',
      label: 'LEO · 400 КМ',
      description: 'Три дня на низкой околоземной орбите. Полный оборот вокруг Земли каждые 90 минут — шестнадцать рассветов и закатов в сутки.'
    },
    lunar: {
      altitude: '384 400 км',
      duration: '6 дней',
      seats: '8 мест',
      price: 'от $1 200 000',
      label: 'LUNAR FLYBY · 384 400 КМ',
      description: 'Шесть дней и облёт Луны на расстоянии 120 километров от поверхности. Обратная сторона, которую не видно с Земли.'
    },
    mars: {
      altitude: '225 млн км',
      duration: '240 дней',
      seats: '6 мест',
      price: 'от $8 500 000',
      label: 'MARS TRANSIT · 2029',
      description: 'Длительный транзит к Марсу с экипажем из шести человек. Первая межпланетная миссия программы — 2029 год.'
    }
  };

  const missionTabs = [...document.querySelectorAll('.missiontab')];
  const missionReserve = document.getElementById('missionReserve');
  const orbitLabel = document.getElementById('orbitLabel');
  const orbitGroups = [...document.querySelectorAll('.orbit-group')];
  let activeMission = 'leo';

  function animateSwap(element, text) {
    element.textContent = text;
    if (prefersReduced() || !element.animate) return;
    element.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 320, easing: 'cubic-bezier(.16, 1, .3, 1)' }
    );
  }

  function setMission(key) {
    if (!missionData[key]) return;
    activeMission = key;
    const data = missionData[key];

    missionTabs.forEach((tab) => {
      const active = tab.dataset.mission === key;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', String(active));
    });

    document.querySelectorAll('[data-stat]').forEach((element) => {
      const field = element.dataset.stat;
      if (field === 'description') {
        animateSwap(element, data.description);
      } else if (data[field]) {
        animateSwap(element, data[field]);
      }
    });

    orbitGroups.forEach((group) => {
      group.classList.toggle('is-active', group.dataset.orbit === key);
    });

    if (orbitLabel) orbitLabel.textContent = data.label;
    if (missionReserve) missionReserve.dataset.reserve = key;
  }

  missionTabs.forEach((tab) => {
    tab.addEventListener('click', () => setMission(tab.dataset.mission));
  });

  setMission('leo');

  /* ---------------------------------------------------------------------
     Reservation dialog
     --------------------------------------------------------------------- */

  const dialog = document.getElementById('reserveDialog');
  const formView = document.getElementById('reserveFormView');
  const successView = document.getElementById('reserveSuccess');
  const reserveForm = document.getElementById('reserveForm');
  const totalOutput = document.getElementById('reserveTotal');
  const seatsOutput = document.getElementById('seatsValue');
  const seatsMinus = document.getElementById('seatsMinus');
  const seatsPlus = document.getElementById('seatsPlus');
  const launchWindow = document.getElementById('launchWindow');
  const reserveSummary = document.getElementById('reserveSummary');
  const reserveClose = document.getElementById('reserveClose');
  const reserveDone = document.getElementById('reserveDone');
  const prices = { leo: 450000, lunar: 1200000, mars: 8500000 };
  const labels = { leo: 'Орбита Земли', lunar: 'Облёт Луны', mars: 'Транзит к Марсу' };
  const maxSeats = 4;
  let seats = 1;

  function priceString(value) {
    return '$' + String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function selectedMission() {
    return reserveForm?.querySelector('input[name="mission"]:checked')?.value || 'leo';
  }

  function updateTotal() {
    const price = prices[selectedMission()] * seats;
    if (totalOutput) totalOutput.textContent = priceString(price);
    if (seatsOutput) seatsOutput.textContent = String(seats);
    if (seatsMinus) seatsMinus.disabled = seats <= 1;
    if (seatsPlus) seatsPlus.disabled = seats >= maxSeats;
  }

  function resetReserve() {
    if (!reserveForm) return;
    seats = 1;
    const leo = reserveForm.querySelector('input[value="leo"]');
    if (leo) leo.checked = true;
    if (launchWindow) launchWindow.selectedIndex = 0;
    if (formView) formView.hidden = false;
    if (successView) successView.hidden = true;
    updateTotal();
  }

  function openReserve(missionKey = 'leo') {
    if (!dialog) return;
    if (dialog.open) return;
    resetReserve();
    const radio = reserveForm?.querySelector(`input[name="mission"][value="${missionKey}"]`);
    if (radio) radio.checked = true;
    updateTotal();
    setMenu(false);
    setSearch(false);
    dialog.showModal();
    document.body.classList.add('is-modal');
  }

  document.querySelectorAll('[data-reserve]').forEach((button) => {
    button.addEventListener('click', () => {
      openReserve(button.dataset.reserve || 'leo');
    });
  });

  reserveForm?.addEventListener('change', (event) => {
    if (event.target.name === 'mission') updateTotal();
  });

  reserveForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!reserveSummary) return;
    const missionKey = selectedMission();
    const date = launchWindow?.value || 'Март 2027';
    const word = seats === 1 ? 'место' : (seats < 5 ? 'места' : 'мест');
    reserveSummary.textContent = `${labels[missionKey]} · ${date} · ${seats} ${word} · ${priceString(prices[missionKey] * seats)}. Мы свяжемся с вами в течение двух рабочих дней, чтобы подтвердить детали.`;
    if (formView) formView.hidden = true;
    if (successView) {
      successView.hidden = false;
      const title = successView.querySelector('h2');
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus({ preventScroll: true });
      }
    }
  });

  seatsMinus?.addEventListener('click', () => {
    seats = Math.max(1, seats - 1);
    updateTotal();
  });

  seatsPlus?.addEventListener('click', () => {
    seats = Math.min(maxSeats, seats + 1);
    updateTotal();
  });

  reserveClose?.addEventListener('click', () => dialog.close());
  reserveDone?.addEventListener('click', () => dialog.close());

  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog?.addEventListener('close', () => {
    document.body.classList.remove('is-modal');
    resetReserve();
  });

  updateTotal();

  /* ---------------------------------------------------------------------
     Anchor scrolling offset for the sticky product bar
     --------------------------------------------------------------------- */

  const anchorTargets = [...document.querySelectorAll('main section[id]')];
  anchorTargets.forEach((section) => {
    section.style.scrollMarginTop = '68px';
  });

  reducedMotion.addEventListener?.('change', () => {
    // Motion preferences changed mid-session; keep the carousel from
    // surprising anyone with automatic movement.
    if (prefersReduced()) {
      document.querySelectorAll('.hero__rocket, .callout').forEach((element) => {
        element.style.animation = 'none';
      });
    }
  });
})();
