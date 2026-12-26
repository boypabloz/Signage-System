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
    console.log('🎯 handleQueueCall triggered:', event);
    const { slotNumber, loketName, currentNumber } = event;

    // Update queue slots
    setQueueSlots((prev) => {
      console.log('📊 Current queue slots:', prev);
      const existing = prev.find((s) => s.slotNumber === slotNumber);
      
      if (existing) {
        console.log('✏️ Updating existing slot', slotNumber);
        return prev.map((s) =>
          s.slotNumber === slotNumber
            ? { ...s, loketName, currentNumber, updatedAt: new Date().toISOString() }
            : s
        );
      } else {
        console.log('➕ Adding new slot', slotNumber);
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

    // Text-to-speech
    try {
      speakQueueNumber(currentNumber, loketName);
    } catch (error) {
      console.warn('TTS not available (browser security policy):', error);
      // TTS is optional - continue without it
    }
  };

  // Expose handler for parent component
  useEffect(() => {
    // Store handler in window for external access
    (window as any).__handleQueueCall = handleQueueCall;
    console.log('✅ Registered window.__handleQueueCall');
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
            console.log('✅ Loaded existing queue slots:', config.queueSlots.length, config.queueSlots);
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
      console.log('✅ User interacted - Enabling audio...');
      
      // Unlock Web Speech API by speaking empty text
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance('');
        utterance.volume = 0; // Silent
        window.speechSynthesis.speak(utterance);
        console.log('✅ Speech API unlocked');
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
