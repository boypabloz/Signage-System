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
        localStorage.setItem('signage_code', signageCode);
        localStorage.setItem('screen_data', JSON.stringify(screenData));
      })
      .catch((err) => {
        console.error('Failed to load screen:', err);
        setError(err.message);
        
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
      console.log('✅ WebSocket connected');
    });

    socketInstance.on('connect_error', (err) => {
      console.error('❌ WebSocket connect_error:', err.message);
    });

    socketInstance.on('disconnect', () => {
      console.log('❌ WebSocket disconnected');
    });

    // Send heartbeat every 30s
    const heartbeatInterval = setInterval(() => {
      if (socketInstance.connected) {
        socketInstance.emit('heartbeat', { timestamp: Date.now() });
        console.log('💓 Heartbeat sent');
      }
    }, 30000);

    // Listen for content update events
    socketInstance.on('content:update', (data) => {
      console.log('📡 Received content update', data);
      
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
      console.log('📡 Received layout:changed', data);
      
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
      console.log('📡 Received queue:call', data);
      console.log('🔍 Checking window.__handleQueueCall:', typeof (window as any).__handleQueueCall);
      
      // Forward to ScreenPlayer component via global handler
      if ((window as any).__handleQueueCall) {
        console.log('✅ Calling __handleQueueCall with data:', data);
        (window as any).__handleQueueCall(data);
      } else {
        console.error('❌ window.__handleQueueCall is not defined!');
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

  // Loading screen
  if (!screen && !error) {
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

  return <ScreenPlayer screen={screen!} apiUrl={API_URL} />;
}

export default App;