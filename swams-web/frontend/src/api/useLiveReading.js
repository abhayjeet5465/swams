import { useEffect, useState } from 'react';
import { socket } from './socket';
import { api } from './client';

// Pushed over WebSocket instead of polled. Falls back to one REST fetch
// for the very first paint (in case the socket connects a beat late), then
// every update after that arrives instantly via the 'reading' event —
// including the split-second a pump/valve toggle fires, not just on the
// next simulator tick.
export function useLiveReading() {
  const [reading, setReading] = useState(null);
  const [connected, setConnected] = useState(socket.connected);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    api.getLatestReading().then((r) => !cancelled && setReading((prev) => prev || r)).catch(() => {});

    const onReading = (data) => !cancelled && setReading(data);
    const onConnect = () => !cancelled && setConnected(true);
    const onDisconnect = () => !cancelled && setConnected(false);
    const onError = () => !cancelled && setError('Could not reach the backend WebSocket.');

    socket.on('reading', onReading);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);

    return () => {
      cancelled = true;
      socket.off('reading', onReading);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onError);
    };
  }, []);

  return { reading, connected, error };
}
