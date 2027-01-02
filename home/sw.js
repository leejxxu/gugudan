// Dash Board: 인터넷이 없어도 열리게 해 주는 파일
// 인터넷이 되면 새 버전을 받고, 안 되거나 3초 넘게 느리면 저장해 둔 것을 보여준다.
const CACHE = "home-v1";
const FILES = ["./", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  // 같은 주소를 쓰는 다른 게임의 저장본은 건드리지 않는다
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith("home-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const mine = req.url.startsWith(self.registration.scope);
  // 다른 앱의 아이콘도 저장해 두어 인터넷이 없어도 보이게 한다
  if (!mine && !(req.destination === "image" && req.url.startsWith(self.location.origin))) return;

  const key = req.mode === "navigate" ? self.registration.scope : req.url;
  const saved = () => caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true }));
  const fresh = fetch(req.url, { cache: "no-cache" }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  const slow = new Promise(r => setTimeout(r, 3000));
  e.respondWith(
    Promise.race([fresh, slow])
      .then(async res => (res && res.ok) ? res : (await saved()) || res || fresh)
      .catch(async () => (await saved()) || Response.error())
  );
});
