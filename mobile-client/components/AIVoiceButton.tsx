import React, { useState, useRef, useEffect } from 'react';

// Type definitions for Web Speech API
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: (event: any) => void;
  onend: (event: any) => void;
  onerror: (event: any) => void;
}

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
    AudioContext: typeof AudioContext;
    webkitAudioContext: typeof AudioContext;
  }
}

interface AIVoiceButtonProps {
  isActive: boolean;
  isPlaying: boolean;
  avatarUrl: string | null;
  onClick: () => void;
  onVoiceResult: (text: string) => void;
}

const AIVoiceButton: React.FC<AIVoiceButtonProps> = ({
  isActive,
  isPlaying,
  avatarUrl,
  onClick,
  onVoiceResult
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [volume, setVolume] = useState(0);
  const [showPulse, setShowPulse] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isPressingRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const transcriptRef = useRef<string>("");

  // Helper to play a short beep sound
  const playBeep = (freq: number) => {
    try {
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch (e) {
      console.error('Failed to play beep', e);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRecording();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const startRecording = async () => {
    if (!isPressingRef.current) return;

    try {
      // 1. Audio Context & Visualization
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Check again if still pressing after permission prompt
      if (!isPressingRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      const analyser = audioCtx.createAnalyser();
      const source = audioCtx.createMediaStreamSource(stream);

      source.connect(analyser);
      analyser.fftSize = 256;

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;
      sourceRef.current = source;

      // Start visualization loop
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        // Calculate average volume
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;
        setVolume(average); // 0-255

        animationFrameRef.current = requestAnimationFrame(updateVolume);
      };
      updateVolume();

      // 2. Speech Recognition
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognitionClass) {
        const recognition = new SpeechRecognitionClass();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'zh-CN'; // Default to Chinese

        recognition.onresult = (event: any) => {
          let currentTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            currentTranscript += event.results[i][0].transcript;
          }
          transcriptRef.current = currentTranscript;
        };

        recognition.onerror = (event: any) => {
          console.error('Speech recognition error', event.error);
          stopRecording();
        };

        recognition.onend = () => {
          // Will be handled in stopRecording or naturally
        };

        recognitionRef.current = recognition;
        recognition.start();
      }

      setIsRecording(true);
      setShowPulse(true);

      // Haptic feedback if available
      if (navigator.vibrate) navigator.vibrate(50);
      playBeep(800); // Start beep

    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("无法访问麦克风，请检查权限。");
    }
  };

  const stopRecording = () => {
    if (!isRecording) return;

    // Stop Audio
    if (sourceRef.current) {
      sourceRef.current.mediaStream.getTracks().forEach(track => track.stop());
      sourceRef.current.disconnect();
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    // Stop Recognition
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    // Submit Result
    if (transcriptRef.current) {
      onVoiceResult(transcriptRef.current);
      transcriptRef.current = "";
    }

    setIsRecording(false);
    setShowPulse(false);
    setVolume(0);

    // Haptic feedback
    if (navigator.vibrate) navigator.vibrate([50, 50, 50]);
    playBeep(400); // End beep
  };

  const handlePointerDown = (e: React.PointerEvent | React.TouchEvent) => {
    // Prevent multiple triggers from pointer/touch events
    if (isPressingRef.current) return;
    isPressingRef.current = true;

    // Clear any existing timer just in case
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      if (isPressingRef.current) {
        startRecording();
      }
      timerRef.current = null;
    }, 500);
  };

  const handlePointerUp = (e: React.PointerEvent | React.TouchEvent) => {
    if (!isPressingRef.current) return;
    isPressingRef.current = false;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;

      // If we cleared the timer before it fired, it's a short click
      if (!isRecording) {
        onClick();
      }
    } else if (isRecording) {
      // If timer already fired and we are recording, stop it
      stopRecording();
    }
  };

  const handlePointerLeave = () => {
    if (!isPressingRef.current) return;
    isPressingRef.current = false;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (isRecording) {
      stopRecording();
    }
  };

  // Calculate dynamic scale based on volume
  const volumeScale = 1 + (volume / 255) * 0.5; // Scale from 1.0 to 1.5

  return (
    <div
      className="relative -top-4 flex flex-col items-center justify-center transition-all duration-300 select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      // Add touch events for better mobile support if pointer events are spotty
      onTouchStart={handlePointerDown as any}
      onTouchEnd={handlePointerUp as any}
    >
      {/* Pulse Animation Layer */}
      {showPulse && (
        <>
          <div className="absolute inset-0 rounded-full bg-blue-500 opacity-20 animate-[ping_1.5s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
          <div className="absolute inset-[-10px] rounded-full bg-blue-400 opacity-10 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
        </>
      )}

      <div
        className={`w-20 h-20 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 overflow-hidden relative ${isActive || isRecording
            ? 'bg-blue-600 scale-110 shadow-blue-500/50'
            : 'bg-gradient-to-tr from-indigo-600 to-purple-600 shadow-indigo-500/30'
          }`}
        style={{
          transform: isRecording ? `scale(${volumeScale})` : undefined
        }}
      >
        {/* Recording Visuals (Wave) */}
        {isRecording ? (
          <div className="flex items-center justify-center gap-1 h-10 w-full px-4">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1.5 bg-white rounded-full transition-all duration-75"
                style={{
                  height: `${Math.max(20, Math.min(100, volume * (Math.random() + 0.5)))}%`,
                  opacity: 0.8 + (volume / 500)
                }}
              />
            ))}
          </div>
        ) : (
          // Existing Content
          <>
            {/* Vinyl Record Effect when Playing */}
            {isPlaying && (
              <div className="absolute inset-0 animate-[spin_3s_linear_infinite] opacity-30">
                <div className="absolute inset-2 border-2 border-white/20 rounded-full"></div>
                <div className="absolute inset-4 border-2 border-white/20 rounded-full"></div>
                <div className="absolute inset-6 border-2 border-white/20 rounded-full"></div>
              </div>
            )}

            {/* AI Icon / Waveform (Playing) */}
            {isPlaying ? (
              <div className="flex items-end justify-center space-x-1 h-8 mb-1">
                <div className="w-1 bg-white animate-[bounce_1s_infinite] h-3"></div>
                <div className="w-1 bg-white animate-[bounce_1.2s_infinite] h-6"></div>
                <div className="w-1 bg-white animate-[bounce_0.8s_infinite] h-4"></div>
                <div className="w-1 bg-white animate-[bounce_1.1s_infinite] h-5"></div>
                <div className="w-1 bg-white animate-[bounce_0.9s_infinite] h-2"></div>
              </div>
            ) : (
              avatarUrl ? (
                <img src={avatarUrl} alt="AI Avatar" className="w-full h-full object-cover relative z-10" />
              ) : (
                <i className={`fas fa-robot text-white text-3xl relative z-10`}></i>
              )
            )}
          </>
        )}
      </div>

      {/* Tooltip/Hint when recording */}
      {isRecording && (
        <div className="absolute -top-12 bg-black/80 text-white text-xs px-2 py-1 rounded backdrop-blur-sm whitespace-nowrap">
          松开结束
        </div>
      )}
    </div>
  );
};

export default AIVoiceButton;
