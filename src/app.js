const { timezone, services } = JSON.parse(document.getElementById('services').textContent);

// Restaurant-local day (0 = Sunday) and hour. Falls back to the visitor's clock until a timezone is set.
const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-US', {
    timeZone: timezone || undefined, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(new Date()).map((p) => [p.type, p.value]),
);
const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const today = names.findIndex((n) => n.startsWith(parts.weekday));
const now = Number(parts.hour) + Number(parts.minute) / 60;

const clock = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

function nextService() {
  const open = services.find((s) => s.days.includes(today) && now >= s.from && now < s.to);
  if (open) return { day: today, open: true, text: `Now serving ${open.name.toLowerCase()} until ${clock(open.to)}.` };
  for (let ahead = 0; ahead < 8; ahead++) {
    const day = (today + ahead) % 7;
    const next = services.find((s) => s.days.includes(day) && (ahead > 0 || s.from > now));
    if (next) {
      const when = ahead === 0 ? 'today' : ahead === 1 ? 'tomorrow' : `on ${names[day]}`;
      return { day, text: `Next up: ${next.name.toLowerCase()} ${when} at ${clock(next.from)}.` };
    }
  }
}

const upcoming = nextService();
document.querySelectorAll('[data-status]').forEach((el) => {
  el.textContent = upcoming.text;
  el.classList.toggle('serving', Boolean(upcoming.open));
});

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Departure board: each dish name flips over letter by letter, then goes back to plain text.
let flipping = [];
function flip(panel) {
  flipping.forEach((done) => done());
  if (still) return;
  flipping = [...panel.querySelectorAll('.run')].flatMap((run) => [...run.querySelectorAll('[data-flip]')].map((el, row) => {
    const text = el.textContent;
    const letters = [];
    el.replaceChildren(...text.split(/( )/).map((word) => {
      if (word === ' ') return ' ';
      const flap = document.createElement('span');
      flap.className = 'flap';
      flap.append(...[...word].map((c) => {
        const letter = document.createElement('i');
        letter.textContent = c;
        letters.push(letter);
        return letter;
      }));
      return flap;
    }));
    const runs = letters.map((letter, i) => letter.animate(
      [{ transform: 'rotateX(90deg)', color: '#ffc61a' }, { transform: 'rotateX(-25deg)', color: '#ffc61a', offset: 0.7 }, { transform: 'none' }],
      { duration: 320, delay: row * 55 + i * 16, easing: 'ease-out', fill: 'backwards' },
    ));
    const done = () => { runs.forEach((a) => a.cancel()); el.textContent = text; };
    runs.at(-1).onfinish = done;
    return done;
  }));
}

// Weekly menu: every day is visible without JS; with it, show one day at a time.
document.querySelectorAll('[data-week]').forEach((week) => {
  const list = week.querySelector('[role=tablist]');
  const tabs = [...list.children];
  const panels = [...week.querySelectorAll('.panel')];
  const show = (day) => {
    const next = panels.find((p) => Number(p.dataset.day) === day);
    const fresh = next.hidden;
    tabs.forEach((t) => {
      const on = Number(t.dataset.day) === day;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => { p.hidden = p !== next; });
    if (fresh) flip(next);
  };
  panels.forEach((p) => p.setAttribute('role', 'tabpanel'));
  list.hidden = false;
  week.classList.add('live');
  list.addEventListener('click', (e) => {
    const tab = e.target.closest('[role=tab]');
    if (tab) show(Number(tab.dataset.day));
  });
  list.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const tab = tabs.at(to % tabs.length);
    show(Number(tab.dataset.day));
    tab.focus();
  });
  show(upcoming.day);
  // First flip when the board scrolls into view.
  new IntersectionObserver((entries, seen) => {
    if (!entries[0].isIntersecting) return;
    seen.disconnect();
    flip(panels.find((p) => !p.hidden));
  }, { rootMargin: '0px 0px -25% 0px' }).observe(list);
});

const video = document.querySelector('.hero video');
if (video && still) {
  video.autoplay = false;
  video.pause();
}

// Home header is see-through over the video, solid once the page is scrolled.
const header = document.querySelector('.home .top');
if (header) {
  const update = () => header.classList.toggle('solid', scrollY > 8);
  addEventListener('scroll', update, { passive: true });
  update();
}
