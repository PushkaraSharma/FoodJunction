// Builds the static site into dist/. No dependencies.
//   node build.mjs             draft: missing client details show as dashed labels, search engines blocked
//   node build.mjs --base=/X    same, for hosting under a sub-folder such as GitHub Pages
//   node build.mjs --release   refuses to build while required details are missing
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { dirname } from 'node:path';

const release = process.argv.includes('--release');
const base = process.argv.find((v) => v.startsWith('--base='))?.slice(7) ?? '';
const site = JSON.parse(readFileSync('data/site.json', 'utf8'));
const menu = JSON.parse(readFileSync('data/menu.json', 'utf8'));

const missing = new Set();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Escaped value, or a visible "to be added" label while the client's detail is missing. */
const need = (value, label) => {
  if (value) return esc(value);
  missing.add(label);
  return `<span class="todo">${esc(label)} to be added</span>`;
};

const url = (u, label) => {
  if (!u) return missing.add(label), '';
  if (!/^https:\/\//.test(u)) throw new Error(`${label} must start with https:// (got "${u}")`);
  return u;
};

const clock = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const span = (s) => ((s.from < 12) === (s.to < 12) ? `${s.from % 12 || 12} – ${clock(s.to)}` : `${clock(s.from)} – ${clock(s.to)}`).replaceAll(' ', '\u00a0');
const service = (name) => menu.services.find((s) => s.name === name);
const [breakfast, lunch, dinner, biryaniDay] = ['Breakfast', 'Lunch', 'Dinner', 'Biryani'].map(service);

const { buffet, biryani, lassi, dishes } = menu;
const mark = (veg) => `<span class="mark ${veg ? 'veg' : 'nonveg'}" role="img" aria-label="${veg ? 'Vegetarian' : 'Non-vegetarian'}"></span>`;
const dishRow = (id) => {
  const d = dishes[id];
  return `<li>${mark(d.veg)}<span><span data-flip>${esc(d.name)}</span>${d.gloss ? ` <small>${esc(d.gloss)}</small>` : ''}</span></li>`;
};
const img = (name, alt, { cls = '', eager = false, sizes = '(max-width: 760px) 100vw, 50vw' } = {}) =>
  `<img src="/img/${name}.webp" srcset="/img/${name}-sm.webp 560w, /img/${name}.webp 1200w" sizes="${sizes}" width="1200" height="900" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}${eager ? '' : ' loading="lazy"'}>`;

const a = site.address;
const fullAddress = a.street && a.city && a.state && a.zip ? `${a.street}, ${a.city}, ${a.state} ${a.zip}` : '';
const phoneLink = site.phone
  ? `<a href="tel:${esc(site.phone.replace(/[^+\d]/g, ''))}">${esc(site.phone)}</a>`
  : need('', 'Phone number');
if (!site.timezone) missing.add('Timezone, e.g. America/New_York');
const mapsUrl = url(site.mapsUrl, 'Google Maps link');
const origin = url(site.domain, 'Website domain').replace(/\/$/, '');

/* ---------- shell ---------- */
const hat = `<svg viewBox="0 0 48 44" width="40" height="37" aria-hidden="true"><path d="M13 30C6 29 3 24 4 18.500 5 13 10 10.500 14.500 11.500 16.500 6 21 3 26 4c4.500.8 7 3.800 8 7.500C39 10.500 44 14 44 19.500S40 29 35 30v7H13z" fill="#fff" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round"/><path d="M20 30v-6M28 30v-6" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/><path d="M9 41c9-3 21-3 30 0" fill="none" stroke="#c4161c" stroke-width="3.600" stroke-linecap="round"/></svg>`;
const wordmark = `<a class="wordmark" href="/" aria-label="Food Junction Indian Cuisine, home">${hat}<span><b>${esc(site.name)}</b><i>${esc(site.cuisine)}</i></span></a>`;
const nav = [['/menu/', 'Menu'], ['/#biryani', 'Biryani Day'], ['/faq/', 'FAQ & hours']];

const hours = `<dl class="hours">
  <div><dt>Breakfast</dt><dd>Mon to Fri, ${span(breakfast)}</dd></div>
  <div><dt>Lunch</dt><dd>Mon to Fri, ${span(lunch)}</dd></div>
  <div><dt>Dinner</dt><dd>Mon to Fri, ${span(dinner)}</dd></div>
  <div><dt>Biryani Day</dt><dd>Saturday, ${span(biryaniDay)}</dd></div>
</dl>`;

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Restaurant',
  name: `${site.name} ${site.cuisine}`,
  servesCuisine: 'Indian',
  description: 'Authentic Indian food for pickup and delivery.',
  ...(origin && { url: origin, menu: `${origin}/menu/`, image: `${origin}/img/biryani.webp` }),
  ...(site.phone && { telephone: site.phone }),
  ...(fullAddress && {
    address: { '@type': 'PostalAddress', streetAddress: a.street, addressLocality: a.city, addressRegion: a.state, postalCode: a.zip, addressCountry: 'US' },
  }),
  openingHoursSpecification: menu.services.map((s) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: s.days.map((d) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d]),
    opens: `${String(s.from).padStart(2, '0')}:00`,
    closes: `${String(s.to).padStart(2, '0')}:00`,
  })),
};
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const page = ({ path, title, description, body, bodyClass = '' }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${release ? '' : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="#ffc61a">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${origin ? `<link rel="canonical" href="${origin}${path}"><meta property="og:url" content="${origin}${path}"><meta property="og:image" content="${origin}/img/biryani.webp">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/yatra.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${safeJson(jsonLd)}</script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  ${wordmark}
  <nav aria-label="Main">${nav.map(([h, t]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</nav>
  <a class="btn red" href="/order/">Order now</a>
</header>
<main id="main">
${body}
</main>
<footer>
  <div class="wrap foot">
    <div>${wordmark}<p>${esc(site.tagline)}.</p><p>Pickup and delivery only.</p></div>
    <div><h2>Hours</h2>${hours}</div>
    <div><h2>Find us</h2>
      <address>
        <p>${mapsUrl && fullAddress ? `<a href="${esc(mapsUrl)}">${esc(fullAddress)}</a>` : need(fullAddress, 'Address')}</p>
        <p>${phoneLink}</p>
        ${site.email ? `<p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ''}
      </address>
      <p class="social">${Object.entries(site.social).filter(([, u]) => u).map(([n, u]) => `<a href="${esc(url(u, n))}">${esc(n)}</a>`).join(' ')}</p>
    </div>
  </div>
</footer>
<a class="btn red orderbar" href="/order/">Order now</a>
<script type="application/json" id="services">${safeJson({ timezone: site.timezone, services: menu.services })}</script>
<script src="/app.js" defer></script>
</body>
</html>`;

/* ---------- shared pieces ---------- */
const board = (level, english, hindi) => `<div class="board"><${level}>${esc(english)}</${level}><p lang="hi">${hindi}</p></div>`;

const dayPanel = (d) => `<section class="panel" id="day-${d.day}" data-day="${d.day}" aria-labelledby="tab-${d.day}">
  <h3 class="panel-day">${d.name}</h3>
  <figure>${img(d.special, dishes[d.special].name, { sizes: '(max-width: 900px) 100vw, 30vw' })}<figcaption>${d.name} only: ${esc(dishes[d.special].name)}</figcaption></figure>
  <div class="run"><h4>Lunch <span>${span(lunch)}</span></h4><ul>${[...buffet.lunch, d.special].map(dishRow).join('')}</ul></div>
  <div class="run"><h4>Dinner <span>${span(dinner)}</span></h4><ul>${[...buffet.dinner, d.special].map(dishRow).join('')}</ul></div>
  <p class="every"><b>With every meal:</b> ${buffet.included.join(', ').toLowerCase()}, and ${d.dessert.toLowerCase()}.</p>
</section>`;

const saturdayPanel = `<section class="panel" id="day-6" data-day="6" aria-labelledby="tab-6">
  <h3 class="panel-day">Saturday</h3>
  <figure>${img('goat-biryani', 'A bowl of biryani with meat on the bone', { sizes: '(max-width: 900px) 100vw, 30vw' })}<figcaption>Saturday is Biryani Day</figcaption></figure>
  <div class="run"><h4>Biryani <span>${span(biryaniDay)}</span></h4><ul>${biryani.items.map((i) => `<li>${mark(i.veg)}<span data-flip>${esc(i.name)}</span></li>`).join('')}</ul></div>
  <div class="run"><h4>Comes with</h4><ul class="plain">${biryani.with.map((i) => `<li>${i}</li>`).join('')}</ul></div>
</section>`;

const weekBoard = `<div class="week" data-week>
  <div class="tabs" role="tablist" aria-label="Day of the week" hidden>${[...buffet.days, { day: 6, name: 'Saturday' }].map((d) => `<button role="tab" id="tab-${d.day}" aria-controls="day-${d.day}" data-day="${d.day}"><span class="full">${d.name}</span><span class="short" aria-hidden="true">${d.name.slice(0, 3)}</span></button>`).join('')}</div>
  ${buffet.days.map(dayPanel).join('')}${saturdayPanel}
</div>`;

const key = `<p class="key">${mark(true)} Vegetarian ${mark(false)} Non-vegetarian</p>`;

const priceList = (items) => `<ul class="prices">${items.map(([n, p]) => `<li><span>${esc(n)}</span><b>$${p}</b></li>`).join('')}</ul>`;

/* ---------- pages ---------- */
const regular = (id, cls = '') => `<li class="${cls}">${img(id, dishes[id].name, { sizes: cls ? '(max-width: 760px) 100vw, 55vw' : '(max-width: 760px) 50vw, 28vw' })}<h3>${mark(dishes[id].veg)} ${esc(dishes[id].name)}</h3><p>${esc(dishes[id].text)}</p></li>`;

const home = page({
  path: '/',
  title: `${site.name} | Authentic Indian Food, Pickup & Delivery${a.city ? ` in ${a.city}, ${a.state}` : ''}`,
  description: `Butter chicken, curries, biryani and fresh naan for pickup or delivery. Weekday lunch and dinner $${buffet.price}, Biryani Day every Saturday, breakfast from 5 AM.`,
  bodyClass: 'home',
  body: `
<section class="hero">
  <video autoplay muted loop playsinline poster="/img/biryani-hero.webp" aria-hidden="true" tabindex="-1"><source src="/video/biryani.mp4" type="video/mp4"></video>
  <div class="sign">
    <div class="board">
      <h1>Authentic Indian food, ready to go</h1>
      <p lang="hi">असली देसी स्वाद</p>
    </div>
    <div class="under">
      <p data-status>Breakfast, lunch and dinner on weekdays. Biryani on Saturday.</p>
      <div class="actions"><a class="btn red" href="/order/">Order now</a><a class="btn line" href="#week">See today's menu</a></div>
    </div>
  </div>
</section>

<section class="timetable" id="week">
  <div class="wrap">
    <div class="split-head"><h2>What's cooking this week</h2><p>One price, <b>$${buffet.price} per person</b>, packed to go. The curries stay all week and one dish changes every day.</p></div>
    ${weekBoard}
    <div class="after">${key}<a class="btn yellow" href="/order/">Order this meal</a></div>
  </div>
</section>

<section class="regulars wrap">
  <h2>On the menu every weekday</h2>
  <ul class="dishes">
    ${regular('butter-chicken', 'big')}${regular('chana-masala')}${regular('dal-makhani')}${regular('chicken-curry')}${regular('shrimp-curry')}
  </ul>
</section>

<section class="biryani" id="biryani">
  ${img('biryani', 'Biryani with long-grain rice, mint and lime', { sizes: '100vw' })}
  <div class="wrap">
    <div class="sign">
      ${board('h2', 'Saturday is Biryani Day', 'शनिवार बिरयानी')}
      <div class="under">
        <p>Chicken, goat or vegetable, with salad, raita, pickle and papad. <b>$${biryani.price} per person</b>, ${span(biryaniDay)}.</p>
        <div class="actions"><a class="btn red" href="/order/">Order biryani</a></div>
      </div>
    </div>
  </div>
</section>

<section class="morning wrap">
  <div class="morning-text">
    <h2>Breakfast from 5 AM</h2>
    <p>Egg wraps, cheese buns and pancakes for the early shift. Monday to Friday, until 11 AM.</p>
    ${priceList([['Egg wraps', '6.99'], ['Cheese buns, from', '4.99'], ['Half fried egg toast', '4.99'], ['Pancakes, from', '2.99']])}
    <a class="more" href="/menu/#breakfast">Full breakfast menu</a>
  </div>
  <div class="morning-pics">${img('egg-wrap', 'Egg wrap cut in half')}${img('pancake-blueberry', 'Stack of pancakes with blueberries')}${img('egg-bun', 'Toasted bun with egg')}</div>
</section>

<section class="go">
  <div class="wrap">
    <h2>We cook it. You eat it wherever you like.</h2>
    <div class="go-ways">
      <div><h3>Pickup</h3><p>Order and pay online, then collect it hot from our counter.</p><a class="btn ink" href="/order/#pickup">Order for pickup</a></div>
      <div><h3>Delivery</h3><p>Order through your usual delivery app and a driver brings it to you.</p><a class="btn ink" href="/order/#delivery">Order for delivery</a></div>
    </div>
  </div>
</section>`,
});

const menuPage = page({
  path: '/menu/',
  title: `Menu & Prices | ${site.name} ${site.cuisine}`,
  description: `Full Food Junction menu: weekday lunch and dinner at $${buffet.price}, Saturday biryani, breakfast wraps, buns and pancakes, and lassi.`,
  body: `
<section class="page-head"><div class="wrap">${board('h1', 'Menu', 'मेन्यू')}
  <nav class="jump" aria-label="Menu sections"><a href="#week">Lunch and dinner</a><a href="#biryani">Saturday biryani</a><a href="#breakfast">Breakfast</a><a href="#lassi">Lassi</a></nav></div></section>

<section class="timetable" id="week"><div class="wrap">
  <div class="split-head"><h2>Weekday lunch and dinner</h2><p><b>$${buffet.price} per person</b>, packed to go. Lunch ${span(lunch)}, dinner ${span(dinner)}.</p></div>
  ${weekBoard}
  <div class="after">${key}<a class="btn yellow" href="/order/">Order now</a></div>
</div></section>

<section class="wrap duo" id="biryani">
  ${img('veg-biryani', 'Vegetable biryani in a serving bowl')}
  <div><h2>Saturday biryani</h2><p><b>$${biryani.price} per person</b>, Saturday ${span(biryaniDay)}.</p>
  <ul class="ticks">${biryani.items.map((i) => `<li>${mark(i.veg)}<span>${esc(i.name)}</span></li>`).join('')}</ul>
  <p>Comes with ${biryani.with.slice(0, -1).join(', ').toLowerCase()} and ${biryani.with.at(-1).toLowerCase()}.</p></div>
</section>

<section class="breakfast" id="breakfast"><div class="wrap">
  <div class="split-head"><h2>Breakfast</h2><p>Monday to Friday, ${span(breakfast)}.</p></div>
  <div class="bf">${menu.breakfast.map((g) => `<div>${img(g.img, g.name, { sizes: '(max-width: 760px) 100vw, 25vw' })}<h3>${esc(g.name)}</h3>${g.note ? `<p>${esc(g.note)}</p>` : ''}${priceList(g.items)}</div>`).join('')}</div>
</div></section>

<section class="wrap duo flip" id="lassi">
  ${img('mango-lassi', 'Glass of mango lassi beside a cut mango')}
  <div><h2>Lassi</h2><p>Chilled yogurt drink, <b>$${lassi.price} each</b>.</p><ul class="ticks plain">${lassi.items.map((i) => `<li>${i} lassi</li>`).join('')}</ul><a class="btn red" href="/order/">Order now</a></div>
</section>`,
});

const pickupUrl = url(site.ordering.pickup.url, 'Pickup ordering link');
const deliveryLinks = site.ordering.delivery.filter((d) => d.url);
if (!deliveryLinks.length) missing.add('At least one delivery link (DoorDash, Uber Eats or Grubhub)');

const orderPage = page({
  path: '/order/',
  title: `Order Online | Pickup & Delivery | ${site.name}`,
  description: 'Order Food Junction online for pickup, or get it delivered through your favorite delivery app.',
  bodyClass: 'ordering',
  body: `
<section class="page-head"><div class="wrap">${board('h1', 'Order now', 'ऑर्डर करें')}<p data-status>Breakfast, lunch and dinner on weekdays. Biryani on Saturday.</p></div></section>
<section class="wrap ways">
  <div class="way pickup" id="pickup"><h2>Pickup</h2><p>Order straight from our kitchen and collect it at the counter.</p>
    ${pickupUrl ? `<a class="btn red" href="${esc(pickupUrl)}">Start pickup order</a>` : need('', 'Pickup ordering link')}
    <p class="where">${need(fullAddress, 'Address')}</p></div>
  <div class="way" id="delivery"><h2>Delivery</h2><p>Choose the app you already use.</p>
    <ul class="apps">${(release ? deliveryLinks : site.ordering.delivery).map((d) => `<li>${d.url ? `<a href="${esc(url(d.url, d.name))}">${esc(d.name)}</a>` : `<span class="off">${esc(d.name)} <span class="todo">link to be added</span></span>`}</li>`).join('')}</ul></div>
</section>
<section class="wrap note"><h2>Rather call?</h2><p>${phoneLink}</p><p>If you have a food allergy, please call before you order.</p></section>`,
});

const faqs = [
  ['Can I eat at the restaurant?', 'No. We are pickup and delivery only, so everything is packed to go.'],
  ['How do I order?', 'Tap <a href="/order/">Order now</a> and choose pickup or delivery.'],
  [`What do I get for $${buffet.price}?`, `Weekday lunch and dinner are priced per person. The day's dishes are on the <a href="/menu/#week">weekly menu</a>, and every meal includes ${buffet.included.slice(0, -1).join(', ').toLowerCase()} and ${buffet.included.at(-1).toLowerCase()}, with dessert.`],
  ['Do you have vegetarian food?', `Yes. Every weekday menu has vegetarian dishes, marked with a green dot, and Saturday has vegetable biryani.`],
  ['Do you serve beef or pork?', 'The breakfast menu has bacon, beef and chorizo options. The lunch, dinner and biryani menus have chicken, goat, shrimp and vegetarian dishes.'],
  ['When is biryani available?', `Every Saturday, ${span(biryaniDay)}.`],
  ['I have a food allergy. What should I do?', 'Please call us before ordering so we can tell you what is in each dish.'],
];
const faqPage = page({
  path: '/faq/',
  title: `FAQ, Hours & Location | ${site.name}`,
  description: 'Opening hours, location and answers to common questions about ordering from Food Junction.',
  body: `
<section class="page-head"><div class="wrap">${board('h1', 'Questions and hours', 'पूछताछ')}</div></section>
<section class="wrap faq">
  <div>${faqs.map(([q, ans]) => `<details><summary>${esc(q)}</summary><p>${ans}</p></details>`).join('')}</div>
  <aside><h2>Hours</h2>${hours}<h2>Location</h2><p>${need(fullAddress, 'Address')}</p>${mapsUrl ? `<p><a href="${esc(mapsUrl)}">Get directions</a></p>` : ''}<p>${phoneLink}</p></aside>
</section>`,
});

const notFound = page({
  path: '/404.html',
  title: `Page not found | ${site.name}`,
  description: 'This page does not exist.',
  body: `<section class="page-head lost"><div class="wrap">${board('h1', 'Wrong platform', 'गलत प्लेटफ़ॉर्म')}<p>This page doesn't exist. The food does.</p><div class="actions"><a class="btn red" href="/order/">Order now</a><a class="btn line" href="/menu/">See the menu</a></div></div></section>`,
});

/* ---------- write ---------- */
if (release && missing.size) {
  console.error(`Not ready to release. Fill these in data/site.json:\n${[...missing].map((m) => `  - ${m}`).join('\n')}`);
  process.exit(1);
}
rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
cpSync('src', 'dist', { recursive: true });
const write = (file, text) => {
  mkdirSync(dirname(`dist/${file}`), { recursive: true });
  writeFileSync(`dist/${file}`, file.endsWith('.html') ? text.replace(/((?:href|src|srcset|poster)="|w, )\//g, `$1${base}/`) : text);
};
if (base) write('style.css', readFileSync('src/style.css', 'utf8').replaceAll('url(/', `url(${base}/`));
write('index.html', home);
write('menu/index.html', menuPage);
write('order/index.html', orderPage);
write('faq/index.html', faqPage);
write('404.html', notFound);
write('favicon.svg', hat.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" color="#17120a" '));
write('_headers', '/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/img/*\n  Cache-Control: public, max-age=604800\n/video/*\n  Cache-Control: public, max-age=604800\n');
write('robots.txt', release ? `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
if (origin) {
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/menu/', '/order/', '/faq/'].map((p) => `<url><loc>${origin}${p}</loc></url>`).join('')}</urlset>\n`);
}
console.log(`Built ${release ? 'release' : 'draft'} in dist/.${missing.size ? ` Still missing:\n${[...missing].map((m) => `  - ${m}`).join('\n')}` : ''}`);
