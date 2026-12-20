// Typed words (the trades in "Gemaakt voor vakmensen zoals …", the share band, feature titles): the word on screen is
// selected, as if by a cursor, and the next one is typed over it. The line is never empty and never rests on half
// a word; its slot is as wide as the longest word, so nothing moves, and screen readers get the full sentence.
const TYPED = { SELECT: 500, TYPE: 55 };
const typedWait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function typeOver(el, text){
  el.classList.add('is-selected');
  await typedWait(TYPED.SELECT);
  el.classList.remove('is-selected', 'is-struck');
  el.classList.add('is-typing');
  const chars = Array.from(text);
  for (let i = 1; i <= chars.length; i++) { el.textContent = chars.slice(0, i).join(''); await typedWait(TYPED.TYPE); }
  el.classList.remove('is-typing');
}
// Resolves once the element is on screen and the tab is visible, so nothing types where nobody looks
function whenShown(el){
  let visible = false;
  new IntersectionObserver((entries) => { visible = entries.some((entry) => entry.isIntersecting); }).observe(el);
  return () => new Promise((resolve) => {
    if (visible && !document.hidden) return resolve();
    const check = setInterval(() => { if (visible && !document.hidden) { clearInterval(check); resolve(); } }, 300);
  });
}

// Hero: one example offer per trade. It stands still on the first until the visitor picks another trade.
(function(){
  function setupHeroMocks(){
    const tabs = Array.from(document.querySelectorAll('[data-hero-tab]'));
    const mocks = Array.from(document.querySelectorAll('[data-hero-mock]'));
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      mocks.forEach((mock) => { mock.hidden = mock.dataset.heroMock !== tab.dataset.heroTab; });
      tabs.forEach((other) => other.setAttribute('aria-pressed', String(other === tab)));
    }));
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupHeroMocks);
  } else {
    setupHeroMocks();
  }
})();

// Navigation: on the home page the link of the section you are reading lights up as you scroll. A link
// covers the sections up to the next link's, so the FAQ and the closing belong to Prices.
// Other pages (the blog) get their current link from the template. A tap in the mobile menu closes it.
(function(){
  const GROUPS = [
    ['home', ['hero-section', 'steps-section', 'app-band', 'process-section', 'maker-section', 'suitable-for-section']],
    ['pricing', ['pricing-section', 'faq-section', 'share-section', 'footer-cta']],
  ];

  function setupNavigation(){
    const links = Array.from(document.querySelectorAll('[data-nav]'));
    const menu = document.getElementById('mobile-menu');
    links.forEach((link) => link.addEventListener('click', () => {
      if (menu && menu.open) menu.close();
    }));

    const sections = [];
    GROUPS.forEach(([key, ids]) => ids.forEach((id) => {
      const element = document.getElementById(id);
      if (element) sections.push({ key, element });
    }));
    if (!sections.some((section) => section.key !== 'home')) return;

    let current = null;
    function mark(key){
      if (key === current) return;
      current = key;
      links.forEach((link) => {
        if (link.dataset.nav === key) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    // The section whose top passed a line a third down the screen; at the very bottom, the last one
    function update(){
      const line = window.innerHeight / 3;
      let key = sections[0].key;
      for (const section of sections) {
        if (section.element.getBoundingClientRect().top <= line) key = section.key;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        key = sections[sections.length - 1].key;
      }
      mark(key);
    }

    let queued = false;
    window.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupNavigation);
  } else {
    setupNavigation();
  }
})();

// Mobile menu: a native <dialog>. Buttons with command/commandfor open and close it; browsers that know
// those attributes do it themselves, the others get this click handler. A tap beside the panel closes it.
(function(){
  function setupDialogs(){
    const nativeCommands = 'command' in HTMLButtonElement.prototype;
    document.querySelectorAll('button[commandfor]').forEach((button) => {
      if (nativeCommands) return;
      button.addEventListener('click', () => {
        const dialog = document.getElementById(button.getAttribute('commandfor'));
        if (!dialog) return;
        if (button.getAttribute('command') === 'show-modal') dialog.showModal();
        else if (button.getAttribute('command') === 'close') dialog.close();
      });
    });
    // A dialog without its own backdrop element closes on a click outside its box (the click lands on the dialog itself)
    document.querySelectorAll('dialog:not(:has([data-dialog-backdrop]))').forEach((dialog) => {
      dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    });
    // Lightbox: a screenshot in the features section opens full size in the one #lightbox dialog, with its
    // alt text as the caption. The image is cleared on close, so the next one does not flash the previous.
    const lightbox = document.getElementById('lightbox');
    if (lightbox) {
      const image = lightbox.querySelector('[data-lightbox-image]');
      const caption = lightbox.querySelector('[data-lightbox-caption]');
      document.querySelectorAll('[data-lightbox-src]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
          const dark = document.documentElement.classList.contains('dark') && trigger.dataset.lightboxSrcDark;
          image.src = dark || trigger.dataset.lightboxSrc;
          // The switch under the image, for a screen that has both prints
          const modes = lightbox.querySelector('[data-lightbox-modes]');
          if (modes) {
            modes.hidden = !trigger.dataset.lightboxSrcDark;
            lightbox.dataset.srcLight = trigger.dataset.lightboxSrc;
            lightbox.dataset.srcDark = trigger.dataset.lightboxSrcDark || '';
            modes.querySelectorAll('[data-lightbox-mode]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.lightboxMode === 'dark') === Boolean(dark))));
          }
          image.alt = trigger.dataset.lightboxAlt || '';
          caption.textContent = trigger.dataset.lightboxAlt || '';
          lightbox.showModal();
        });
      });
      // On a phone a screenshot fitted to the screen is too small to read: show it at the size it was taken (the files
      // are made at twice that) in a box you swipe through, capped so a very wide one stays manageable.
      const scroller = lightbox.querySelector('[data-lightbox-scroll]');
      const swipe = lightbox.querySelector('[data-lightbox-swipe]');
      const phone = window.matchMedia('(max-width: 39.99rem)');
      image.addEventListener('load', () => {
        const wide = phone.matches && image.naturalWidth / 2 > scroller.clientWidth;
        image.style.width = wide ? `${Math.min(image.naturalWidth / 2, 1000)}px` : '';
        image.style.maxWidth = wide ? 'none' : '';
        image.style.maxHeight = wide ? 'none' : '';
        scroller.scrollTo(0, 0);
        swipe.hidden = !wide;
      });
      lightbox.addEventListener('close', () => { image.removeAttribute('src'); image.alt = ''; swipe.hidden = true; });
      lightbox.querySelectorAll('[data-lightbox-mode]').forEach((button) => button.addEventListener('click', () => {
        const dark = button.dataset.lightboxMode === 'dark';
        image.src = dark ? lightbox.dataset.srcDark : lightbox.dataset.srcLight;
        lightbox.querySelectorAll('[data-lightbox-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      }));
    }
    // A mailto link does nothing without a mail app, and a page cannot ask whether there is one. When a mail app opens,
    // this window loses focus; if it still has it after a moment, say so and point at copying or Gmail.
    document.querySelectorAll('[data-mail-app]').forEach((link) => {
      const hint = link.closest('dialog')?.querySelector('[data-no-mail-app]');
      if (!hint) return;
      link.addEventListener('click', () => {
        let left = false;
        const onBlur = () => { left = true; };
        window.addEventListener('blur', onBlur, { once: true });
        setTimeout(() => {
          window.removeEventListener('blur', onBlur);
          if (!left && document.hasFocus()) hint.hidden = false;
        }, 1500);
      });
    });
    // Copy buttons: the text to the clipboard, and a moment of "copied" on the button
    document.querySelectorAll('[data-copy]').forEach((button) => {
      button.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(button.dataset.copy); } catch (error) { return; }
        // An icon button shows its "copied" label next to the icon; a text button swaps its text
        const note = button.querySelector('.share-copied');
        if (note) {
          note.hidden = false;
          setTimeout(() => { note.hidden = true; }, 2000);
          return;
        }
        const label = button.textContent;
        button.textContent = button.dataset.copied || label;
        setTimeout(() => { button.textContent = label; }, 2000);
      });
    });
    document.querySelectorAll('[data-dialog-backdrop]').forEach((backdrop) => {
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) backdrop.closest('dialog')?.close();
      });
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupDialogs);
  } else {
    setupDialogs();
  }
})();

// Share: on phones (and browsers with a share sheet) one "Share…" button opens the device's own sheet, with all
// the apps the visitor has; the network buttons stay for everyone else.
(function(){
  function setupShare(){
    if (typeof navigator.share !== 'function') return;
    document.querySelectorAll('[data-share-native]').forEach((button) => {
      const box = button.closest('[data-share-url]');
      if (!box) return;
      button.hidden = false;
      button.addEventListener('click', () => {
        navigator.share({ title: document.title, text: box.dataset.shareText, url: box.dataset.shareUrl + '?utm_source=native&utm_medium=share' })
          .catch(() => {});
      });
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupShare);
  } else {
    setupShare();
  }
})();

// Share band: "Ken je een ondernemer die …" shows a phrase, crosses it out and types the next one over it; the last
// one (with a wink) stays a while longer before it starts over. With reduced motion the last phrase stays.
(function(){
  const READ = 1800, STRUCK = 900, LAST = 3600;
  function setupStrikeTyping(){
    const el = document.querySelector('[data-strike-phrases]');
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let phrases;
    try { phrases = JSON.parse(el.dataset.strikePhrases); } catch (error) { return; }
    if (!Array.isArray(phrases) || phrases.length < 2) return;
    const shown = whenShown(el);
    async function run(){
      for (let i = phrases.length - 1; ; i = (i + 1) % phrases.length) {
        await shown();
        if (i === phrases.length - 1) {
          await typedWait(LAST);
        } else {
          await typedWait(READ);
          el.classList.add('is-struck');
          await typedWait(STRUCK);
        }
        await typeOver(el, phrases[(i + 1) % phrases.length]);
      }
    }
    run();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupStrikeTyping);
  } else {
    setupStrikeTyping();
  }
})();

// Words in turn: the trades on the home page, and feature titles ("Kijk bij de klant met een vaste opnamelijst").
// Each word is left to read, then the next is typed over it; only while it is on screen. With reduced motion, or
// without JavaScript, the first word stays as the page shows it.
(function(){
  const READ = 2200;
  function setupWordTyping(){
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('[data-type-words]').forEach((el) => {
      let words;
      try { words = JSON.parse(el.dataset.typeWords); } catch (error) { return; }
      if (!Array.isArray(words) || words.length < 2) return;
      const shown = whenShown(el);
      (async function run(){
        for (let i = 1; ; i = (i + 1) % words.length) {
          await shown();
          await typedWait(READ);
          await typeOver(el, words[i]);
        }
      })();
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupWordTyping);
  } else {
    setupWordTyping();
  }
})();

// Referrals and where visitors come from. A referral code (?ref=K7M2Q) is kept for 30 days; the first source
// (utm_source, else the site that linked here) is kept for good, first touch wins. Both go along on every sign-up
// link, so the new company knows who sent it (half price for its first month) and how it found OfferDesk.
(function(){
  const REF = 'od-ref', SOURCE = 'od-source', REF_DAYS = 30;
  function read(key){
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value && (!value.until || value.until > Date.now()) ? value : null;
    } catch (error) { return null; }
  }
  function write(key, value){ try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* private mode */ } }
  function setupReferral(){
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || '').trim().toUpperCase();
    if (/^[A-Z0-9]{4,16}$/.test(ref)) write(REF, { value: ref, until: Date.now() + REF_DAYS * 864e5 });
    if (!read(SOURCE)) {
      let source = params.get('utm_source');
      if (!source && document.referrer) {
        try {
          const host = new URL(document.referrer).hostname.replace(/^www\./, '');
          if (host && host !== window.location.hostname) source = host;
        } catch (error) { /* no usable referrer */ }
      }
      if (source) write(SOURCE, { value: source.trim().toLowerCase().slice(0, 64) });
    }
    const referral = read(REF);
    const first = read(SOURCE);
    document.querySelectorAll('a[href^="https://app.offerdesk.nl/sign-up"]').forEach((link) => {
      const url = new URL(link.href);
      if (referral) url.searchParams.set('ref', referral.value);
      if (first) url.searchParams.set('source', first.value);
      link.href = url.toString();
    });
    if (referral) document.querySelectorAll('[data-referral-banner]').forEach((banner) => { banner.hidden = false; });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupReferral);
  } else {
    setupReferral();
  }
})();

// Light or dark: the toggle in the navigation flips the class on <html> and remembers the choice in localStorage
// ("theme"); the layout's head applies that choice before the first paint. Without a choice the page follows the
// system setting, and keeps following it when that changes.
(function(){
  function setupTheme(){
    const root = document.documentElement;
    const toggles = document.querySelectorAll('.theme-toggle');
    if (!toggles.length) return;
    const label = () => {
      const dark = root.classList.contains('dark');
      toggles.forEach((button) => {
        const text = dark ? button.dataset.labelLight : button.dataset.labelDark;
        button.setAttribute('aria-label', text);
        button.setAttribute('title', text);
        button.setAttribute('aria-pressed', String(dark));
        const visible = button.querySelector('[data-theme-label]');
        if (visible) visible.textContent = text;
      });
    };
    // The screenshots on the page follow the mode: each img[data-src-dark] swaps between its two sources
    const syncImages = () => {
      const dark = root.classList.contains('dark');
      document.querySelectorAll('img[data-src-dark]').forEach((img) => {
        if (!img.dataset.srcLight) { img.dataset.srcLight = img.getAttribute('src'); img.dataset.srcsetLight = img.getAttribute('srcset') || ''; }
        const wanted = dark ? img.dataset.srcDark : img.dataset.srcLight;
        const wantedSet = dark ? (img.dataset.srcsetDark || '') : img.dataset.srcsetLight;
        if (img.getAttribute('src') !== wanted) {
          if (wantedSet) img.setAttribute('srcset', wantedSet); else img.removeAttribute('srcset');
          img.setAttribute('src', wanted);
        }
      });
    };
    syncImages();
    toggles.forEach((button) => button.addEventListener('click', () => {
      const dark = root.classList.toggle('dark');
      syncImages();
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (error) { /* private mode: the choice lasts this page */ }
      label();
    }));
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    system.addEventListener('change', (event) => {
      let choice = null;
      try { choice = localStorage.getItem('theme'); } catch (error) { /* then follow the system */ }
      if (choice) return;
      root.classList.toggle('dark', event.matches);
      syncImages();
      label();
    });
    label();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupTheme);
  else setupTheme();
})();

// Signed in to the app: the app sets the cookie "offerdesk-signed-in" on the parent domain while someone is signed
// in there, and clears it at sign-out. With it, the menu offers the app instead of signing in or up.
(function(){
  function setupSignedIn(){
    const signedIn = /(?:^|;\s*)offerdesk-signed-in=1(?:;|$)/.test(document.cookie);
    if (!signedIn) return;
    document.querySelectorAll('[data-when-signed-out]').forEach((el) => { el.hidden = true; });
    document.querySelectorAll('[data-when-signed-in]').forEach((el) => { el.hidden = false; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupSignedIn);
  else setupSignedIn();
})();
