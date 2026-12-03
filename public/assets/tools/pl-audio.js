export function recoveryAudio(
  getContext = () => globalThis.AudioContext || globalThis.webkitAudioContext,
) {
  let context;
  return {
    async play() {
      const Context = getContext();
      if (!Context) throw Error('Este navegador no dispone de audio compatible.');
      if (!context || context.state === 'closed') context = new Context();
      if (context.state !== 'running') {
        let timeout;
        try {
          await Promise.race([
            context.resume(),
            new Promise((_, reject) => {
              timeout = setTimeout(
                () =>
                  reject(
                    Error('La activación del audio no responde. Vuelve a pulsar Probar sonido.'),
                  ),
                3000,
              );
            }),
          ]);
        } finally {
          clearTimeout(timeout);
        }
      }
      if (context.state !== 'running')
        throw Error(
          'El navegador no ha activado el audio. Pulsa Probar sonido con la página visible.',
        );
      const start = context.currentTime;
      for (let i = 0; i < 2; i++) {
        const oscillator = context.createOscillator(),
          gain = context.createGain(),
          at = start + i * 0.3;
        oscillator.type = 'sine';
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.35, at + 0.015);
        gain.gain.setValueAtTime(0.35, at + 0.14);
        gain.gain.linearRampToValueAtTime(0, at + 0.19);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
        oscillator.start(at);
        oscillator.stop(at + 0.2);
      }
    },
  };
}
