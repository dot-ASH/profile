export function setUpMusicChip() {
  const chip = document.querySelector<HTMLElement>('[data-music]');
  const toggle = chip?.querySelector<HTMLAnchorElement>('[data-music-toggle]');
  const audioSource = chip?.dataset.audioSrc;
  if (!chip || !toggle || !audioSource) return;

  const trackDescription = chip.dataset.track ?? '';
  const spotifyUrl = toggle.href;
  let audio: HTMLAudioElement | null = null;

  const showPlaying = (playing: boolean) => {
    chip.toggleAttribute('data-playing', playing);
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${trackDescription}`);
  };

  const openOnSpotify = () => {
    showPlaying(false);
    window.location.assign(spotifyUrl);
  };

  const createAudio = () => {
    const element = new Audio(audioSource);
    element.addEventListener('ended', () => showPlaying(false));
    element.addEventListener('error', openOnSpotify, { once: true });
    return element;
  };

  const play = async () => {
    audio ??= createAudio();
    showPlaying(true);
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      openOnSpotify();
    }
  };

  const pause = () => {
    audio?.pause();
    showPlaying(false);
  };

  toggle.setAttribute('role', 'button');
  showPlaying(false);

  toggle.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (chip.hasAttribute('data-playing')) pause();
    else void play();
  });

  toggle.addEventListener('keydown', (event) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    toggle.click();
  });
}
