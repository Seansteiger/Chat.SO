import { useEffect, useState, useRef } from 'react';
import { useAuth } from './useAuth.js';
import { ConvexSocketBridge } from '../services/convexSocket.js';

export function useSocket() {
  const { user, isAuthenticated } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const bridgeRef = useRef<ConvexSocketBridge | null>(null);
  const userId = user?.id;
  const displayNameRef = useRef<string>(user?.displayName || '');
  displayNameRef.current = user?.displayName || '';

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      if (bridgeRef.current) {
        bridgeRef.current.destroy();
        bridgeRef.current = null;
        setIsConnected(false);
      }
      return;
    }

    const bridge = new ConvexSocketBridge(userId, displayNameRef.current);
    bridgeRef.current = bridge;
    setIsConnected(true);

    return () => {
      bridge.destroy();
      bridgeRef.current = null;
      setIsConnected(false);
    };
  }, [userId, isAuthenticated]);

  return {
    socket: bridgeRef.current as any,
    isConnected,
  };
}
