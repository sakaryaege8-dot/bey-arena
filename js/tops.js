// Topaç verileri. Hem simülasyon hem görünüm buradan okur.
// fx/fx2: saldırı efektlerinin renkleri.
// skill: atılma tuşundaki normal saldırı, special: ultimate.
export const TOPS = [
  {
    id: 'ejder', name: 'Alev Ejderi', short: 'Ejder', type: 'Saldırı', color: 0xff4e04, color2: 0xffb300, fx: 0xff5a08, fx2: 0xffc02e,
    skill: { name: 'Alev Dalışı', speed: 38, dur: 0.38, cd: 1.0, cost: 1.3, atk: 1.3, push: 10 },
    special: 'Meteor Hücumu', desc: 'Gökyüzüne sıçrar, alev topu olup rakibin üstüne iner.',
    atk: 1.28, def: 0.98, mass: 1.0, accel: 58, drain: 1.8, swirl: 15,
    bars: { Güç: 5, Savunma: 2, Dayanma: 2, Hız: 4 },
  },
  {
    id: 'kale', name: 'Buz Kalesi', short: 'Kale', type: 'Savunma', color: 0x1f86ff, color2: 0xc9f2ff, fx: 0x6fdcff, fx2: 0xffffff,
    skill: { name: 'Buzul Darbesi', speed: 31, dur: 0.45, cd: 1.15, cost: 1.2, atk: 1.15, push: 17 },
    special: 'Mutlak Sıfır', desc: 'Rakibi dondurur, buz kalkanıyla darbeleri geri savurur.',
    atk: 0.93, def: 1.12, mass: 1.25, accel: 47, drain: 1.6, swirl: 7,
    bars: { Güç: 2, Savunma: 5, Dayanma: 3, Hız: 2 },
  },
  {
    id: 'anka', name: 'Rüzgâr Ankası', short: 'Anka', type: 'Dayanıklılık', color: 0x12d070, color2: 0xdcffc0, fx: 0x12d070, fx2: 0xdcffc0,
    skill: { name: 'Rüzgâr Kesiği', speed: 36, dur: 0.45, cd: 0.8, cost: 0.7, atk: 1.1, push: 8 },
    special: 'Kasırga', desc: 'Rakibi hortuma çekip dönüşünü çalar, sonra fırlatır.',
    atk: 1.09, def: 1.09, mass: 0.98, accel: 53, drain: 1.2, swirl: 11,
    bars: { Güç: 2, Savunma: 3, Dayanma: 5, Hız: 3 },
  },
  {
    id: 'kurt', name: 'Yıldırım Kurdu', short: 'Kurt', type: 'Denge', color: 0xffd21f, color2: 0x5a48ff, fx: 0xffe22e, fx2: 0x6a48ff,
    skill: { name: 'Şimşek Adımı', speed: 45, dur: 0.32, cd: 0.9, cost: 1.1, atk: 1.1, push: 8 },
    special: 'Yıldırım Fırtınası', desc: 'Işık hızında art arda beş kez çarpar.',
    atk: 1.14, def: 1.06, mass: 1.05, accel: 57, drain: 1.45, swirl: 13,
    bars: { Güç: 4, Savunma: 3, Dayanma: 3, Hız: 5 },
  },
  {
    id: 'kilic', name: 'Kızıl Kılıç', short: 'Kılıç', type: 'Saldırı', color: 0xe8141c, color2: 0xffc22e, fx: 0xffc22e, fx2: 0xff1c34,
    skill: { name: 'Kılıç Hamlesi', speed: 44, dur: 0.32, cd: 1.05, cost: 1.4, atk: 1.25, push: 9 },
    special: 'Göksel Kılıç', desc: 'Dev bir altın kılıç çağırır, etrafındaki her şeyi biçer.',
    atk: 1.14, def: 0.95, mass: 1.08, accel: 55, drain: 1.75, swirl: 14,
    bars: { Güç: 5, Savunma: 2, Dayanma: 2, Hız: 4 },
  },
  {
    id: 'kanat', name: 'Gök Kanadı', short: 'Kanat', type: 'Hız', color: 0x1766ff, color2: 0xffdf3a, fx: 0x2f86ff, fx2: 0xffffff,
    skill: { name: 'Kanat Vuruşu', speed: 41, dur: 0.32, cd: 0.7, cost: 0.9, atk: 1.05, push: 7 },
    special: 'Zafer Kanatları', desc: 'Rakibin çevresinde tüy yağdırır, sonra ışık gibi çarpar.',
    atk: 1.1, def: 1.02, mass: 0.95, accel: 62, drain: 1.55, swirl: 16,
    bars: { Güç: 4, Savunma: 2, Dayanma: 3, Hız: 5 },
  },
  {
    id: 'ayejder', name: 'Ay Ejderi', short: 'Ay', type: 'Ters dönüş', color: 0x5aa2ff, color2: 0xf4f8ff, fx: 0x9a5cff, fx2: 0xff7ae0,
    skill: { name: 'Ters Isırık', speed: 36, dur: 0.42, cd: 0.95, cost: 1.0, atk: 1.12, push: 9 },
    special: 'İkiz Ejder', desc: 'İki ejder ruhu salar; ısırıp dönüş çalarlar.',
    atk: 1.06, def: 1.04, mass: 1.1, accel: 53, drain: 1.45, swirl: -13,
    bars: { Güç: 4, Savunma: 3, Dayanma: 4, Hız: 3 },
  },
];
