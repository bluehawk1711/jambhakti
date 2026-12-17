export interface ListeningSample {
  userId: string | null;
  trackId: string | null;
  position: number;
  playing: boolean;
  buffering: boolean;
  rate: number;
  timestamp: number;
}

export interface ListeningIncrement {
  userId: string;
  seconds: number;
}

/** Credits confirmed playback progress, rather than a track's full duration. */
export class ListeningTimeTracker {
  private previous: ListeningSample | null = null;

  reset(): void {
    this.previous = null;
  }

  sample(current: ListeningSample): ListeningIncrement | null {
    const previous = this.previous;
    this.previous = current;
    if (!previous?.userId || !current.trackId ||
      previous.userId !== current.userId || previous.trackId !== current.trackId ||
      !previous.playing || previous.buffering) return null;

    const elapsed = (current.timestamp - previous.timestamp) / 1000;
    const rate = Number.isFinite(previous.rate) && previous.rate > 0 ? previous.rate : 1;
    const progress = (current.position - previous.position) / rate;
    // Seeks and source changes must not inflate the total. The small tolerance
    // allows for native status timing jitter, while elapsed caps credited time.
    if (!Number.isFinite(progress) || !Number.isFinite(elapsed) || elapsed <= 0 ||
      progress <= 0 || progress > elapsed + 1) return null;

    return { userId: previous.userId, seconds: Math.min(progress, elapsed) };
  }
}
