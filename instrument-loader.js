const STORAGE_KEY = 'sketcher_custom_instruments_v1';

export class InstrumentRegistry {
  constructor() {
    this.instruments = new Map();
    this.paramValues = new Map();
    this.activeVoices = new Map();
  }

  async restoreSaved() {
    const saved = this._readStorage();
    for (const item of saved) {
      try {
        await this.loadFromCode(item.code, false, item.fileName);
      } catch (err) {
        console.warn('Nepodarilo sa načítať uložený nástroj:', item.name, err);
      }
    }
    return this.list();
  }

  async installFile(file) {
    const code = await file.text();
    return this.loadFromCode(code, true, file.name);
  }

  async loadFromCode(code, persist = false, fileName = 'custom.sfm.js') {
    const blob = new Blob([code], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    try {
      const mod = await import(/* @vite-ignore */ url);
      const def = mod?.default;
      if (!def || !def.id || !def.name || typeof def.createVoice !== 'function') {
        throw new Error('Zdroják musí mať export default { id, name, createVoice(...) }.');
      }

      this.instruments.set(def.id, def);

      const defaults = {};
      (def.params || []).forEach((p) => {
        defaults[p.id] = p.value;
      });
      this.paramValues.set(def.id, defaults);

      if (persist) {
        const list = this._readStorage().filter((x) => x.id !== def.id);
        list.push({ id: def.id, name: def.name, fileName, code });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      }
      return def;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  list() {
    return Array.from(this.instruments.values());
  }

  getParams(instId) {
    return this.paramValues.get(instId) || {};
  }

  setParam(instId, paramId, value) {
    const vals = this.getParams(instId);
    vals[paramId] = Number(value);
    this.paramValues.set(instId, vals);
    for (const [key, voice] of this.activeVoices.entries()) {
      if (key.startsWith(`${instId}_`) && typeof voice.setParam === 'function') {
        voice.setParam(paramId, Number(value));
      }
    }
  }

  noteOn(instId, ctx, destination, midi, vel = 100) {
    const def = this.instruments.get(instId);
    if (!def || !ctx) return false;
    const key = `${instId}_${midi}`;
    this.noteOff(instId, ctx, midi);

    const voice = def.createVoice(ctx, destination, this.getParams(instId));
    if (typeof voice.start === 'function') voice.start(ctx.currentTime);
    if (typeof voice.noteOn === 'function') voice.noteOn(midi, vel, ctx.currentTime);
    this.activeVoices.set(key, voice);
    return true;
  }

  noteOff(instId, ctx, midi) {
    const key = `${instId}_${midi}`;
    const voice = this.activeVoices.get(key);
    if (!voice || !ctx) return;
    if (typeof voice.noteOff === 'function') voice.noteOff(midi, ctx.currentTime);
    if (typeof voice.stop === 'function') {
      try { voice.stop(ctx.currentTime + 0.6); } catch (_) {}
    }
    this.activeVoices.delete(key);
  }

  renderParamsUI(container, instId) {
    const def = this.instruments.get(instId);
    if (!def || !def.params || def.params.length === 0) {
      container.innerHTML = '';
      return;
    }
    const vals = this.getParams(instId);
    container.innerHTML = def.params.map((p) => `
      <label style="display:flex;align-items:center;gap:8px;font-size:0.78rem;color:#98a2b3;">
        <span style="min-width:74px;">${p.label}</span>
        <input type="range" data-param="${p.id}" min="${p.min}" max="${p.max}" step="${p.step || 0.01}" value="${vals[p.id]}" style="flex:1;" />
        <span data-val="${p.id}" style="min-width:44px;text-align:right;color:#eef2f7;">${vals[p.id]}</span>
      </label>
    `).join('');

    container.querySelectorAll('input[type="range"]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const pid = e.target.dataset.param;
        const val = e.target.value;
        this.setParam(instId, pid, val);
        container.querySelector(`[data-val="${pid}"]`).textContent = val;
      });
    });
  }

  _readStorage() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }
}