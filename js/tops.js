// Topaç verileri. Hem simülasyon hem görünüm buradan okur.
export const TOPS = [
  {
    id: 'ejder', name: 'Alev Ejderi', short: 'Ejder', type: 'Saldırı', color: 0xff4a1c, color2: 0xffb300,
    special: 'Meteor Hücumu', desc: 'Rakibe kilitlenip tek büyük darbe indirir.',
    atk: 1.35, def: 0.95, mass: 1.0, accel: 31, drain: 1.8, swirl: 9,
    bars: { Güç: 5, Savunma: 2, Dayanma: 2, Hız: 4 },
  },
  {
    id: 'kale', name: 'Buz Kalesi', short: 'Kale', type: 'Savunma', color: 0x2f8cff, color2: 0xd6f1ff,
    special: 'Buz Kalkanı', desc: '3,5 saniye az hasar alır, çarpanı geri savurur.',
    atk: 0.88, def: 1.1, mass: 1.2, accel: 24, drain: 1.6, swirl: 4,
    bars: { Güç: 2, Savunma: 5, Dayanma: 3, Hız: 2 },
  },
  {
    id: 'anka', name: 'Rüzgâr Ankası', short: 'Anka', type: 'Dayanıklılık', color: 0x1fc46b, color2: 0xe9ffd0,
    special: 'Kasırga', desc: 'Dönüşünü yeniler ve rakibi kenara iter.',
    atk: 1.04, def: 1.05, mass: 0.98, accel: 27, drain: 1.2, swirl: 6,
    bars: { Güç: 2, Savunma: 3, Dayanma: 5, Hız: 3 },
  },
  {
    id: 'kurt', name: 'Yıldırım Kurdu', short: 'Kurt', type: 'Denge', color: 0xffd21f, color2: 0x4a3df0,
    special: 'Şimşek', desc: 'Rakibi kısa süre sersemletir, seni hızlandırır.',
    atk: 1.06, def: 1.02, mass: 1.05, accel: 29, drain: 1.45, swirl: 7,
    bars: { Güç: 4, Savunma: 3, Dayanma: 3, Hız: 5 },
  },
];
