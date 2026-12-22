# Food Junction website

Static site for pickup and delivery. No dependencies; needs Node 18 or newer.

## Update it
- `data/site.json`: phone, address, timezone, domain, ordering links, social links
- `data/menu.json`: dishes, prices, hours, weekly menu
- `public/img/`: photos. Each has a full version (`name.webp`, 1200x900) and a small one (`name-sm.webp`, 560 wide). Keep the same names when swapping in the client's own photos.

## Build
```bash
npm run build
```
Draft build. Missing details show as dashed labels, and search engines are blocked.

```bash
npm run release
```
Live build. It stops and lists what is missing until every required detail is filled in.

Preview: `python3 -m http.server 4321 -d dist`, then open http://localhost:4321

## Client preview (GitHub Pages)
`sh deploy-preview.sh` publishes the draft to https://pushkarasharma.github.io/FoodJunction/

## Publish (Cloudflare Pages)
Build command `node build.mjs --release`, output folder `dist`.

## Media
Photos are from Unsplash and the hero video is edited from a Pexels clip; both licenses allow commercial use without credit. They are stand-ins, not Food Junction's own food. Replace them with real photos when available.

Video: pexels.com/video/delicious-chicken-biriyani-preparation-30044483

Unsplash photo IDs (`https://images.unsplash.com/photo-ID`):

- butter-chicken: 1603894584373-5ac82b2ae398
- chicken-curry: 1603496987351-f84a3ba5ec85
- shrimp-curry: 1781684081404-5c090011b53e
- chana-masala: 1736680056470-948527554276
- dal-makhani: 1789983665266-f1a6ea13b311
- shahi-paneer: 1631452180519-c014fe946bc7
- mixed-vegetables: 1708782343809-0050c38b3a1a
- bhindi: 1788621138183-dda1ef14b032
- aloo-gobhi: 1627906296851-6d9c5e4db592
- aloo-methi: 1642821372787-a18060c5a982
- biryani: 1589302168068-964664d93dc0
- goat-biryani: 1631515243349-e0cb75fb8d3a
- veg-biryani: 1563379091339-03b21ab4a4f8
- naan: 1640625314547-aee9a7696589
- mango-lassi: 1623065422902-30a2d299bbe4
- sweet-lassi: 1692620609860-be6717812f71
- egg-wrap: 1711488735428-27c6757beb5c
- egg-bun: 1786490034626-1b8482bdf211
- egg-toast: 1525351484163-7529414344d8
- pancake-blueberry: 1650134973809-d8c3a2da59ba
- pancake-chocolate: 1504113888839-1c8eb50233d3
- spices: 1716816211590-c15a328a5ff0

Fonts: Yatra One and Mukta, SIL Open Font License.
