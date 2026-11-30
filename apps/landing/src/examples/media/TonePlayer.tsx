import { Audio, AudioControls, type AudioHandle, type AudioStatus } from '@hozo/media/audio'
import { useRef, useState } from 'react'

export function TonePlayer({ src }: { src: string }) {
  const player = useRef<AudioHandle>(null)
  const [status, setStatus] = useState<AudioStatus | null>(null)
  return (
    <>
      <Audio
        ref={player}
        src={src}
        accessibilityLabel="Three rising tones"
        controls={false}
        onStatusChange={setStatus}
      />
      <AudioControls player={player} status={status} seekStep={1} />
    </>
  )
}
