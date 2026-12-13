import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

const FRAME_MS = 50;
const MAX_STEP_MS = 250; // 기기가 잠깐 멈췄다 돌아와도 한 번에 크게 건너뛰지 않게

/** 게임 시계 하나로 모든 상태를 갱신한다. 앱이 백그라운드로 가면 자동으로 멈춘다 */
export function useLoop(running: boolean, onTick: (dt: number) => void) {
  const cb = useRef(onTick);
  useEffect(() => {
    cb.current = onTick;
  });

  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!running || !foreground) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      cb.current(Math.min(now - last, MAX_STEP_MS));
      last = now;
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [running, foreground]);

  return foreground;
}
