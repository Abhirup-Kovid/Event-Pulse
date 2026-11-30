import { Server } from 'socket.io';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`[socket] client connected: ${socket.id}`);
    socket.on('disconnect', () => {
      console.log(`[socket] client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function emitEvent(eventName, payload) {
  if (!io) {
    console.warn(`[socket] emitEvent("${eventName}") called before io initialized; no-op.`);
    return;
  }

  const message = {
    event: eventName,
    payload,
    timestamp: new Date().toISOString(),
  };

  io.emit(eventName, message);
  io.emit('event_update', message);
}

export { io };
