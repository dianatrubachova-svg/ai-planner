'use client'
import { useState, useRef } from 'react'

interface Props {
  onTranscript: (text: string) => void
}

export default function VoiceRecorder({ onTranscript }: Props) {
  const [isRecording, setIsRecording] = useState(false)
  const recognitionRef = useRef<any>(null)

  const isSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

  function startRecording() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    const recognition = new SR()
    recognition.lang = 'uk-UA'
    recognition.continuous = true
    recognition.interimResults = false

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r: any) => r[0].transcript)
        .join(' ')
      onTranscript(transcript)
    }

    recognition.onerror = () => setIsRecording(false)
    recognition.onend = () => setIsRecording(false)

    recognitionRef.current = recognition
    recognition.start()
    setIsRecording(true)
  }

  function stopRecording() {
    recognitionRef.current?.stop()
    setIsRecording(false)
  }

  if (!isSupported) return null

  return (
    <div className="flex flex-col items-center gap-2">
      {isRecording && (
        <div className="flex items-center gap-2 text-red-500 text-sm font-medium">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Запис…
        </div>
      )}
      <button
        onClick={isRecording ? stopRecording : startRecording}
        aria-label={isRecording ? 'Зупинити запис' : 'Диктувати'}
        className={`flex items-center gap-2 py-4 px-6 rounded-2xl text-white font-medium text-lg transition-colors ${
          isRecording ? 'bg-red-500' : 'bg-gray-800'
        }`}
      >
        🎙 {isRecording ? 'Зупинити' : 'Диктувати'}
      </button>
    </div>
  )
}
