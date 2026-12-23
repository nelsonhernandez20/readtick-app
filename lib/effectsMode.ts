export type EffectsMode = 'both' | 'voice' | 'sound' | 'off';

export function effectsModeFromFlags(ttsOn: boolean, soundsOn: boolean): EffectsMode {
  if (ttsOn && soundsOn) return 'both';
  if (ttsOn) return 'voice';
  if (soundsOn) return 'sound';
  return 'off';
}

export function flagsFromEffectsMode(mode: EffectsMode): { ttsOn: boolean; soundsOn: boolean } {
  switch (mode) {
    case 'both':
      return { ttsOn: true, soundsOn: true };
    case 'voice':
      return { ttsOn: true, soundsOn: false };
    case 'sound':
      return { ttsOn: false, soundsOn: true };
    case 'off':
      return { ttsOn: false, soundsOn: false };
  }
}

export function nextEffectsMode(ttsOn: boolean, soundsOn: boolean): EffectsMode {
  const current = effectsModeFromFlags(ttsOn, soundsOn);
  const order: EffectsMode[] = ['both', 'voice', 'sound', 'off'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

export function labelForEffectsMode(mode: EffectsMode): string {
  switch (mode) {
    case 'both':
      return 'Voz + sonido';
    case 'voice':
      return 'Solo voz';
    case 'sound':
      return 'Solo sonido';
    case 'off':
      return 'Efectos off';
  }
}