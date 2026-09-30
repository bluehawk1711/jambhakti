import { Dimensions } from 'react-native';

/** Shared player-screen metrics (window width drives the disc size). */
export const ALBUM_SIZE = Math.min(Dimensions.get('window').width * 0.72, 320);
