import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL;

export function createEventSocket() {
  if (!SOCKET_URL) return null;
  return io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000,
  });
}

export const BACKEND_EVENTS = [
  'INCIDENT_CREATED',
  'INCIDENT_UPDATED',
  'ZONE_UPDATED',
  'ZONE_DIVERSION_ALERT',
  'TASK_UPDATED',
  'VENDOR_UPDATED',
  'DEMO_RESET',
];
