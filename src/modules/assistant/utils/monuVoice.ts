const VOICE_MUTED_KEY = 'huda_monu_voice_muted';

export const MONU_GREETING_TEXT = 'Hi, I am Monu. What do you want?';

export function isMonuVoiceMuted(): boolean {
  try {
    return window.localStorage.getItem(VOICE_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setMonuVoiceMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(VOICE_MUTED_KEY, String(muted));
  } catch {
    // Ignore storage errors
  }
  if (muted) {
    stopMonuSpeech();
  }
}

export function stopMonuSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis errors
  }
}

function pickMaleEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (english.length === 0) return voices[0];

  const isMaleName = (name: string) =>
    /\b(male|david|mark|george|daniel|ryan|guy|andrew|brian|christopher|eric|roger|thomas|william|james|alex|ravi|prabhat|microsoft\s+david|google\s+uk\s+english\s+male)\b/i.test(
      name,
    );
  const isFemaleName = (name: string) =>
    /\b(female|zira|samantha|aria|jenny|hazel|susan|heera|neerja|karen|victoria|moira|tessa|serena|martha)\b/i.test(
      name,
    );

  return (
    english.find((v) => isMaleName(v.name) && /natural|neural|google/i.test(v.name)) ??
    english.find((v) => isMaleName(v.name)) ??
    english.find((v) => !isFemaleName(v.name)) ??
    english.find((v) => v.default) ??
    english[0]
  );
}

export function speakMonuGreeting(force = false): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (!force && isMonuVoiceMuted()) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const speakWithVoices = () => {
      const utterance = new SpeechSynthesisUtterance(MONU_GREETING_TEXT);
      utterance.lang = 'en-US';
      // Natural, clear English male tone
      utterance.rate = 0.98;
      utterance.pitch = 0.95;
      utterance.volume = 1;

      const chosen = pickMaleEnglishVoice(synth.getVoices());
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      }

      synth.resume?.();
      synth.speak(utterance);
    };

    if (synth.getVoices().length === 0) {
      let fired = false;
      const onVoicesReady = () => {
        if (fired) return;
        fired = true;
        synth.removeEventListener?.('voiceschanged', onVoicesReady);
        speakWithVoices();
      };
      synth.addEventListener?.('voiceschanged', onVoicesReady);
      // Fallback if voiceschanged never fires
      window.setTimeout(onVoicesReady, 300);
      return;
    }

    speakWithVoices();
  } catch {
    // Gracefully skip if browser blocks speech
  }
}
