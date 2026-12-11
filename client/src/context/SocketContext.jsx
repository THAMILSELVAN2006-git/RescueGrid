/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { notificationApi } from '../api/userApi';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const toast = useToast();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await notificationApi.list({ limit: 1 });
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore transient poll failures
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      setUnreadCount(0);
      return;
    }

    refreshUnreadCount();

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notification:new', (notif) => {
      setUnreadCount((c) => c + 1);
      toast.info(notif.message, notif.title);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, token, refreshUnreadCount, toast]);

  const subscribe = useCallback((eventName, handler) => {
    const socket = socketRef.current;
    if (!socket) return () => {};
    socket.on(eventName, handler);
    return () => socket.off(eventName, handler);
  }, []);

  const joinEmergencyRoom = useCallback((emergencyId) => {
    if (socketRef.current && emergencyId) {
      socketRef.current.emit('emergency:join', emergencyId);
    }
  }, []);

  const leaveEmergencyRoom = useCallback((emergencyId) => {
    if (socketRef.current && emergencyId) {
      socketRef.current.emit('emergency:leave', emergencyId);
    }
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        subscribe,
        joinEmergencyRoom,
        leaveEmergencyRoom,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
