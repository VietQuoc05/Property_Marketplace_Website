import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;
let currentAuthToken = '';

export const getSocket = (): Socket => {
  if (typeof window === 'undefined') {
    // Server-side guard
    return null as unknown as Socket;
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
  const token = localStorage.getItem('accessToken') || '';

  if (!socket) {
    currentAuthToken = token;
    socket = io(apiUrl, {
      auth: {
        token,
      },
      transports: ['websocket', 'polling'],
      autoConnect: Boolean(token),
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
      console.log('[Socket.IO] Connected:', socket?.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('[Socket.IO] Disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      console.warn('[Socket.IO] Connection error:', error.message);
    });
  } else {
    const tokenChanged = currentAuthToken !== token;
    if (tokenChanged) {
      currentAuthToken = token;
      socket.auth = { token };
      if (!token) {
        if (socket.connected) {
          socket.disconnect();
        }
      } else if (socket.connected) {
        socket.disconnect().connect();
      } else {
        socket.connect();
      }
    } else if (!socket.connected && token) {
      socket.connect();
    }
  }

  return socket;
};

export const updateSocketAuth = (token: string | null) => {
  const normalized = token || '';
  currentAuthToken = normalized;
  if (socket) {
    socket.auth = { token: normalized };
    if (!normalized) {
      if (socket.connected) {
        socket.disconnect();
      }
    } else if (socket.connected) {
      socket.disconnect().connect();
    } else {
      socket.connect();
    }
  }
};

export const disconnectSocket = () => {
  currentAuthToken = '';
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
