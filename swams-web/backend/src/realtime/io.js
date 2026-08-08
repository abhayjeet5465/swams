let ioInstance = null;

export function setIO(io) {
  ioInstance = io;
}

export function getIO() {
  return ioInstance;
}

// Safe emit — no-ops if sockets aren't set up yet (e.g. during tests).
export function emitEvent(event, payload) {
  if (ioInstance) ioInstance.emit(event, payload);
}
