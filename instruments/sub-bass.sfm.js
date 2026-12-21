export default {
  id: 'custom:sub-bass',
  name: 'Sub Bass (SFM)',
  params: [
    { id: 'cutoff', label: 'Cutoff Hz', min: 100, max: 2000, step: 10, value: 420 },
    { id: 'decay',  label: 'Release s', min: 0.05, max: 1.2, step: 0.01, value: 0.25 }
  ],
  createVoice(ctx, destination, params) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.value = params.cutoff;

    osc.connect(filter).connect(gain).connect(destination);

    return {
      noteOn(midi, vel = 100, time = ctx.currentTime) {
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        const peak = (vel / 127) * 0.28;
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(peak, time + 0.01);
      },
      noteOff(midi, time = ctx.currentTime) {
        const rel = Math.max(0.03, params.decay || 0.25);
        gain.gain.cancelScheduledValues(time);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + rel);
      },
      setParam(id, val) {
        if (id === 'cutoff') filter.frequency.setTargetAtTime(val, ctx.currentTime, 0.02);
      },
      start(time = ctx.currentTime) { osc.start(time); },
      stop(time = ctx.currentTime) { osc.stop(time); }
    };
  }
};