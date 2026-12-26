import { useEffect, useState, useRef } from 'react';
import { Screen, QueueSlot, QueueCallEvent } from '../types';
import ZoneRenderer from './ZoneRenderer';
import { speakQueueNumber } from '../utils/tts';

interface Props {
  screen: Screen;
  apiUrl: string;
}

function ScreenPlayer({ screen, apiUrl }: Props) {
  const [scale, setScale] = useState(1);
  const [queueSlots, setQueueSlots] = useState<QueueSlot[]>([]);
  const [highlightedSlot, setHighlightedSlot] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const playNotificationSound = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    const ctx = audioContextRef.current;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.5);
  };

  // Auto-scale to fit screen
  useEffect(() => {
    const updateScale = () => {
      const scaleX = window.innerWidth / 1920;
      const scaleY = window.innerHeight / 1080;
      setScale(Math.min(scaleX, scaleY));
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Handle queue updates
  const handleQueueCall = (event: QueueCallEvent) => {
    const { slotNumber, loketName, currentNumber } = event;

    // Update queue slots
    setQueueSlots((prev) => {
      const existing = prev.find((s) => s.slotNumber === slotNumber);
      
      if (existing) {
        return prev.map((s) =>
          s.slotNumber === slotNumber
            ? { ...s, loketName, currentNumber, updatedAt: new Date().toISOString() }
            : s
        );
      } else {
        return [
          ...prev,
          {
            id: Date.now(),
            clientId: screen.signageCode || (screen as any).code || 'UNKNOWN',
            slotNumber,
            loketName,
            currentNumber,
            updatedAt: new Date().toISOString(),
          },
        ].sort((a, b) => a.slotNumber - b.slotNumber);
      }
    });

    // Highlight animation
    setHighlightedSlot(slotNumber);
    setTimeout(() => setHighlightedSlot(null), 5000);

    // Audio notification
    try {
      playNotificationSound();
    } catch (error) {
      console.warn('Audio notification failed:', error);
    }
  };

  // Expose handler for parent component
  useEffect(() => {
    (window as any).__handleQueueCall = handleQueueCall;
  }, []);

  // Fetch existing queue slots on mount
  useEffect(() => {
    const fetchQueueSlots = async () => {
      try {
        const clientId = (screen as any).code || screen.signageCode;
        if (!clientId) return;

        const response = await fetch(`${apiUrl}/api/signage/${clientId}`);
        if (response.ok) {
          const result = await response.json();
          const config = result.data || result;
          
          if (config.queueSlots && Array.isArray(config.queueSlots)) {
            setQueueSlots(config.queueSlots);
          }
        }
      } catch (error) {
        console.error('Failed to fetch queue slots:', error);
      }
    };

    fetchQueueSlots();
  }, [screen, apiUrl]);

  // Enable audio on first user interaction
  useEffect(() => {
    const enableAudio = () => {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
      }
    };

    document.addEventListener('click', enableAudio, { once: true });
    document.addEventListener('keydown', enableAudio, { once: true });
    document.addEventListener('touchstart', enableAudio, { once: true });

    return () => {
      document.removeEventListener('click', enableAudio);
      document.removeEventListener('keydown', enableAudio);
      document.removeEventListener('touchstart', enableAudio);
    };
  }, []);

  if (!screen.activeLayout) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          background: '#000',
          color: '#fff',
          fontSize: '24px',
          gap: '16px',
        }}
      >
        <div>⚠️ No Active Layout</div>
        <div style={{ fontSize: '16px', opacity: 0.7 }}>
          Screen: {screen.name} ({screen.signageCode})
        </div>
      </div>
    );
  }

  const zones = screen.activeLayout.zones || [];

  return (
    <div
      ref={containerRef}
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        background: '#000',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 1920,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          background: '#000',
        }}
      >
        {/* Render all zones */}
        {zones.map((zone) => (
          <ZoneRenderer
            key={zone.id}
            zone={zone}
            apiUrl={apiUrl}
            queueSlots={queueSlots}
            highlightedSlot={highlightedSlot}
          />
        ))}

        {/* Debug info (top-right corner) */}
        <div
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            background: 'rgba(0,0,0,0.7)',
            color: '#fff',
            padding: '8px 12px',
            borderRadius: '4px',
            fontSize: '12px',
            zIndex: 9999,
          }}
        >
          <div>Screen: {screen.signageCode}</div>
          <div>Layout: {screen.activeLayout.name}</div>
          <div>Zones: {zones.length}</div>
        </div>
      </div>
    </div>
  );
}

export default ScreenPlayer;
