import { useRef, useCallback } from 'react';

export const useNotification = () => {
    const audioRef = useRef(null);

    const playSound = useCallback(() => {
        try {
            if (!audioRef.current) {
                audioRef.current = new Audio('/notification.mp3');
                audioRef.current.volume = 0.5;
            }
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => { });
        } catch { }
    }, []);

    const showBrowserNotification = useCallback((title, body) => {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, {
                body,
                icon: '/favicon.ico',
                badge: '/favicon.ico',
            });
        }
    }, []);

    const requestPermission = useCallback(async () => {
        if ('Notification' in window && Notification.permission === 'default') {
            await Notification.requestPermission();
        }
    }, []);

    return { playSound, showBrowserNotification, requestPermission };
};