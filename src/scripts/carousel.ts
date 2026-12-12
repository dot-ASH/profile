import { backOut, easeIn, easeInOut, easeOut, prefersReducedMotion, runTween, type Easing, type Tween } from './motion';

interface Geometry {
  isDesktop: boolean;
  centerX: number;
  centerY: number;
  radius: number;
  wheelSize: number;
  stepDegrees: number;
  sizesByDistance: number[];
  opacitiesByDistance: number[];
  labelOffset: number;
}

interface Point {
  x: number;
  y: number;
}

interface Gesture {
  pointerId: number;
  origin: 'trigger' | 'dialog';
  startX: number;
  startY: number;
  dragAnchorX: number;
  dragStartRotation: number;
  moved: boolean;
  tappedIndex: number | null;
  startedOutsideWheel: boolean;
  withModifierKey: boolean;
  cancelledCountdown: boolean;
}

interface Countdown {
  index: number;
  secondsLeft: number;
  timer: number;
  progress: Animation | null;
}

type CarouselState = 'closed' | 'opening' | 'open' | 'closing';

const DRAG_THRESHOLD = 8;
const CANCEL_DISTANCE = 80;
const MOBILE_WHEEL_BOTTOM_GAP = 8;
const HOVER_INTENT_DELAY = 120;
const HOVER_CLOSE_DELAY = 350;
const HOVER_CLOSE_MARGIN = 40;
const SCROLL_DELTA_PER_STEP = 60;
const DESKTOP_WHEEL_SIZE = 520;
const COUNTDOWN_SECONDS = 3;
const SLOT_FILLED_TOLERANCE = 0.12;

const desktopQuery = window.matchMedia('(min-width: 1024px)');
const hoverOpensQuery = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');

const wrapIndex = (value: number, count: number) => ((value % count) + count) % count;

const signedOffset = (index: number, rotation: number, count: number) => {
  const offset = wrapIndex(index - rotation, count);
  return offset >= count / 2 ? offset - count : offset;
};

const interpolateByDistance = (table: number[], distance: number) => {
  const lower = Math.min(Math.floor(distance), table.length - 2);
  const fraction = Math.min(distance - lower, 1);
  return table[lower] + (table[lower + 1] - table[lower]) * fraction;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const centerOf = (element: Element): Point => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

const hasModifierKey = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export function setUpLinkCarousel() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-carousel]');
  const trigger = document.querySelector<HTMLElement>('[data-links-trigger]');
  const stack = document.querySelector<HTMLElement>('[data-links-stack]');
  const layoutAnchor = document.querySelector<HTMLElement>('[data-carousel-anchor]');
  if (!dialog || !trigger || !stack) return;

  const dim = dialog.querySelector<HTMLElement>('[data-carousel-dim]')!;
  const wheel = dialog.querySelector<HTMLElement>('[data-carousel-wheel]')!;
  const orbit = dialog.querySelector<HTMLElement>('[data-carousel-orbit]')!;
  const label = dialog.querySelector<HTMLElement>('[data-carousel-label]')!;
  const currentLabel = dialog.querySelector<HTMLElement>('[data-carousel-current]')!;
  const nameLabel = dialog.querySelector<HTMLElement>('[data-carousel-name]')!;
  const handleLabel = dialog.querySelector<HTMLElement>('[data-carousel-handle]')!;
  const closeButton = dialog.querySelector<HTMLButtonElement>('[data-carousel-close]')!;
  const chevrons = [...dialog.querySelectorAll<HTMLElement>('[data-carousel-chevron]')];
  const items = [...dialog.querySelectorAll<HTMLAnchorElement>('[data-carousel-item]')];
  const glows = items.map((item) => item.querySelector<HTMLElement>('[data-carousel-glow]')!);
  const countLabels = items.map((item) => item.querySelector<HTMLElement>('[data-carousel-count]')!);
  const progressBar = dialog.querySelector<SVGCircleElement>('[data-carousel-progress]')!;
  const cancelButton = dialog.querySelector<HTMLButtonElement>('[data-carousel-cancel]')!;
  const bubbles = items.map((item) => item.querySelector<HTMLElement>('.carousel__bubble')!);
  const stackSlots = [...stack.children];
  const count = items.length;

  let state: CarouselState = 'closed';
  let rotation = Number(dialog.dataset.initialIndex ?? 0);
  let selectedIndex = wrapIndex(Math.round(rotation), count);
  let geometry = measureGeometry();
  let presence = 0;
  let wheelHiddenScale = 0.6;
  let unfoldProgress = new Array<number>(count).fill(0);
  let originPoints: Point[] = items.map(() => ({ x: 0, y: 0 }));
  let originSize = 38;
  let cancelLevel = 0;
  let rotationTween: Tween | null = null;
  let presenceTweens: Tween[] = [];
  let gesture: Gesture | null = null;
  let hasTaughtDrag = false;
  let countdown: Countdown | null = null;
  let manualOpenIndex: number | null = null;
  let isSlotFilled = false;
  let rotationTarget: number | null = null;
  let openedByHover = false;
  let isHoverArmed = true;
  let hoverIntentTimer = 0;
  let hoverCloseTimer = 0;
  let scrollAccumulator = 0;
  let lastPointer: Point | null = null;
  let isFocusingFromCode = false;

  function measureGeometry(): Geometry {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    if (desktopQuery.matches) {
      const scale = Math.min(1, (viewportHeight - 80) / DESKTOP_WHEEL_SIZE);
      const anchorRect = layoutAnchor?.getBoundingClientRect();
      return {
        isDesktop: true,
        centerX: anchorRect ? anchorRect.left + anchorRect.width / 2 : viewportWidth * 0.74,
        centerY: viewportHeight / 2,
        radius: 200 * scale,
        wheelSize: DESKTOP_WHEEL_SIZE * scale,
        stepDegrees: 60,
        sizesByDistance: [84, 56, 56, 56].map((size) => size * scale),
        opacitiesByDistance: [1, 1, 0.7, 0.5],
        labelOffset: -label.offsetHeight / 2,
      };
    }
    return {
      isDesktop: false,
      centerX: viewportWidth / 2,
      centerY: viewportHeight - MOBILE_WHEEL_BOTTOM_GAP,
      radius: 200,
      wheelSize: 480,
      stepDegrees: 38,
      sizesByDistance: [70, 50, 44, 44],
      opacitiesByDistance: [1, 1, 0.5, 0],
      labelOffset: -150,
    };
  }

  function applyGeometry() {
    geometry = measureGeometry();
    const style = dialog!.style;
    style.setProperty('--cx', `${geometry.centerX}px`);
    style.setProperty('--cy', `${geometry.centerY}px`);
    style.setProperty('--wheel-size', `${geometry.wheelSize}px`);
    style.setProperty('--orbit-radius', `${geometry.radius}px`);
    style.setProperty('--item-size', `${geometry.sizesByDistance[0]}px`);
    style.setProperty('--label-offset', `${geometry.labelOffset}px`);
  }

  function measureOrigins() {
    const moreSlot = stackSlots[stackSlots.length - 1];
    originPoints = items.map((_, index) => centerOf(stackSlots[index] && index < stackSlots.length - 1 ? stackSlots[index] : moreSlot));
    originSize = stackSlots[0]?.getBoundingClientRect().width ?? 38;
  }

  function render() {
    const itemSize = geometry.sizesByDistance[0];
    const lift = geometry.isDesktop ? 0 : (1 - presence) * 80;
    const wheelScale = wheelHiddenScale + (1 - wheelHiddenScale) * presence;

    dim.style.opacity = String(presence);
    wheel.style.opacity = String(Math.min(1, presence * 1.4));
    wheel.style.transform = `translateY(${lift}px) scale(${wheelScale})`;
    orbit.style.transform = `rotate(${-rotation * geometry.stepDegrees}deg)`;

    items.forEach((item, index) => {
      const offset = signedOffset(index, rotation, count);
      const distance = Math.abs(offset);
      const angle = (offset * geometry.stepDegrees * Math.PI) / 180;
      const restingX = geometry.centerX + geometry.radius * Math.sin(angle);
      const restingY = geometry.centerY - geometry.radius * Math.cos(angle) + lift;
      const restingSize = interpolateByDistance(geometry.sizesByDistance, distance);
      const restingOpacity = interpolateByDistance(geometry.opacitiesByDistance, distance);
      const progress = unfoldProgress[index];
      const origin = originPoints[index];
      const x = origin.x + (restingX - origin.x) * progress;
      const y = origin.y + (restingY - origin.y) * progress;
      const size = originSize + (restingSize - originSize) * progress;
      const opacity = restingOpacity * clamp(progress * 2, 0, 1);
      const emphasis = Math.max(0, 1 - distance);

      item.style.transform = `translate3d(${x - itemSize / 2}px, ${y - itemSize / 2}px, 0) scale(${size / itemSize})`;
      item.style.opacity = String(opacity);
      item.style.zIndex = String(10 - Math.round(distance));
      item.style.pointerEvents = opacity < 0.15 ? 'none' : '';
      glows[index].style.opacity = String(emphasis * (1 - cancelLevel) * progress);
    });

    const slotFilled = Math.abs(rotation - Math.round(rotation)) < SLOT_FILLED_TOLERANCE && cancelLevel < 1;
    if (slotFilled !== isSlotFilled) {
      isSlotFilled = slotFilled;
      dialog!.classList.toggle('is-slot-filled', slotFilled);
    }
  }

  function showSelectedLabel(slideDirection: number) {
    const item = items[selectedIndex];
    nameLabel.textContent = item.dataset.name ?? '';
    handleLabel.textContent = item.dataset.handle ?? '';
    if (prefersReducedMotion() || !dialog!.classList.contains('is-label-visible') || slideDirection === 0) return;
    currentLabel.animate(
      [
        { opacity: 0, transform: `translateX(${slideDirection * 8}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 160, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }

  function syncSelection(rotationDelta: number) {
    const nearestIndex = wrapIndex(Math.round(rotation), count);
    if (nearestIndex === selectedIndex) return;
    selectedIndex = nearestIndex;
    showSelectedLabel(Math.sign(rotationDelta));
    if (gesture?.moved) navigator.vibrate?.(6);
  }

  function animateRotationTo(target: number, duration: number, easing: Easing) {
    rotationTween?.cancel();
    rotationTarget = target;
    const from = rotation;
    rotationTween = runTween({
      duration,
      easing,
      update: (eased) => {
        const previous = rotation;
        rotation = from + (target - from) * eased;
        syncSelection(rotation - previous);
        render();
      },
    });
    void rotationTween.finished.then(() => {
      if (rotationTarget === target) rotationTarget = null;
    });
    return rotationTween.finished;
  }

  function focusItem(index: number, showFocusRing: boolean) {
    isFocusingFromCode = true;
    items[index].focus({ preventScroll: true, focusVisible: showFocusRing } as FocusOptions);
    isFocusingFromCode = false;
  }

  function rotateToIndex(index: number) {
    const base = Math.round(rotation);
    const target = base + signedOffset(index, base, count);
    void animateRotationTo(target, 320, easeInOut);
  }

  function rotateBy(step: number, showFocusRing: boolean) {
    const target = (rotationTarget ?? Math.round(rotation)) + step;
    void animateRotationTo(target, 320, easeInOut);
    focusItem(wrapIndex(target, count), showFocusRing);
  }

  function clearHoverTimers() {
    window.clearTimeout(hoverIntentTimer);
    window.clearTimeout(hoverCloseTimer);
    hoverIntentTimer = 0;
    hoverCloseTimer = 0;
  }

  function isPointOverTrigger(point: Point | null) {
    if (!point) return false;
    const rect = trigger!.getBoundingClientRect();
    return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
  }

  function pulseSelected(index: number) {
    if (prefersReducedMotion()) return Promise.resolve();
    glows[index].animate(
      [
        { transform: 'scale(1)', opacity: 1 },
        { transform: 'scale(1.6)', opacity: 0 },
      ],
      { duration: 240, easing: 'ease-out' },
    );
    return bubbles[index]
      .animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
        duration: 240,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      })
      .finished.then(() => undefined);
  }

  const opensMailApp = (index: number) => items[index].href.startsWith('mailto:');

  function showCount(index: number, seconds: number) {
    countLabels[index].textContent = String(seconds);
    if (prefersReducedMotion()) return;
    countLabels[index].animate([{ transform: 'scale(1.35)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], {
      duration: 240,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  }

  function clearCountdown() {
    if (!countdown) return;
    const { index, timer, progress } = countdown;
    window.clearInterval(timer);
    progress?.cancel();
    items[index].classList.remove('is-counting');
    countLabels[index].textContent = '';
    dialog!.classList.remove('is-counting');
    countdown = null;
    showSelectedLabel(0);
  }

  function cancelCountdown() {
    if (!countdown) return false;
    const { index } = countdown;
    clearCountdown();
    focusItem(index, false);
    return true;
  }

  function clearManualOpen() {
    if (manualOpenIndex === null) return;
    manualOpenIndex = null;
    showSelectedLabel(0);
  }

  function launch(index: number) {
    const destination = items[index].href;
    if (opensMailApp(index)) {
      window.location.assign(destination);
      void close();
      return;
    }
    const openedTab = window.open(destination, '_blank');
    if (openedTab) {
      openedTab.opener = null;
      void close();
      return;
    }
    manualOpenIndex = index;
    handleLabel.textContent = 'Tap the icon to open';
    focusItem(index, true);
  }

  function startCountdown(index: number, showFocusRing: boolean) {
    clearCountdown();
    clearManualOpen();
    items[index].classList.add('is-counting');
    dialog!.classList.add('is-counting');
    handleLabel.textContent = opensMailApp(index) ? 'Opening your mail app' : 'Opening in a new tab';
    showCount(index, COUNTDOWN_SECONDS);
    const progress = prefersReducedMotion()
      ? null
      : progressBar.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], {
          duration: COUNTDOWN_SECONDS * 1000,
          easing: 'linear',
          fill: 'forwards',
        });
    const timer = window.setInterval(() => {
      if (!countdown) return;
      countdown.secondsLeft -= 1;
      if (countdown.secondsLeft > 0) {
        showCount(countdown.index, countdown.secondsLeft);
        return;
      }
      const launchingIndex = countdown.index;
      clearCountdown();
      launch(launchingIndex);
    }, 1000);
    countdown = { index, secondsLeft: COUNTDOWN_SECONDS, timer, progress };
    cancelButton.focus({ preventScroll: true, focusVisible: showFocusRing } as FocusOptions);
  }

  async function openLink(index: number) {
    if (countdown) return;
    await pulseSelected(index);
    if (state === 'open' || state === 'opening') startCountdown(index, false);
  }

  async function snapToNearest() {
    const target = Math.round(rotation);
    const completed = await animateRotationTo(target, 180, backOut);
    return completed ? wrapIndex(target, count) : null;
  }

  function teachDrag() {
    if (hasTaughtDrag || prefersReducedMotion()) return;
    hasTaughtDrag = true;
    chevrons.forEach((chevron) => {
      const direction = chevron.dataset.carouselChevron === 'left' ? -1 : 1;
      const nudged = `translateX(${direction * 6}px)`;
      chevron.animate([{ transform: 'none' }, { transform: nudged }, { transform: 'none' }, { transform: nudged }, { transform: 'none' }], {
        duration: 900,
        easing: 'ease-in-out',
      });
    });
  }

  function cancelPresenceTweens() {
    presenceTweens.forEach((tween) => tween.cancel());
    presenceTweens = [];
  }

  function open(source: 'pointer' | 'keyboard') {
    if (state === 'open' || state === 'opening') return;
    cancelPresenceTweens();
    state = 'opening';
    document.documentElement.classList.add('is-carousel-open');
    trigger!.setAttribute('aria-expanded', 'true');
    dialog!.classList.remove('is-label-visible');
    isFocusingFromCode = true;
    dialog!.showModal();
    isFocusingFromCode = false;
    applyGeometry();
    measureOrigins();
    presence = 0;
    wheelHiddenScale = 0.6;
    cancelLevel = 0;
    unfoldProgress = unfoldProgress.map(() => 0);
    showSelectedLabel(0);
    render();
    focusItem(selectedIndex, source === 'keyboard');

    const wheelTween = runTween({
      duration: 420,
      easing: easeOut,
      update: (eased) => {
        presence = eased;
        render();
      },
    });
    const itemTweens = items.map((_, index) =>
      runTween({
        delay: index * 30,
        duration: 420,
        easing: backOut,
        update: (eased) => {
          unfoldProgress[index] = eased;
          render();
        },
      }),
    );
    presenceTweens = [wheelTween, ...itemTweens];

    void Promise.all(presenceTweens.map((tween) => tween.finished)).then((results) => {
      if (state !== 'opening' || results.includes(false)) return;
      state = 'open';
      presenceTweens = [];
      dialog!.classList.add('is-label-visible');
      window.setTimeout(teachDrag, 240);
    });
  }

  async function close(immediately = false) {
    if (state === 'closed' || state === 'closing') return;
    state = 'closing';
    clearCountdown();
    manualOpenIndex = null;
    cancelPresenceTweens();
    endGesture();
    dialog!.classList.remove('is-label-visible');
    wheelHiddenScale = 0.8;
    cancelLevel = 0;
    measureOrigins();

    if (!immediately) {
      const presenceAtStart = presence;
      const unfoldAtStart = [...unfoldProgress];
      const closing = runTween({
        duration: 240,
        easing: easeIn,
        update: (eased) => {
          presence = presenceAtStart * (1 - eased);
          unfoldProgress = unfoldAtStart.map((value) => value * (1 - eased));
          render();
        },
      });
      presenceTweens = [closing];
      await closing.finished;
    }
    finishClosing();
  }

  function finishClosing() {
    if (state === 'closed') return;
    clearHoverTimers();
    openedByHover = false;
    isHoverArmed = !isPointOverTrigger(lastPointer);
    scrollAccumulator = 0;
    rotationTween?.cancel();
    rotationTarget = null;
    rotation = selectedIndex;
    state = 'closed';
    presenceTweens = [];
    if (dialog!.open) dialog!.close();
    document.documentElement.classList.remove('is-carousel-open');
    trigger!.setAttribute('aria-expanded', 'false');
    trigger!.focus({ preventScroll: true });
  }

  function isOutsideWheel(x: number, y: number) {
    return Math.hypot(x - geometry.centerX, y - geometry.centerY) > geometry.wheelSize / 2;
  }

  function beginGesture(event: PointerEvent, origin: Gesture['origin']) {
    if (gesture) return;
    const tappedItem = (event.target as Element | null)?.closest<HTMLAnchorElement>('[data-carousel-item]');
    const tappedIndex = tappedItem ? items.indexOf(tappedItem) : null;
    const cancelledCountdown = cancelCountdown();
    if (tappedIndex === null || tappedIndex !== manualOpenIndex) clearManualOpen();
    gesture = {
      pointerId: event.pointerId,
      origin,
      startX: event.clientX,
      startY: event.clientY,
      dragAnchorX: event.clientX,
      dragStartRotation: rotation,
      moved: false,
      tappedIndex,
      startedOutsideWheel: origin === 'dialog' && !tappedItem && isOutsideWheel(event.clientX, event.clientY),
      withModifierKey: hasModifierKey(event),
      cancelledCountdown,
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
  }

  function endGesture() {
    gesture = null;
    dialog!.classList.remove('is-dragging');
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('pointercancel', handlePointerCancel);
  }

  function handlePointerMove(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    if (!gesture.moved) {
      const travelled = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY);
      if (travelled < DRAG_THRESHOLD) return;
      gesture.moved = true;
      gesture.dragAnchorX = event.clientX;
      gesture.dragStartRotation = rotation;
      rotationTween?.cancel();
      rotationTarget = null;
      dialog!.classList.add('is-dragging');
    }

    const radiansPerItem = (geometry.stepDegrees * Math.PI) / 180;
    const previous = rotation;
    rotation = gesture.dragStartRotation - (event.clientX - gesture.dragAnchorX) / (geometry.radius * radiansPerItem);
    if (!gesture.startedOutsideWheel) {
      const verticalDistanceFromCenter = Math.abs(event.clientY - geometry.centerY);
      cancelLevel = clamp((verticalDistanceFromCenter - geometry.wheelSize / 2) / CANCEL_DISTANCE, 0, 1);
    }
    syncSelection(rotation - previous);
    render();
  }

  function handlePointerUp(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const finished = gesture;
    endGesture();
    if (state === 'closed' || state === 'closing') return;

    if (!finished.moved) {
      if (finished.origin === 'trigger' || finished.withModifierKey || finished.cancelledCountdown) return;
      if (finished.tappedIndex !== null && finished.tappedIndex === manualOpenIndex) return;
      if (finished.tappedIndex !== null) {
        if (finished.tappedIndex === selectedIndex) void openLink(finished.tappedIndex);
        else {
          rotateToIndex(finished.tappedIndex);
          focusItem(finished.tappedIndex, false);
        }
        return;
      }
      if (finished.startedOutsideWheel) void close();
      return;
    }

    const shouldCancel = cancelLevel >= 1;
    cancelLevel = 0;
    if (shouldCancel) {
      void close();
      return;
    }
    void snapToNearest().then((index) => {
      if (index === null) return;
      focusItem(index, false);
      if (!finished.startedOutsideWheel) void openLink(index);
    });
  }

  function handlePointerCancel(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    endGesture();
    cancelLevel = 0;
    void snapToNearest();
  }

  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');

  trigger.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || !hoverOpensQuery.matches || !isHoverArmed || state !== 'closed') return;
    window.clearTimeout(hoverIntentTimer);
    hoverIntentTimer = window.setTimeout(() => {
      hoverIntentTimer = 0;
      if (state !== 'closed') return;
      openedByHover = true;
      open('pointer');
    }, HOVER_INTENT_DELAY);
  });

  trigger.addEventListener('pointerleave', () => {
    window.clearTimeout(hoverIntentTimer);
    hoverIntentTimer = 0;
    if (state === 'closed') isHoverArmed = true;
  });

  trigger.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || hasModifierKey(event)) return;
    event.preventDefault();
    clearHoverTimers();
    openedByHover = false;
    open('pointer');
    beginGesture(event, 'trigger');
  });

  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    if (event.detail !== 0) return;
    clearHoverTimers();
    openedByHover = false;
    open('keyboard');
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      lastPointer = { x: event.clientX, y: event.clientY };
    },
    { passive: true },
  );

  dialog.addEventListener('pointermove', (event) => {
    if (!openedByHover || event.pointerType !== 'mouse' || gesture || countdown || state === 'closed' || state === 'closing') return;
    const distanceFromCenter = Math.hypot(event.clientX - geometry.centerX, event.clientY - geometry.centerY);
    if (distanceFromCenter <= geometry.wheelSize / 2 + HOVER_CLOSE_MARGIN) {
      window.clearTimeout(hoverCloseTimer);
      hoverCloseTimer = 0;
      return;
    }
    if (hoverCloseTimer) return;
    hoverCloseTimer = window.setTimeout(() => {
      hoverCloseTimer = 0;
      if (!countdown && !gesture) void close();
    }, HOVER_CLOSE_DELAY);
  });

  document.documentElement.addEventListener('mouseleave', () => {
    if (openedByHover && !countdown && !gesture) void close();
  });

  dialog.addEventListener(
    'wheel',
    (event) => {
      if (state === 'closed' || state === 'closing') return;
      event.preventDefault();
      if (gesture) return;
      const pixelsPerUnit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? window.innerHeight : 1;
      const dominantDelta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      scrollAccumulator += dominantDelta * pixelsPerUnit;
      if (Math.abs(scrollAccumulator) < SCROLL_DELTA_PER_STEP) return;
      const step = Math.sign(scrollAccumulator);
      scrollAccumulator = 0;
      cancelCountdown();
      clearManualOpen();
      rotateBy(step, false);
    },
    { passive: false },
  );

  dialog.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if ((event.target as Element | null)?.closest('[data-carousel-close], [data-carousel-cancel]')) return;
    event.preventDefault();
    beginGesture(event, 'dialog');
  });

  items.forEach((item, index) => {
    item.addEventListener('click', (event) => {
      if (hasModifierKey(event)) return;
      if (manualOpenIndex === index) {
        manualOpenIndex = null;
        window.setTimeout(() => void close(), 0);
        return;
      }
      event.preventDefault();
      if (event.detail !== 0) return;
      if (countdown?.index === index) cancelCountdown();
      else if (index === selectedIndex) startCountdown(index, true);
      else rotateToIndex(index);
    });
    item.addEventListener('focus', () => {
      if (isFocusingFromCode || gesture || index === selectedIndex) return;
      rotateToIndex(index);
    });
  });

  dialog.addEventListener('keydown', (event) => {
    const isArrow = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key);
    if (isArrow) {
      cancelCountdown();
      clearManualOpen();
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      rotateBy(1, true);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      rotateBy(-1, true);
    }
  });

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (cancelCountdown()) return;
    void close();
  });

  dialog.addEventListener('close', finishClosing);
  closeButton.addEventListener('click', () => void close());
  cancelButton.addEventListener('click', () => cancelCountdown());

  window.addEventListener('resize', () => {
    if (state === 'closed') return;
    applyGeometry();
    render();
  });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (state !== 'closed') void close(true);
  });
}
