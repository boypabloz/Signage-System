import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import ScreenPlayer from './components/ScreenPlayer';
import { Screen } from './types';

// Read from environment variables or use defaults
const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const API_URL = rawApiUrl.trim().replace(/\/+$/, '');

// Support query parameter override: ?code=LOBBY01&token=xxx
const urlParams = new URLSearchParams(window.location.search);
const SIGNAGE_CODE = (urlParams.get('code') || import.meta.env.VITE_SIGNAGE_CODE || '').trim();
const SCREEN_TOKEN = urlParams.get('token') || import.meta.env.VITE_SCREEN_TOKEN || '';

function App() {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [signageCode, setSignageCode] = useState(SIGNAGE_CODE);
  const [inputCode, setInputCode] = useState('');

  useEffect(() => {
    if (!signageCode) return;

    // Validate screen token
    if (!SCREEN_TOKEN) {
      setError('Screen token missing. Add ?token=xxx to URL or set VITE_SCREEN_TOKEN');
      return;
    }

    // Load screen data from API
    setLoading(true);
    fetch(`${API_URL}/api/signage/screens/code/${signageCode}`)
      .then(async (res) => {
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`HTTP ${res.status}: ${text.slice(0, 100)}`);
        }
        return res.json();
      })
      .then((result) => {
        const screenData = result?.data ?? result;
        setScreen(screenData);
        setError(null);
        setLoading(false);
        localStorage.setItem('signage_code', signageCode);
        localStorage.setItem('screen_data', JSON.stringify(screenData));
      })
      .catch((err) => {
        console.error('Failed to load screen:', err);
        setError(err.message);
        setLoading(false);
        
        // Try to load from cache
        const cached = localStorage.getItem('screen_data');
        if (cached) {
          setScreen(JSON.parse(cached));
          setError('Using cached data (offline)');
        }
      });

    // Setup WebSocket connection with screen token
    const socketInstance = io(API_URL, {
      transports: ['websocket', 'polling'],
      query: {
        screenToken: SCREEN_TOKEN,
      },
    });

    setSocket(socketInstance);

    socketInstance.on('connect', () => {
      setIsOnline(true);
    });

    socketInstance.on('connect_error', (err) => {
      console.error('❌ WebSocket connect_error:', err.message);
      setIsOnline(false);
    });

    socketInstance.on('disconnect', () => {
      setIsOnline(false);
    });

    // Send heartbeat every 30s
    const heartbeatInterval = setInterval(() => {
      if (socketInstance.connected) {
        socketInstance.emit('heartbeat', { timestamp: Date.now() });
      }
    }, 30000);

    // Listen for content update events
    socketInstance.on('content:update', (data) => {
      // Reload screen data
      fetch(`${API_URL}/api/signage/screens/code/${signageCode}`)
        .then((res) => res.json())
        .then((result) => {
          const screenData = result?.data ?? result;
          setScreen(screenData);
          localStorage.setItem('screen_data', JSON.stringify(screenData));
        })
        .catch((err) => {
          console.error('Failed to reload screen:', err);
        });
    });

    // Listen for layout changed events
    socketInstance.on('layout:changed', (data) => {
      // Reload screen data
      fetch(`${API_URL}/api/signage/screens/code/${signageCode}`)
        .then((res) => res.json())
        .then((result) => {
          const screenData = result?.data ?? result;
          setScreen(screenData);
          localStorage.setItem('screen_data', JSON.stringify(screenData));
        })
        .catch((err) => {
          console.error('Failed to reload screen:', err);
        });
    });

    // Listen for queue call events
    socketInstance.on('queue:call', (data) => {
      // Forward to ScreenPlayer component via global handler
      if ((window as any).__handleQueueCall) {
        (window as any).__handleQueueCall(data);
      }
    });

    return () => {
      clearInterval(heartbeatInterval);
      socketInstance.disconnect();
    };
  }, [signageCode]);

  // Code input screen
  if (!signageCode) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: '#000',
          color: '#fff',
          gap: '24px',
        }}
      >
        <div style={{ fontSize: '32px', fontWeight: 'bold' }}>
          S7S Digital Signage
        </div>
        <div style={{ fontSize: '18px', opacity: 0.7 }}>
          Enter Signage Code
        </div>
        <input
          type="text"
          placeholder="e.g. L08BY01"
          value={inputCode}
          onChange={(e) => setInputCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && inputCode.trim()) {
              setSignageCode(inputCode.trim());
            }
          }}
          style={{
            padding: '12px 24px',
            fontSize: '24px',
            textAlign: 'center',
            border: '2px solid #666',
            borderRadius: '8px',
            background: '#222',
            color: '#fff',
            width: '300px',
            textTransform: 'uppercase',
          }}
          autoFocus
        />
        <button
          onClick={() => {
            if (inputCode.trim()) {
              setSignageCode(inputCode.trim());
            }
          }}
          style={{
            padding: '12px 48px',
            fontSize: '18px',
            background: '#007bff',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
          }}
        >
          Connect
        </button>
      </div>
    );
  }

  // Loading screen with spinner
  if (loading && !screen) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: '#000',
          color: '#fff',
          fontSize: '24px',
          gap: '24px',
        }}
      >
        <div className="spinner" style={{
          width: '50px',
          height: '50px',
          border: '5px solid rgba(255,255,255,0.1)',
          borderTop: '5px solid #fff',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />
        <style>
          {`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}
        </style>
        <div>Loading Screen...</div>
        <div style={{ fontSize: '16px', opacity: 0.7 }}>
          Code: {signageCode}
        </div>
      </div>
    );
  }

  // Loading screen (old - for backward compatibility)
  if (!screen && !error && !loading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: '#000',
          color: '#fff',
          fontSize: '24px',
          gap: '16px',
        }}
      >
        <div>Loading...</div>
        <div style={{ fontSize: '16px', opacity: 0.7 }}>
          Code: {signageCode}
        </div>
      </div>
    );
  }

  // Error screen
  if (error && !screen) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: '#000',
          color: '#fff',
          fontSize: '24px',
          gap: '16px',
        }}
      >
        <div style={{ color: '#ff4444' }}>❌ Error</div>
        <div style={{ fontSize: '16px', opacity: 0.7, maxWidth: '600px', textAlign: 'center' }}>
          {error}
        </div>
        <button
          onClick={() => {
            setSignageCode('');
            setInputCode('');
            setError(null);
          }}
          style={{
            padding: '12px 24px',
            fontSize: '16px',
            background: '#666',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            marginTop: '16px',
          }}
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <>
      <ScreenPlayer screen={screen!} apiUrl={API_URL} />
      
      {/* Connection status indicator */}
      {!isOnline && (
        <div style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          background: 'rgba(255,0,0,0.8)',
          color: '#fff',
          padding: '8px 16px',
          borderRadius: '8px',
          fontSize: '14px',
          fontWeight: 'bold',
          zIndex: 9999,
        }}>
          🔴 Offline - Reconnecting...
        </div>
      )}
    </>
  );
}

export default App;