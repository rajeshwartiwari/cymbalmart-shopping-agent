import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseVoiceControlOptions {
  onFinalTranscript: (transcript: string) => void;
  onInterimTranscript?: (transcript: string) => void;
  lang?: string;
}

export function useVoiceControl({
  onFinalTranscript,
  onInterimTranscript,
  lang = 'en-US',
}: UseVoiceControlOptions) {
  const [recognitionSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [synthesisSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  const onInterimRef = useRef(onInterimTranscript);
  onFinalRef.current = onFinalTranscript;
  onInterimRef.current = onInterimTranscript;

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already stopped
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
    setIsSpeaking(false);
    setSpeakingId(null);
  }, []);

  const startListening = useCallback(() => {
    setError(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice input is not supported in this browser — type your request below.');
      return;
    }

    stopSpeaking();

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore abort errors
    }

    try {
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = lang;

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        if (interim) {
          setInterimText(interim.trim());
          onInterimRef.current?.(interim.trim());
        }
        if (finalText.trim()) {
          setInterimText('');
          onFinalRef.current(finalText.trim());
        }
      };

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        setInterimText('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone access was blocked — allow mic access or type below.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Try again or type your request.');
        } else if (event.error === 'audio-capture') {
          setError('No microphone detected — use the text box below.');
        } else if (event.error !== 'aborted') {
          setError('Voice input paused — you can continue typing below.');
        }
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setError('Could not start microphone — use the text box below.');
    }
  }, [lang, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const speak = useCallback(
    (text: string, id?: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setError('Read-aloud is unavailable in this browser.');
        return;
      }
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return;

      // Toggle off if already speaking the same message
      if (id && speakingId === id && isSpeaking) {
        stopSpeaking();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = lang;
        utterance.rate = 1;
        utterance.onstart = () => {
          setIsSpeaking(true);
          setSpeakingId(id ?? null);
        };
        utterance.onend = () => {
          setIsSpeaking(false);
          setSpeakingId(null);
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setSpeakingId(null);
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
        setSpeakingId(null);
      }
    },
    [isSpeaking, lang, speakingId, stopSpeaking]
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  return {
    recognitionSupported,
    synthesisSupported,
    isListening,
    isSpeaking,
    speakingId,
    interimText,
    error,
    clearError: () => setError(null),
    startListening,
    stopListening,
    toggleListening,
    speak,
    stopSpeaking,
  };
}
