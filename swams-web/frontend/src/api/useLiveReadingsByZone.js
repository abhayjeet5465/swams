import { useEffect, useState } from 'react';
import { socket } from './socket';
import { api } from './client';

// Multi-zone rigs interleave readings from every zone over the one
// 'reading' socket event. useLiveReading() replaces the whole reading on
// each event, which is right for a single-zone setup but makes a 3-zone
// rig look like one sensor whose values jump between zones. This keeps a
// { [zoneName]: reading } map instead, so each zone's card stays put.
export function useLiveReadingsByZone() {
  const [byZone, setByZone] = useState({});
  const [modes, setModes] = useState({});
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    let cancelled = false;

    api
      .getLatestByZone()
      .then((rows) => {
        if (cancelled) return;
        const seed = {};
        rows.forEach((r) => {
          if (r?.zone) seed[r.zone] = r;
        });
        // Only seed zones the socket hasn't already delivered — a live
        // event is always fresher than this initial fetch.
        setByZone((prev) => ({ ...seed, ...prev }));
      })
      .catch(() => {});

    api
      .getZoneModes()
      .then((rows) => {
        if (cancelled) return;
        const seed = {};
        rows.forEach((z) => {
          seed[z.name] = z.mode;
        });
        setModes((prev) => ({ ...seed, ...prev }));
      })
      .catch(() => {});

    const onReading = (data) => {
      if (cancelled || !data?.zone) return;
      setByZone((prev) => ({ ...prev, [data.zone]: data }));
    };
    const onZoneMode = ({ zone, mode }) => {
      if (cancelled || !zone) return;
      setModes((prev) => ({ ...prev, [zone]: mode }));
    };
    const onConnect = () => !cancelled && setConnected(true);
    const onDisconnect = () => !cancelled && setConnected(false);

    socket.on('reading', onReading);
    socket.on('zoneMode', onZoneMode);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      cancelled = true;
      socket.off('reading', onReading);
      socket.off('zoneMode', onZoneMode);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  // Temperature, humidity, rain and flow come from single shared sensors
  // on the device, so any zone's reading carries the same values — take
  // the most recently received one rather than showing it three times.
  const latest = Object.values(byZone).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  )[0] || null;

  return { byZone, modes, setModes, shared: latest, connected };
}
