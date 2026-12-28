import { describe, it, expect } from 'vitest'
import { COLORS, CHART_PALETTE, CHART_SEQUENTIAL, CHART_SEQUENTIAL_INK } from './tokens'
function luminance(hex:string) {
  const rgb=hex.match(/[0-9a-f]{2}/gi)!.map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
  return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722
}
function contrast(a:string,b:string) { const x=luminance(a),y=luminance(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05) }
describe('Shared Admin brand and chart colors',()=>{
  it('uses the exact approved metric teal only for charts',()=>{
    expect(COLORS.metricTeal).toBe('#00CFCF')
    expect(COLORS.metricTealSoft).toBe('#E5F4F4')
    expect(CHART_PALETTE[0]).toBe(COLORS.metricTeal)
    expect(COLORS.positiveInk).toBe(COLORS.accentInk)
    expect(COLORS.positive).toBe(COLORS.accentSoft)
    expect(COLORS.statusApprovedText).toBe(COLORS.accentInk)
    expect(COLORS.statusApprovedFill).toBe(COLORS.accentSoft)
    expect(contrast(COLORS.positiveInk,COLORS.positive)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(COLORS.statusApprovedText,COLORS.statusApprovedFill)).toBeGreaterThanOrEqual(4.5)
  })
  it('uses bright orange for the accent and dark contrast-safe text',()=>{
    expect(COLORS.accent).toBe('#FF7A00')
    expect(contrast(COLORS.accentInk,COLORS.accentSoft)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(COLORS.accentInk,'#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    // Small step badges use the accessible action pair, not decorative orange.
    expect(contrast(COLORS.onAccentButton,COLORS.accentButton)).toBeGreaterThanOrEqual(4.5)
  })
  it('retains contrast for categorical marks and sequential labels',()=>{
    CHART_PALETTE.slice(1).forEach(color=>expect(contrast(color,'#FFFFFF')).toBeGreaterThanOrEqual(3))
    expect(contrast(COLORS.metricTealInk,'#FFFFFF')).toBeGreaterThanOrEqual(3)
    expect(contrast(COLORS.brandNavy,COLORS.metricTeal)).toBeGreaterThanOrEqual(4.5)
    expect(CHART_SEQUENTIAL_INK).toHaveLength(CHART_SEQUENTIAL.length)
    CHART_SEQUENTIAL.forEach((color,index)=>expect(contrast(color,CHART_SEQUENTIAL_INK[index])).toBeGreaterThanOrEqual(4.5))
  })
})
