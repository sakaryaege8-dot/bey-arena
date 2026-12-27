// Topaç verileri. Hem simülasyon hem görünüm buradan okur.
// skill: atılma tuşundaki normal saldırı, special: ultimate.
export const TOPS = [
  {
    id: 'ejder', name: 'Alev Ejderi', short: 'Ejder', type: 'Saldırı', color: 0xff4e04, color2: 0xffb300,
    skill: { name: 'Alev Dalışı', speed: 38, dur: 0.38, cd: 1.0, cost: 1.3, atk: 1.3, push: 10 },
    special: 'Meteor Hücumu', desc: 'Gökyüzüne sıçrar, alev topu olup rakibin üstüne iner.',
    atk: 1.24, def: 0.95, mass: 1.0, accel: 58, drain: 1.8, swirl: 15,
    bars: { Güç: 5, Savunma: 2, Dayanma: 2, Hız: 4 },
  },
  {
    id: 'kale', name: 'Buz Kalesi', short: 'Kale', type: 'Savunma', color: 0x1f86ff, color2: 0xc9f2ff,
    skill: { name: 'Buzul Darbesi', speed: 31, dur: 0.45, cd: 1.15, cost: 1.2, atk: 1.15, push: 17 },
    special: 'Mutlak Sıfır', desc: 'Rakibi dondurur, buz kalkanıyla darbeleri geri savurur.',
    atk: 0.9, def: 1.1, mass: 1.25, accel: 47, drain: 1.6, swirl: 7,
    bars: { Güç: 2, Savunma: 5, Dayanma: 3, Hız: 2 },
  },
  {
    id: 'anka', name: 'Rüzgâr Ankası', short: 'Anka', type: 'Dayanıklılık', color: 0x12d070, color2: 0xdcffc0,
    skill: { name: 'Rüzgâr Kesiği', speed: 36, dur: 0.45, cd: 0.8, cost: 0.7, atk: 1.1, push: 8 },
    special: 'Kasırga', desc: 'Rakibi hortuma çekip dönüşünü çalar, sonra fırlatır.',
    atk: 1.1, def: 1.1, mass: 0.98, accel: 53, drain: 1.2, swirl: 11,
    bars: { Güç: 2, Savunma: 3, Dayanma: 5, Hız: 3 },
  },
  {
    id: 'kurt', name: 'Yıldırım Kurdu', short: 'Kurt', type: 'Denge', color: 0xffd21f, color2: 0x5a48ff,
    skill: { name: 'Şimşek Adımı', speed: 45, dur: 0.32, cd: 0.9, cost: 1.1, atk: 1.1, push: 8 },
    special: 'Yıldırım Fırtınası', desc: 'Işık hızında art arda beş kez çarpar.',
    atk: 1.08, def: 1.04, mass: 1.05, accel: 57, drain: 1.45, swirl: 13,
    bars: { Güç: 4, Savunma: 3, Dayanma: 3, Hız: 5 },
  },
];
