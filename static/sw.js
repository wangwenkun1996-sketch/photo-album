/* ─── 手机相册 APP - Service Worker ─── */

const CACHE_NAME = "photo-album-v1";

// 需要预缓存的应用外壳资源
const PRECACHE_URLS = [
    "/",
    "/static/css/style.css",
    "/static/js/main.js",
    "/static/manifest.json",
    "/static/icons/icon-192.png",
    "/static/icons/icon-512.png",
];

// ─── 安装：预缓存应用外壳 ───
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(PRECACHE_URLS);
        })
    );
    // 立即激活
    self.skipWaiting();
});

// ─── 激活：清理旧缓存 ───
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keyList) => {
            return Promise.all(
                keyList.map((key) => {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// ─── 请求拦截 ───
self.addEventListener("fetch", (event) => {
    const url = new URL(event.request.url);

    // API 请求和图片请求走网络优先（保证数据最新）
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/photos/")) {
        event.respondWith(networkFirst(event.request));
        return;
    }

    // 静态资源走缓存优先（快速加载）
    event.respondWith(cacheFirst(event.request));
});

// ─── 缓存优先策略（静态资源） ───
async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) {
        return cached;
    }
    try {
        const response = await fetch(request);
        if (response && response.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (err) {
        // 离线时返回 fallback
        return new Response("离线中", { status: 503 });
    }
}

// ─── 网络优先策略（API / 图片） ───
async function networkFirst(request) {
    try {
        const response = await fetch(request);
        if (response && response.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (err) {
        const cached = await caches.match(request);
        if (cached) {
            return cached;
        }
        // API 请求离线时的友好提示
        if (request.headers.get("Accept")?.includes("application/json")) {
            return new Response(
                JSON.stringify({ error: "离线模式，无法获取数据" }),
                {
                    status: 503,
                    headers: { "Content-Type": "application/json" },
                }
            );
        }
        return new Response("离线中", { status: 503 });
    }
}
