import { easeInOut, prefersReducedMotion, runTween, type Tween } from './motion';

const RING_RESTING_RATE = 1;
const RING_HOVER_RATE = 40 / 12;

export function setUpAmbientMotion() {
  const root = document.documentElement;
  const pauseWhileHidden = () => root.classList.toggle('is-still', document.hidden);
  document.addEventListener('visibilitychange', pauseWhileHidden);
  pauseWhileHidden();

  const portrait = document.querySelector<HTMLElement>('[data-portrait]');
  const ring = document.querySelector<SVGElement>('[data-ring]');
  if (!portrait || !ring || !window.matchMedia('(hover: hover)').matches) return;

  let speedTween: Tween | null = null;

  const easeRingTo = (targetRate: number) => {
    const spin = ring.getAnimations().find((animation) => animation instanceof CSSAnimation && animation.animationName === 'ring-spin');
    if (!spin || prefersReducedMotion()) return;
    speedTween?.cancel();
    const startRate = spin.playbackRate;
    speedTween = runTween({
      duration: 600,
      easing: easeInOut,
      update: (eased) => spin.updatePlaybackRate(startRate + (targetRate - startRate) * eased),
    });
  };

  portrait.addEventListener('pointerenter', () => easeRingTo(RING_HOVER_RATE));
  portrait.addEventListener('pointerleave', () => easeRingTo(RING_RESTING_RATE));
}
