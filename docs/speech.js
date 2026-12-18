export const endpoint = 'wss://stt-rt.soniox.com/transcribe-websocket';

// Some messaging clients escape periods when copying formatted text.
export function cleanKey(value) {
  return value.trim().replaceAll('\\.', '.');
}

export const config = target => ({
  model: 'stt-rt-v6',
  audio_format: 'pcm_s16le', sample_rate: 16000, num_channels: 1,
  language_hints: ['ar'],
  enable_language_identification: true,
  translation: { type: 'one_way', target_language: target },
  context: {
    general: [
      { key: 'domain', value: 'Islam' },
      { key: 'setting', value: 'An imam delivering a Friday khutba in Arabic at a mosque, including Quran and Hadith quotations.' }
    ],
    terms: ['خطبة الجمعة', 'رسول الله', 'التقوى', 'القرآن الكريم', 'الصلاة والسلام', 'عباد الله', 'السنة النبوية'],
    translation_terms: [{source:'الله', target:'Allah'}, {source:'القرآن', target:target === 'fr' ? 'le Coran' : 'the Quran'}]
  }
});

// Each packet replaces the tentative tail. Final words arrive only once.
export function captions(tokens, target) {
  let final = '', pending = '';
  for (const t of tokens) {
    if (!t.text || /^<(end|fin)>$/.test(t.text)) continue;
    if (t.translation_status === 'original') continue;
    if (t.language ? t.language !== target : t.translation_status !== 'translation') continue;
    if (t.is_final) final += t.text;
    else pending += t.text;
  }
  return { final, pending };
}

export function serviceError(code) {
  switch (Number(code)) {
    case 401: return 'Soniox rejected the key. Replace it in Settings and try again.';
    case 402: return 'Check your Soniox credit and billing, then try again.';
    case 403: return 'Check that your Soniox key allows real-time speech recognition.';
    case 429: return 'Soniox usage limit reached. Check your credit or try again later.';
    case 400: return 'Soniox did not accept the audio settings. Check for a Minbar update.';
    default: return 'Soniox is unavailable. Check your connection and try again.';
  }
}
