export type Easing = (progress: number) => number;

export interface Tween {
  finished: Promise<boolean>;
  cancel(): void;
}

interface TweenOptions {
  duration: number;
  easing: Easing;
  delay?: number;
  update: (eased: number) => void;
}

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

export const prefersReducedMotion = () => reducedMotionQuery.matches;

export const easeOut: Easing = (t) => 1 - Math.pow(1 - t, 4);

export const easeIn: Easing = (t) => t * t * t;

export const easeInOut: Easing = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const BACK_OVERSHOOT = 1.4;

export const backOut: Easing = (t) => 1 + (BACK_OVERSHOOT + 1) * Math.pow(t - 1, 3) + BACK_OVERSHOOT * Math.pow(t - 1, 2);

export function runTween({ duration, easing, delay = 0, update }: TweenOptions): Tween {
  let settle: (completed: boolean) => void = () => {};
  const finished = new Promise<boolean>((resolve) => {
    settle = resolve;
  });

  if (duration <= 0 || prefersReducedMotion()) {
    update(1);
    settle(true);
    return { finished, cancel: () => {} };
  }

  const startTime = performance.now() + delay;
  let frame = 0;
  let isRunning = true;

  const step = (now: number) => {
    const progress = Math.min(Math.max((now - startTime) / duration, 0), 1);
    update(easing(progress));
    if (progress < 1) {
      frame = requestAnimationFrame(step);
      return;
    }
    isRunning = false;
    settle(true);
  };
  frame = requestAnimationFrame(step);

  return {
    finished,
    cancel: () => {
      if (!isRunning) return;
      isRunning = false;
      cancelAnimationFrame(frame);
      settle(false);
    },
  };
}
