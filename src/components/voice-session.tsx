'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  AudioLines,
  Mic,
  Pause,
  PhoneOff,
  Volume2,
} from 'lucide-react';
import './voice-session.css';
import { DeviceVoice } from '@/lib/device-voice';

type Props = {
  status: string;
  answer: string;
  error?: Error;
  ask: (text: string) => Promise<void>;
  stop: () => void;
  close: () => void;
};
type Phase =
  | 'Loading'
  | 'Transcribing'
  | 'Ready'
  | 'Listening'
  | 'Thinking'
  | 'Speaking'
  | 'Paused';
type Turn = {
  speech?: string;
  fallback?: boolean;
  offset: number;
  pending: number;
  complete: boolean;
  handsFree: boolean;
  blocked: boolean;
};

export function VoiceSession({
  status,
  answer,
  error,
  ask,
  stop,
  close,
}: Props) {
  const [device] = useState(() => new DeviceVoice());
  const [local, setLocal] = useState(false);
  const [canRecord, setCanRecord] = useState(false);
  const watchdog = useRef<number | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const recognition = useRef<InstanceType<Window['SpeechRecognition']> | null>(
    null,
  );
  const turn = useRef<Turn | null>(null);
  const restart = useRef<number | undefined>(undefined);
  const playbackTimeout = useRef<number | undefined>(undefined);
  const stopRef = useRef(stop);
  const [phase, setPhase] = useState<Phase>('Ready');
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [lang, setLang] = useState('en-US');
  const [supported, setSupported] = useState(false);
  const [replay, setReplay] = useState(false);
  const captions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);

  const disconnect = useCallback(() => {
    window.clearTimeout(watchdog.current);
    device.cancel();
    window.clearTimeout(restart.current);
    window.clearTimeout(playbackTimeout.current);
    const rec = recognition.current;
    recognition.current = null;
    rec?.abort();
    const current = turn.current;
    turn.current = null;
    if (current) {
      if (!current.complete) stopRef.current();
      window.speechSynthesis?.cancel();
    }
  }, [device]);
  const pause = useCallback(
    (message = '') => {
      disconnect();
      setPhase('Paused');
      setNote(message);
    },
    [disconnect],
  );
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    const native = Boolean(
      window.SpeechRecognition || window.webkitSpeechRecognition,
    );
    const offline = Boolean(
      typeof navigator.mediaDevices?.getUserMedia === 'function' &&
      window.AudioWorkletNode &&
      window.Worker &&
      window.WebAssembly,
    );
    setCanRecord(offline);
    setLocal(!native && offline);
    setSupported(native || offline);
    const hide = () => {
      if (document.hidden)
        pause('Voice paused while Sweep was in the background.');
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', disconnect);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', disconnect);
      disconnect();
      device.dispose();
      modal.close();
    };
  }, [disconnect, pause, device]);
  useEffect(() => {
    const el = captions.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [reply, question]);

  function submit(text: string, handsFree: boolean) {
    if (!text.trim() || turn.current) return;
    setQuestion(text);
    setReply('');
    setNote('');
    setDraft('');
    setReplay(false);
    setPhase('Thinking');
    const current = {
      offset: 0,
      pending: 0,
      complete: false,
      handsFree,
      blocked: false,
    };
    turn.current = current;
    void ask(text).catch(() => {
      if (turn.current === current)
        pause('Connection interrupted. Please try again.');
    });
  }

  function switchInput() {
    if (canRecord) {
      setLocal(true);
      pause(
        'Browser recognition did not respond. Tap Use device mic to transcribe on this device.',
      );
    } else pause('Open Sweep in a full browser with microphone access.');
  }
  function listen() {
    if (document.hidden) return;
    disconnect();
    setNote('');
    setReplay(false);
    if (local) {
      void device.record(lang, setPhase, (text) => submit(text, true), pause);
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      switchInput();
      return;
    }
    try {
      const rec = new Recognition();
      recognition.current = rec;
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      let finalText = '';
      rec.onresult = (e) => {
        if (recognition.current !== rec) return;
        window.clearTimeout(watchdog.current);
        const results = Array.from(e.results);
        setQuestion(
          results
            .map((r) => r[0].transcript)
            .join(' ')
            .trim(),
        );
        finalText = results
          .filter((r) => r.isFinal)
          .map((r) => r[0].transcript)
          .join(' ')
          .trim();
        if (finalText) {
          recognition.current = null;
          rec.stop();
          submit(finalText, true);
        } else watchdog.current = window.setTimeout(switchInput, 8000);
      };
      rec.onerror = (e) => {
        if (recognition.current !== rec) return;
        if (e.error === 'not-allowed') {
          if (canRecord) setLocal(true);
          pause(
            'Allow microphone access in browser settings. You can also use the device mic without browser speech recognition.',
          );
        } else if (e.error === 'audio-capture')
          pause('Check that your microphone is connected and available.');
        else switchInput();
      };
      rec.onend = () => {
        if (recognition.current !== rec) return;
        recognition.current = null;
        switchInput();
      };
      setPhase('Listening');
      watchdog.current = window.setTimeout(switchInput, 8500);
      rec.start();
    } catch {
      switchInput();
    }
  }

  function finish(current: Turn) {
    if (turn.current !== current || !current.complete || current.pending)
      return;
    if (
      current.blocked &&
      !current.fallback &&
      current.speech &&
      lang !== 'hi-IN'
    ) {
      current.fallback = true;
      current.pending = 1;
      setPhase('Speaking');
      const settle = (ok: boolean) => {
        if (turn.current !== current) return;
        current.blocked = !ok;
        current.pending = 0;
        finish(current);
      };
      device.play(
        current.speech,
        () => settle(true),
        () => settle(false),
      );
      return;
    }
    if (current.blocked) {
      turn.current = null;
      setPhase('Paused');
      setReplay(true);
      setNote('Audio unavailable. Try Play or read the reply here.');
      return;
    }
    turn.current = null;
    if (current.handsFree) {
      restart.current = window.setTimeout(listen, 350);
    } else setPhase('Paused');
  }

  function speak(current: Turn, text: string) {
    if (!text.trim() || current.blocked) return;
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      current.blocked = true;
      return;
    }
    const audio = new SpeechSynthesisUtterance(text.replace(/[*#`]/g, ''));
    audio.lang = lang;
    current.pending++;
    setPhase('Speaking');
    audio.onend = () => {
      if (turn.current !== current || current.blocked) return;
      current.pending--;
      if (!current.pending) window.clearTimeout(playbackTimeout.current);
      if (!current.pending && !current.complete) setPhase('Thinking');
      finish(current);
    };
    const blocked = () => {
      if (turn.current !== current || current.blocked) return;
      window.clearTimeout(playbackTimeout.current);
      current.blocked = true;
      current.pending = 0;
      window.speechSynthesis.cancel();
      finish(current);
    };
    audio.onerror = blocked;
    // Some mobile engines silently reject playback until the user taps Play.
    if (current.pending === 1) {
      playbackTimeout.current = window.setTimeout(blocked, 6000);
      audio.onstart = () => {
        if (turn.current === current)
          window.clearTimeout(playbackTimeout.current);
      };
    }
    try {
      window.speechSynthesis.speak(audio);
    } catch {
      blocked();
    }
  }

  // Speak each completed sentence once, retaining the trailing fragment until the stream finishes.
  useEffect(() => {
    const current = turn.current;
    if (!current || current.complete || status === 'submitted') return;
    if (status === 'error') {
      current.complete = true;
      pause(
        error?.message.includes('rate limited')
          ? 'All free models are busy. Please retry shortly.'
          : 'Could not finish that reply. Please try again.',
      );
      return;
    }
    current.speech = answer;
    setReply(answer);
    current.complete = status === 'ready';
    if (current.complete && !answer.trim()) {
      pause('No answer returned. Please retry.');
      return;
    }
    const rest = answer.slice(current.offset);
    const end = current.complete
      ? rest.length
      : (rest.match(/^[\s\S]*[.!?।。]\s+/)?.[0].length ?? 0);
    if (end) {
      current.offset += end;
      speak(current, rest.slice(0, end));
    }
    finish(current);
    // Only stream updates advance playback. The turn identity guards against stale audio callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, answer, error]);

  const idle = phase === 'Ready' || phase === 'Paused';
  return (
    <dialog
      className="sweep-voice"
      ref={dialog}
      aria-label="Sweep voice conversation"
      onCancel={close}
    >
      <header>
        <span>
          <AudioLines /> Sweep Voice
        </span>
        <select
          aria-label="Speech language"
          disabled={!idle}
          value={lang}
          onChange={(e) => setLang(e.target.value)}
        >
          <option value="en-US">English (US)</option>
          <option value="en-IN">English (India)</option>
          <option value="hi-IN">हिन्दी</option>
        </select>
      </header>
      <section>
        <div className="voice-orb" data-state={phase} aria-hidden>
          <AudioLines size={56} />
        </div>
        <h2 role="status">{phase === 'Ready' ? 'Let’s talk' : phase}</h2>
        <div className="voice-transcript" ref={captions}>
          {!question && (
            <p>Ask about a stock, compare markets or explore a ZIP code.</p>
          )}
          {question && <p>{question}</p>}
          {reply && <strong>{reply}</strong>}
        </div>
        {phase === 'Loading' && (
          <p>
            Preparing on-device recognition. The first download can take a
            minute.
          </p>
        )}
        {note && <p role="alert">{note}</p>}
        {replay && (
          <button
            onClick={() => {
              const current = {
                complete: true,
                pending: 0,
                blocked: false,
                handsFree: false,
                speech: reply,
                offset: reply.length,
              };
              turn.current = current;
              setNote('');
              setReplay(false);
              speak(current, reply);
              finish(current);
            }}
          >
            <Volume2 />
            Play
          </button>
        )}
      </section>
      <footer>
        {idle && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(draft, false);
            }}
          >
            <input
              aria-label="Type a voice question"
              placeholder="Type or use keyboard dictation"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button aria-label="Send voice question" disabled={!draft.trim()}>
              <ArrowUp />
            </button>
          </form>
        )}
        <div className="voice-buttons">
          {canRecord &&
            idle &&
            (window.SpeechRecognition || window.webkitSpeechRecognition) && (
              <button
                onClick={() => {
                  setLocal(!local);
                  setNote('');
                }}
              >
                {local ? 'Browser mic' : 'Device mic'}
              </button>
            )}
          {!supported && !idle && (
            <button onClick={() => pause()}>
              <Pause />
              Pause
            </button>
          )}
          {supported &&
            (idle ? (
              <button
                onClick={() => {
                  try {
                    device.unlock();
                  } catch {
                    /* Native voice may still be available. */
                  }
                  // Initialize mobile speech output in the same user gesture as microphone access.
                  if (
                    window.speechSynthesis &&
                    window.SpeechSynthesisUtterance
                  ) {
                    const warmup = new SpeechSynthesisUtterance(' ');
                    warmup.volume = 0;
                    window.speechSynthesis.speak(warmup);
                  }
                  listen();
                }}
              >
                <Mic />{' '}
                {local
                  ? 'Use device mic'
                  : phase === 'Ready'
                    ? 'Start talking'
                    : 'Resume'}
              </button>
            ) : (
              <button onClick={() => pause()}>
                <Pause />
                Pause
              </button>
            ))}
          {supported && (phase === 'Speaking' || phase === 'Thinking') && (
            <button onClick={listen}>
              <Mic />
              Interrupt
            </button>
          )}
          <button onClick={close} aria-label="End voice conversation">
            <PhoneOff />
          </button>
        </div>
        <small>
          {local
            ? 'Device mic keeps audio local. First download about 65 MB.'
            : 'Browser speech may process audio remotely.'}{' '}
          Transcripts appear in chat. English backup audio may download 21 MB.
          Verify financial figures.
        </small>
      </footer>
    </dialog>
  );
}
