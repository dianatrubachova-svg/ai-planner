'use client'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import VoiceRecorder from '@/components/VoiceRecorder'

const mockRecognition = {
  lang: '',
  continuous: false,
  interimResults: false,
  start: vi.fn(),
  stop: vi.fn(),
  onresult: null as any,
  onerror: null as any,
  onend: null as any,
}

beforeEach(() => {
  vi.clearAllMocks()
  const MockSR = vi.fn(() => mockRecognition)
  ;(window as any).SpeechRecognition = MockSR
})

describe('VoiceRecorder', () => {
  it('renders Диктувати button when SpeechRecognition is available', () => {
    render(<VoiceRecorder onTranscript={vi.fn()} />)
    expect(screen.getByRole('button', { name: /диктувати/i })).toBeInTheDocument()
  })

  it('starts recording and shows Зупинити when button clicked', async () => {
    render(<VoiceRecorder onTranscript={vi.fn()} />)
    const button = screen.getByRole('button', { name: /диктувати/i })
    await userEvent.click(button)
    expect(mockRecognition.start).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: /зупинити/i })).toBeInTheDocument()
  })

  it('calls onTranscript when speech result fires', async () => {
    const onTranscript = vi.fn()
    render(<VoiceRecorder onTranscript={onTranscript} />)
    await userEvent.click(screen.getByRole('button', { name: /диктувати/i }))

    mockRecognition.onresult({
      results: [[{ transcript: 'написати Анні' }]],
    })

    expect(onTranscript).toHaveBeenCalledWith('написати Анні')
  })

  it('returns null when SpeechRecognition is not available', () => {
    delete (window as any).SpeechRecognition
    delete (window as any).webkitSpeechRecognition
    const { container } = render(<VoiceRecorder onTranscript={vi.fn()} />)
    expect(container.firstChild).toBeNull()
  })
})
