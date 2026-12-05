import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ScriptText } from './ScriptText'

const welcome = { arabic: 'ڀلي ڪري آيا', devanagari: 'भली करे आया', roman: 'bhalī karē āyā' }

describe('ScriptText', () => {
  it('renders Arabic script right-to-left with Sindhi-Arabic lang tag', () => {
    render(<ScriptText text={welcome} script="arabic" />)
    const el = screen.getByText(welcome.arabic)
    expect(el).toHaveAttribute('dir', 'rtl')
    expect(el).toHaveAttribute('lang', 'sd-Arab')
  })

  it('renders Devanagari left-to-right with Sindhi-Devanagari lang tag', () => {
    render(<ScriptText text={welcome} script="devanagari" />)
    const el = screen.getByText(welcome.devanagari)
    expect(el).toHaveAttribute('dir', 'ltr')
    expect(el).toHaveAttribute('lang', 'sd-Deva')
  })

  it('hides romanization unless asked', () => {
    const { rerender } = render(<ScriptText text={welcome} script="arabic" />)
    expect(screen.queryByText(welcome.roman)).not.toBeInTheDocument()
    rerender(<ScriptText text={welcome} script="arabic" showRoman />)
    expect(screen.getByText(welcome.roman)).toBeInTheDocument()
  })
})
