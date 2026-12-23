// Use the same input processing for the pilot, the tuner and recordings.
export const microphone = {
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
}

// Chrome may keep its permission prompt open after the user stops waiting.
// Release a late stream without keeping the waiting project alive in this promise.
export function requestInput(signal: AbortSignal) {
  return new Promise<MediaStream>((resolve, reject) => {
    signal.throwIfAborted()
    const result = navigator.mediaDevices.getUserMedia(microphone)
    const abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    result.then(
      (stream) => {
        signal.removeEventListener('abort', abort)
        const release = () => stream.getTracks().forEach((t) => t.stop())
        if (signal.aborted) return release()
        signal.addEventListener('abort', release, { once: true })
        resolve(stream)
      },
      (error) => {
        signal.removeEventListener('abort', abort)
        reject(error)
      },
    )
  })
}
