// PeerJS üstünden doğrudan tarayıcıdan tarayıcıya bağlantı.
const PREFIX = 'bey-arena-tr-v3-';
const ABC = 'ABCDEFGHJKMNPRSTUVYZ23456789';
const TEXT = {
  'peer-unavailable': 'Bu kodla açık bir oda bulunamadı.',
  network: 'Eşleştirme sunucusuna ulaşılamadı. İnternetini kontrol et.',
  'browser-incompatible': 'Bu tarayıcı WebRTC desteklemiyor.',
  webrtc: 'Doğrudan bağlantı kurulamadı.',
};
export const cleanCode = (s) => String(s || '').toLocaleUpperCase('en').replace(/[^A-Z0-9]/g, '').slice(0, 5);

export class Net {
  // on: { code, open, data, close, error }
  constructor(on) { this.on = on; this.conn = null; this.dead = false; this.last = 0; }

  host(tries = 0) {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ABC[b % ABC.length]).join('');
    this.peer = new Peer(PREFIX + code);
    this.peer.on('open', () => this.on.code(code));
    this.peer.on('connection', (c) => {
      if (this.conn) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); }); return; }
      this.attach(c);
    });
    this.peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && tries < 3) { this.peer.destroy(); this.host(tries + 1); } else this.fail(e);
    });
    this.keepAlive();
  }

  join(code) {
    this.peer = new Peer();
    this.peer.on('open', () => this.attach(this.peer.connect(PREFIX + code, { serialization: 'json', reliable: true })));
    this.peer.on('error', (e) => this.fail(e));
    this.timer = setTimeout(() => { if (!this.opened) this.fail({ type: 'webrtc' }); }, 20000);
  }

  // Eşleştirme sunucusu koparsa bekleyen odayı ayakta tut
  keepAlive() {
    this.peer.on('disconnected', () => { if (!this.dead && !this.opened) setTimeout(() => { if (!this.dead && !this.peer.destroyed && this.peer.disconnected) this.peer.reconnect(); }, 1500); });
  }

  fail(e) {
    if (this.dead || (this.opened && e.type !== 'webrtc')) return; // maç sürerken sunucu kopması önemsiz
    const msg = TEXT[e.type] || 'Bağlantı hatası: ' + (e.type || 'bilinmiyor');
    this.stop(); this.on.error(msg);
  }

  attach(c) {
    this.conn = c;
    c.on('open', () => {
      if (this.dead) return;
      this.opened = true; this.last = performance.now(); clearTimeout(this.timer);
      this.beat = setInterval(() => {
        this.send({ t: 'ping' });
        if (performance.now() - this.last > 12000) this.lost();
      }, 1000);
      this.on.open();
    });
    c.on('data', (d) => {
      this.last = performance.now();
      if (!d || typeof d !== 'object' || d.t === 'ping') return;
      if (d.t === 'bye') this.lost(); else this.on.data(d);
    });
    c.on('close', () => { if (this.opened) this.lost(); else if (this.conn === c) this.conn = null; });
  }

  lost() { if (!this.dead) { this.stop(); this.on.close(); } }
  send(m) { if (this.conn && this.conn.open) this.conn.send(m); }
  stop() {
    if (this.dead) return;
    this.dead = true; clearInterval(this.beat); clearTimeout(this.timer);
    this.send({ t: 'bye' });
    const p = this.peer; setTimeout(() => p && p.destroy(), 250);
  }
}
