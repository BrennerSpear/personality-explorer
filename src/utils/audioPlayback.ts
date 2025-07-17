/**
 * Audio playback queue management
 */
export class AudioPlaybackQueue {
  private audioQueue: AudioBuffer[] = []
  private isPlaying = false
  private audioContext: AudioContext | null = null

  constructor(audioContext: AudioContext) {
    this.audioContext = audioContext
  }

  /**
   * Add audio data to the queue and start playing if not already playing
   */
  async addToQueue(audioBuffer: AudioBuffer): Promise<void> {
    this.audioQueue.push(audioBuffer)
    this.playNextInQueue()
  }

  /**
   * Play the next audio chunk in the queue
   */
  private playNextInQueue(): void {
    if (!this.audioContext || this.isPlaying || this.audioQueue.length === 0) {
      return
    }

    const audioBuffer = this.audioQueue.shift()
    if (!audioBuffer) return

    this.isPlaying = true

    const source = this.audioContext.createBufferSource()
    source.buffer = audioBuffer
    source.connect(this.audioContext.destination)

    source.onended = () => {
      this.isPlaying = false
      // Play next chunk in queue
      this.playNextInQueue()
    }

    source.start(0)
  }

  /**
   * Wait for all audio in the queue to finish playing
   */
  async waitForQueueToFinish(): Promise<void> {
    return new Promise<void>((resolve) => {
      const checkQueue = () => {
        if (this.audioQueue.length === 0 && !this.isPlaying) {
          resolve()
        } else {
          setTimeout(checkQueue, 100)
        }
      }
      checkQueue()
    })
  }

  /**
   * Clear the audio queue
   */
  clearQueue(): void {
    this.audioQueue = []
  }

  /**
   * Get the current queue length
   */
  getQueueLength(): number {
    return this.audioQueue.length
  }

  /**
   * Check if currently playing
   */
  isCurrentlyPlaying(): boolean {
    return this.isPlaying
  }
}
