import { Dimensions } from 'react-native';

/** Shared player-screen metrics (window width drives the disc size). */
export const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');
export const ALBUM_SIZE = Math.min(width * 0.72, 320);
