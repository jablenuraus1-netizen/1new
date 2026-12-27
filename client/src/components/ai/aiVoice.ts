export function isSttSupported(): boolean {
  return typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakText(text: string, lang = 'en', onEnd?: () => void, onError?: () => void) {
  if (!isTtsSupported()) {
    onError?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onError?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    onError?.();
  }
}

export function stopSpeaking() {
  if (isTtsSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export class VoiceRecognitionService {
  private recognition: any = null;

  constructor(
    private onResult: (transcript: string, isFinal: boolean) => void,
    private onError: (error: string) => void,
    private onListeningChange: (listening: boolean) => void,
  ) {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;

      this.recognition.onresult = (event: any) => {
        let transcript = '';
        let isFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
          if (event.results[i].isFinal) isFinal = true;
        }
        this.onResult(transcript, isFinal);
      };

      this.recognition.onerror = (e: any) => {
        this.onError(e.error || 'Speech recognition error');
        this.onListeningChange(false);
      };

      this.recognition.onend = () => {
        this.onListeningChange(false);
      };
    }
  }

  start(lang = 'en') {
    if (this.recognition) {
      try {
        this.recognition.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
        this.recognition.start();
        this.onListeningChange(true);
      } catch (e: any) {
        this.onError(e.message || 'Could not start speech recognition');
      }
    } else {
      this.onError('Speech recognition is not supported in this browser.');
    }
  }

  stop() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {}
      this.onListeningChange(false);
    }
  }
}
