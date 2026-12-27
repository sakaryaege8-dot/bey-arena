// Topaç verileri. Hem simülasyon hem görünüm buradan okur.
// fx/fx2: saldırı efektlerinin renkleri.
// skill: atılma tuşundaki normal saldırı, special: ultimate.
export const TOPS = [
  {
    id: 'kobra', name: 'Zehir Kobra', short: 'Kobra', type: 'Zehir', color: 0x7a35e8, color2: 0x3ddc4a, fx: 0x4dff2a, fx2: 0xb04dff,
    skill: { name: 'Zehirli Diş', speed: 36, dur: 0.46, cd: 0.9, cost: 0.9, atk: 1.05, push: 8 },
    special: 'Engerek Çukuru', desc: 'Dev bir kobra yükselir, rakibi üç kez sokup zehirler.',
    atk: 1.07, def: 1.06, mass: 1.02, accel: 54, drain: 1.35, swirl: 11,
    bars: { Güç: 3, Savunma: 3, Dayanma: 4, Hız: 3 },
  },
  {
    id: 'drago', name: 'Ak Ejder', short: 'Ak Ejder', type: 'Saldırı', color: 0xf2f4fa, color2: 0xd8122a, fx: 0xff2440, fx2: 0xffffff,
    skill: { name: 'Altın Pençe', speed: 40, dur: 0.36, cd: 1.0, cost: 1.3, atk: 1.25, push: 13 },
    special: 'Ejder Nefesi', desc: 'Rakibi izleyen dev bir ışın püskürtür.',
    atk: 1.21, def: 1.0, mass: 1.1, accel: 55, drain: 1.7, swirl: -14,
    bars: { Güç: 5, Savunma: 3, Dayanma: 2, Hız: 4 },
  },
  {
    id: 'gunes', name: 'Güneş Alevi', short: 'Güneş', type: 'Savunma', color: 0xd8420e, color2: 0xffb52e, fx: 0xff7a12, fx2: 0xffe46a,
    skill: { name: 'Güneş Patlaması', speed: 34, dur: 0.44, cd: 1.1, cost: 1.1, atk: 1.12, push: 16 },
    special: 'Süpernova', desc: 'Tepesinde bir güneş büyütür, yakar ve patlatır.',
    atk: 1.05, def: 1.14, mass: 1.24, accel: 52, drain: 1.5, swirl: 8,
    bars: { Güç: 3, Savunma: 5, Dayanma: 3, Hız: 2 },
  },
  {
    id: 'serap', name: 'Serap Ejderi', short: 'Serap', type: 'Dayanıklılık', color: 0x2c3478, color2: 0xe8b32e, fx: 0x14e0c8, fx2: 0xffc63a,
    skill: { name: 'Serap Adımı', speed: 44, dur: 0.33, cd: 0.9, cost: 0.9, atk: 1.02, push: 8 },
    special: 'Serap Ordusu', desc: 'Dört ikizi rakibe dört yandan dalar, sonra kendisi vurur.',
    atk: 1.0, def: 1.0, mass: 1.0, accel: 56, drain: 1.25, swirl: 12,
    bars: { Güç: 3, Savunma: 3, Dayanma: 5, Hız: 4 },
  },
  {
    id: 'kilic', name: 'Kızıl Kılıç', short: 'Kılıç', type: 'Saldırı', color: 0xe8141c, color2: 0xffc22e, fx: 0xffc22e, fx2: 0xff1c34,
    skill: { name: 'Kılıç Hamlesi', speed: 44, dur: 0.32, cd: 1.05, cost: 1.4, atk: 1.25, push: 9 },
    special: 'Göksel Kılıç', desc: 'Dev bir altın kılıç çağırır, etrafındaki her şeyi biçer.',
    atk: 1.11, def: 0.93, mass: 1.08, accel: 55, drain: 1.75, swirl: 14,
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
