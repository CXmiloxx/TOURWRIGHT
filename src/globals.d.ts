// What Tourwright puts on `window` inside the recorded page (overlay.js, network.js).
export {}

declare global {
  interface Window {
    __tourwright?: { logo: string | null; focusOff?: (() => void) | null }
    __twSse?: boolean
    __twSseOpen?: (id: string, url: string) => void
    __twSseClose?: (id: string) => void
    __twSseEmit?: (id: string, type: string, data: string, lastEventId?: string) => void
    // The review's probe: how many changes a click made (src/render/review.js)
    __twChanges?: number
    __twCount?: () => boolean
    __twFields?: WeakSet<Element>
    __twProbe?: MutationObserver
    // `mask` (src/render/mask.js): what a text looks like masked, for steps that look for the real one
    __twMask?: (text: string) => string
    // `tourwright record` (src/record.js)
    __twRecording?: boolean
    __twRecord?: (event: object) => void
  }
}
