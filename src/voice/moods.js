// The moods a text can carry, see marks.js.
/** How a mood changes a voice of the device: pitch and pace. */
export const MOODS = { merry: [1.1, 1.08], excited: [1.12, 1.15], angry: [0.88, 1.15], afraid: [1.18, 1.22], sad: [0.92, 0.8], whispering: [0.95, 0.85], shouting: [1.08, 1.1], laughing: [1.12, 1.08], surprised: [1.15, 1.05], proud: [0.92, 0.92], tender: [1.02, 0.88], disgusted: [0.9, 0.92], weary: [0.9, 0.8] };
export const SOUNDS = ['sighing', 'coughing', 'crying', 'screaming', 'humming', 'sniffing'], TAGS = ['calm', ...Object.keys(MOODS), ...SOUNDS];
