import { useState, useRef, useEffect, useCallback } from 'react';
import { createStartSeek, parseSavedVolume } from '../utils/audioControl';

const VOLUME_STORAGE_KEY = 'six-degrees-volume';
const DEFAULT_VOLUME = 0.2;

// localStorage can be unavailable or full; volume then just isn't remembered.
function loadSavedVolume() {
  try {
    return parseSavedVolume(localStorage.getItem(VOLUME_STORAGE_KEY), DEFAULT_VOLUME);
  } catch { // prawduct:allow prawduct/broad-except -- storage unavailable: use the default volume
    return DEFAULT_VOLUME;
  }
}

function saveVolume(v) {
  try {
    localStorage.setItem(VOLUME_STORAGE_KEY, String(v));
  } catch { // prawduct:allow prawduct/broad-except -- storage unavailable or full: volume just isn't remembered
    /* not remembered */
  }
}

export default function useAudioPlayer() {
  const audioRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(loadSavedVolume);
  const startSeekRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    startSeekRef.current = createStartSeek();

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onPlay = () => { setIsPlaying(true); setBuffering(false); setError(null); };
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    const onWaiting = () => setBuffering(true);
    const onPlaying = () => setBuffering(false);
    const onError = () => {
      setBuffering(false);
      setError('Stream unavailable');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('error', onError);

    return () => {
      startSeekRef.current.cancel();
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', onError);
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Start a show at startOffset (KEXP archives begin before the show does).
  const start = useCallback((mp3Path, startOffset, autoplay) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.src = mp3Path;
    setSrc(mp3Path);
    setCurrentTime(startOffset || 0);
    setDuration(0);
    audio.load();
    startSeekRef.current.request(audio, startOffset);
    if (autoplay) audio.play().catch(() => {});
  }, []);

  const load = useCallback((mp3Path, startOffset = 0) => start(mp3Path, startOffset, false), [start]);
  const loadAndPlay = useCallback((mp3Path, startOffset = 0) => start(mp3Path, startOffset, true), [start]);

  const play = useCallback(() => {
    audioRef.current?.play().catch(() => {});
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) pause();
    else play();
  }, [isPlaying, play, pause]);

  const seek = useCallback((seconds) => {
    const audio = audioRef.current;
    if (audio) {
      startSeekRef.current.cancel();   // the listener's position beats a pending start seek
      audio.currentTime = seconds;
      setCurrentTime(seconds);
    }
  }, []);

  const setVolume = useCallback((v) => {
    setVolumeState(v);
    saveVolume(v);
  }, []);

  const onEnded = useCallback((callback) => {
    const audio = audioRef.current;
    if (!audio) return () => {};
    audio.addEventListener('ended', callback);
    return () => audio.removeEventListener('ended', callback);
  }, []);

  return {
    currentTime,
    duration,
    isPlaying,
    buffering,
    error,
    volume,
    src,
    load,
    loadAndPlay,
    play,
    pause,
    togglePlay,
    seek,
    setVolume,
    onEnded,
  };
}
