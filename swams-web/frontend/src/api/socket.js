import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

// One shared socket for the whole app — every page that needs live data
// subscribes to this instead of opening its own connection.
export const socket = io(SOCKET_URL, { autoConnect: true });
