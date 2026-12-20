import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGUAGE_OPTIONS } from '../locales';
import type { LanguageCode } from '../types/app';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useVoice(language: LanguageCode) {
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const isRecognitionSupported = typeof window !== 'undefined' && getSpeechCtor() !== null;
  const isSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const speechLocale =
    LANGUAGE_OPTIONS.find((l) => l.code === language)?.speechLang ?? 'en-IN';

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  const startListening = useCallback(
    (onTranscript: (text: string) => void) => {
      setVoiceError(null);
      const Ctor = getSpeechCtor();
      if (!Ctor) {
        setVoiceError('unsupported');
        return;
      }

      stopListening();
      const rec = new Ctor();
      rec.lang = speechLocale;
      rec.interimResults = false;
      rec.continuous = false;

      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          if (item && item[0]?.transcript) {
            parts.push(item[0].transcript);
          }
        }
        const combined = parts.join(' ').trim();
        if (combined) {
          onTranscript(combined);
        }
      };

      rec.onerror = () => {
        setListening(false);
        setVoiceError('mic_error');
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        setListening(false);
        setVoiceError('mic_error');
      }
    },
    [speechLocale, stopListening],
  );

  const stopSpeaking = useCallback(() => {
    if (!isSynthesisSupported) return;
    window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [isSynthesisSupported]);

  const speakText = useCallback(
    (id: string, text: string) => {
      if (!isSynthesisSupported) return;
      if (speakingId === id) {
        stopSpeaking();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechLocale;
      utterance.rate = 0.96;
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    },
    [isSynthesisSupported, speakingId, speechLocale, stopSpeaking],
  );

  useEffect(() => {
    return () => {
      stopListening();
      if (isSynthesisSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSynthesisSupported, stopListening]);

  return {
    isRecognitionSupported,
    isSynthesisSupported,
    listening,
    speakingId,
    voiceError,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
