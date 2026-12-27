// Arena temaları. Fizik hepsinde aynıdır; değişen yalnızca görünüm, ışık, hava ve ortam sesi.
// pat: çanak deseni, sky: gökyüzü, air: havadaki parçacıklar
export const ARENAS = [
  {
    id: 'salon', name: 'Şampiyona Salonu', c: 0xffd21f,
    bowl: 0x125a72, wall: 0x0e3a47, line: 0xffd21f, pale: 0x4fa3ad, hot: 0xff5a1f, rough: 0.3, coat: 0.7, pat: 0, patC: 0,
    bg: 0x060a12, key: [0xfff0dc, 1750], rim: [0x4fc8ff, 900], fill: [0xff7a3c, 110], env: 0.36,
  },
  {
    id: 'volkan', name: 'Yanardağ Krateri', c: 0xff5a14,
    bowl: 0x1c1a20, wall: 0x1a1517, line: 0xff8a1e, pale: 0x8a4a34, hot: 0xffc03a, rough: 0.72, coat: 0.12, pat: 1, patC: 0xff4a08,
    bg: 0x190705, key: [0xffe0c4, 1650], rim: [0xff5a1c, 750], fill: [0xff7a2a, 320], env: 0.22,
    air: { c: 0xff8a2a, c2: 0xff3a08, k: 2.4, size: 0.22, vy: 2.6, sway: 1.6, n: 420, h: 20 },
  },
  {
    id: 'buzul', name: 'Buzul Mağarası', c: 0x7fdcff,
    bowl: 0x0c3150, wall: 0x2f7299, line: 0x9fd6ea, pale: 0x4f96b8, hot: 0xff5f7a, rough: 0.14, coat: 1, pat: 2, patC: 0x7fdcff,
    bg: 0x06162c, key: [0xdcefff, 1250], rim: [0x4affc4, 750], fill: [0x7a6bff, 450], env: 0.36,
    air: { c: 0xffffff, c2: 0xa8dcff, k: 0.85, size: 0.17, vy: -1.7, sway: 1.8, n: 620, h: 22 },
  },
  {
    id: 'neon', name: 'Neon Çatı', c: 0xff2fb0,
    bowl: 0x17132e, wall: 0x120f24, line: 0xff2fb0, pale: 0x18d8ff, hot: 0xffe03a, rough: 0.2, coat: 1, pat: 3, patC: 0x2a7dff, lit: 0.85,
    bg: 0x0a0618, key: [0xc9c4ff, 1100], rim: [0xff2fb0, 1500], fill: [0x18d8ff, 1300], env: 0.26,
    air: { c: 0x9fc4ff, c2: 0xff9fe0, k: 0.5, size: 0.13, vy: -26, sway: 0.15, n: 520, h: 24, streak: 1 },
  },
  {
    id: 'tapinak', name: 'Sakura Tapınağı', c: 0xff9cc0,
    bowl: 0x4a4d52, wall: 0x7a2a20, line: 0xf0d9a4, pale: 0x8b8a80, hot: 0xff5a2a, rough: 0.8, coat: 0.05, pat: 4, patC: 0,
    bg: 0x5a3a4e, key: [0xffc890, 2300], rim: [0xff86a8, 1000], fill: [0x8f9cff, 500], env: 0.42,
    air: { c: 0xffa8c8, c2: 0xffd9e6, k: 0.8, size: 0.26, vy: -1.5, sway: 3.6, n: 300, h: 18 },
  },
  {
    id: 'uzay', name: 'Yörünge İstasyonu', c: 0x9a7bff,
    bowl: 0x2a2f4a, wall: 0xaab2c8, line: 0x9a7bff, pale: 0x5c6aa8, hot: 0xff4f6a, rough: 0.35, coat: 0.5, pat: 5, patC: 0x7a5cff, lit: 0.35,
    bg: 0x03030b, key: [0xffffff, 1900], rim: [0x8a6bff, 1300], fill: [0x2fb8ff, 500], env: 0.3,
    air: { c: 0xcfd8ff, c2: 0x9a7bff, k: 0.9, size: 0.1, vy: 0.35, sway: 0.8, n: 260, h: 20 },
  },
];
export const arenaOk = (k) => Number.isInteger(k) && k >= 0 && k < ARENAS.length;
