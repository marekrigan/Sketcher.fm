export default {
  id: 'custom:fm-bell',
  name: 'FM Bell (SFM)',
  params: [
    { id: 'ratio', label: 'FM Ratio', min: 1, max: 6, step: 0.1, value: 2.0 },
    { id: 'index', label: 'FM Depth', min: 10, max: 600, step: 5, value: 180 },
    { id: 'decay', label: 'Decay s',  min: 0.1, max: 1.5, step: 0.05, value: 0.55 }
  ],
  createVoice(ctx, destination, params) {
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const outGain = ctx.createGain();

    carrier.type = 'sine';
    mod.type = 'sine';

    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(outGain).connect(destination);

    return {
      noteOn(midi, vel = 100, time = ctx.currentTime) {
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        const peak = (vel / 127) * 0.25;

        carrier.frequency.setValueAtTime(freq, time);
        mod.frequency.setValueAtTime(freq * params.ratio, time);
        modGain.gain.setValueAtTime(params.index, time);
        modGain.gain.exponentialRampToValueAtTime(1, time + params.decay);

        outGain.gain.setValueAtTime(0.0001, time);
        outGain.gain.exponentialRampToValueAtTime(peak, time + 0.008);
        outGain.gain.exponentialRampToValueAtTime(0.0001, time + params.decay);
      },
      noteOff(midi, time = ctx.currentTime) {
        outGain.gain.cancelScheduledValues(time);
        outGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
      },
      setParam(id, val) {
        if (id === 'index') modGain.gain.setTargetAtTime(val, ctx.currentTime, 0.02);
      },
      start(time = ctx.currentTime) {
        carrier.start(time);
        mod.start(time);
      },
      stop(time = ctx.currentTime) {
        carrier.stop(time);
        mod.stop(time);
      }
    };
  }
};