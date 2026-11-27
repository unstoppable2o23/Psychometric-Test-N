'use client'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/lib/store'
import { api } from '@/lib/api-client'
import '@/report-renderer/report-theme.css'
import { triggerReportPdfDownload, ReportPayload } from '@/report-renderer/reportPdfHelper'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Download, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

// Institutional palette matching the reference PDFs
const NAVY = '#0F172A'
const BLUE = '#1565C0'
const GREEN = '#27AE60'
const PURPLE = '#7C3AED'
const ORANGE = '#F39C12'
const RED = '#E74C3C'
const TAN = '#E0D5C0'
const CREAM = '#FBF8F2'
const INK = '#1E293B'
const MUTED = '#64748B'
const BORDER = '#D6CFBF'

const LEVEL_COLOR: Record<string, string> = { High: GREEN, Dominant: GREEN, Moderate: BLUE, Low: ORANGE }
const STAT_COLORS = [BLUE, GREEN, PURPLE, ORANGE]

/**
 * Institutional / consulting-report report view — matches the platform's
 * A4 PDF format (tri-color header, candidate card, stat cards, ranked
 * progress-bar rows, takeaway callout, page-numbered footer).
 */
export function CreamReportView() {
  const reportId = useApp((s) => s.reportId)!
  const setView = useApp((s) => s.setView)
  const user = useApp((s) => s.user)
  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [interpretation, setInterpretation] = useState<string | null>(null)
  const [showInterp, setShowInterp] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const chartRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.report(reportId)
      .then((r) => setReport(r.report))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [reportId])

  const loadInterpretation = async () => {
    try {
      setShowInterp(true)
      const r = await api.reportInterpretation(reportId)
      setInterpretation(r.interpretation)
    } catch (e: any) { toast.error(e.message) }
  }

  const downloadPdf = async () => {
    if (!report) return
    setPdfBusy(true)
    try {
      let chartPng: string | undefined
      const svg = chartRef.current?.querySelector('svg')
      if (svg) chartPng = await chartSvgToPng(svg as SVGSVGElement)
      const payload = buildPayload(report, chartPng)
      await triggerReportPdfDownload(payload)
      toast.success('PDF downloaded')
    } catch (e: any) {
      toast.error(e.message || 'PDF generation failed')
    } finally { setPdfBusy(false) }
  }

  const goBack = () => setView(
    user?.role === 'STUDENT' ? 'student-dashboard'
      : user?.role === 'COUNSELLOR' ? 'counsellor-dashboard'
        : 'admin-dashboard'
  )

  if (loading) return <div style={{ background: '#fff', minHeight: '90vh' }} className="px-4 py-10"><Skeleton className="h-[600px] rounded-xl" /></div>
  if (error) return (
    <div style={{ background: '#fff', minHeight: '80vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ textAlign: 'center', maxWidth: 400 }}>
        <FileText style={{ width: 48, height: 48, color: BORDER, margin: '0 auto 12px' }} />
        <p style={{ color: MUTED, fontSize: 14 }}>{error}</p>
        <Button onClick={goBack} variant="outline" className="mt-4"><ArrowLeft className="w-4 h-4" /> Back</Button>
      </div>
    </div>
  )

  const score = report.score
  const dims: any[] = score.dimensions || []
  const sorted = [...dims].sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
  const topDim = sorted[0]
  const completedDate = report.attempt?.completedAt ? new Date(report.attempt.completedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
  const reportIdShort = report.id?.slice(-8).toUpperCase() || '—'
  const chartData = sorted.map((d) => ({ name: (d.name || '').slice(0, 18), pct: Math.round(d.pct ?? 0), level: d.level, full: d.name }))
  const totalPts = dims.reduce((a, d) => a + (d.score ?? 0), 0)
  const maxPts = dims.reduce((a, d) => a + (d.maxScore ?? 0), 0)

  // 4 stat cards
  const stats = [
    { color: BLUE, value: topDim?.name?.split(' ')[0] || '—', label: 'TOP DIMENSION', sub: `${Math.round(topDim?.pct || 0)}% score` },
    { color: GREEN, value: `${Math.round(topDim?.pct || 0)}%`, label: 'PEAK AFFINITY', sub: topDim?.level || '—' },
    { color: PURPLE, value: `${totalPts}`, label: 'OVERALL POINTS', sub: `of ${maxPts} max` },
    { color: ORANGE, value: `${sorted.filter((d) => d.level === 'High' || d.level === 'Dominant').length}`, label: 'HIGH-TIER DIMENSIONS', sub: `of ${dims.length} total` },
  ]

  return (
    <div style={{ background: '#fff', minHeight: '100vh', fontFamily: '"Poppins", sans-serif', color: INK }}>
      {/* Action bar (sticky) */}
      <div style={{ position: 'sticky', top: 56, zIndex: 20, background: '#fff', borderBottom: `1px solid ${BORDER}`, padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Button variant="ghost" onClick={goBack} style={{ fontSize: 13, color: MUTED }}>
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Button>
        <div style={{ display: 'flex', gap: 8 }}>
          <a href={api.reportDownloadUrl(report.id)} target="_blank" rel="noreferrer">
            <button type="button" style={btnOutline}><FileText style={{ width: 13, height: 13, display: 'inline', marginRight: 4 }} /> Full A4 PDF</button>
          </a>
          <button type="button" style={btnPrimary} onClick={downloadPdf} disabled={pdfBusy}>
            {pdfBusy ? <><Loader2 className="w-3.5 h-3.5 animate-spin inline mr-1" /> Generating…</> : <><Download className="w-3.5 h-3.5 inline mr-1" /> Quick PDF</>}
          </button>
          {user?.role !== 'STUDENT' && (
            <button type="button" style={btnOutline} onClick={loadInterpretation}>Interpret</button>
          )}
        </div>
      </div>

      {/* Report document */}
      <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 16px 48px' }}>
        <article style={{ background: '#fff', border: `1px solid ${BORDER}`, boxShadow: '0 2px 12px rgba(15,23,42,0.06)' }}>
          {/* ── HEADER ─────────────────────────────────────────── */}
          <header>
            {/* tri-color accent bar */}
            <div style={{ display: 'flex', height: 5 }}>
              <div style={{ flex: 6, background: NAVY }} />
              <div style={{ flex: 0.3, background: '#fff' }} />
              <div style={{ flex: 2, background: GREEN }} />
            </div>
            <div style={{ padding: '18px 28px 14px', borderBottom: `2px solid ${BLUE}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <h1 style={{ fontFamily: '"Lora", serif', fontSize: 22, fontWeight: 700, color: NAVY, margin: 0 }}>Psychometric Testing Platform</h1>
                  <p style={{ fontSize: 10, fontWeight: 700, color: BLUE, letterSpacing: '0.1em', margin: '3px 0 0', textTransform: 'uppercase' }}>
                    {report.assessment.category} Assessment &amp; Counseling Report
                  </p>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <p style={{ fontSize: 9, color: MUTED, letterSpacing: '0.06em', textTransform: 'uppercase', margin: 0 }}>Report ID</p>
                  <p style={{ fontSize: 11, fontWeight: 700, color: INK, margin: '2px 0 0', fontFamily: 'monospace' }}>{report.assessment.slug?.toUpperCase()?.slice(0,4)}-{reportIdShort}</p>
                </div>
              </div>
            </div>
          </header>

          <div style={{ padding: '0 28px' }}>
            {/* ── CANDIDATE CARD ──────────────────────────────── */}
            <section style={{ margin: '20px 0', border: `1px solid ${BORDER}`, borderLeft: `6px solid ${NAVY}`, background: CREAM, padding: '16px 20px' }}>
              <h2 style={{ fontFamily: '"Lora", serif', fontSize: 18, fontWeight: 700, color: NAVY, margin: 0 }}>{report.student.name}</h2>
              <p style={{ fontSize: 11, color: MUTED, margin: '6px 0 0', lineHeight: 1.6 }}>
                Date: {completedDate}
                <span style={{ color: BORDER, margin: '0 8px' }}>|</span>
                Phone: {report.student.phone || '—'}
                <span style={{ color: BORDER, margin: '0 8px' }}>|</span>
                Email: {report.student.email}
                <span style={{ color: BORDER, margin: '0 8px' }}>|</span>
                Completed: {dims.length}/{dims.length} dimensions
              </p>
            </section>

            {/* ── EXECUTIVE SUMMARY ──────────────────────────── */}
            <SectionHeading text="Executive Assessment Summary" />
            <p style={{ fontSize: 13, color: '#334155', lineHeight: 1.7, margin: '0 0 22px' }}>
              This report presents the results of the <strong>{report.assessment.title}</strong> completed by {report.student.name} on {completedDate}. The assessment comprises {dims.length} measured dimensions across the {report.assessment.category.toLowerCase()} domain, evaluated through a validated psychometric framework. The findings below highlight the candidate's natural inclinations, relative strengths, and recommended focus areas for academic and career guidance.
            </p>

            {/* ── STAT CARDS (4 across) ──────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 24 }}>
              {stats.map((s, i) => (
                <div key={i} style={{ background: CREAM, border: `1px solid ${BORDER}`, borderTop: `4px solid ${s.color}`, padding: '14px 12px', textAlign: 'center' }}>
                  <p style={{ fontSize: 18, fontWeight: 800, color: s.color, margin: 0, fontFamily: '"Lora", serif', lineHeight: 1.1 }}>{s.value}</p>
                  <p style={{ fontSize: 8, fontWeight: 700, color: MUTED, letterSpacing: '0.08em', textTransform: 'uppercase', margin: '6px 0 2px' }}>{s.label}</p>
                  <p style={{ fontSize: 10, color: MUTED, margin: 0 }}>{s.sub}</p>
                </div>
              ))}
            </div>

            {/* ── TOP DIMENSIONS SNAPSHOT ────────────────────── */}
            <SectionHeading text="Dimension Profile Snapshot" />
            <div style={{ marginBottom: 24 }}>
              {sorted.map((d, i) => {
                const color = LEVEL_COLOR[d.level] || BLUE
                const pct = Math.round(d.pct ?? 0)
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: `1px solid ${BORDER}` }}>
                    <div style={{ width: 4, height: 28, background: GREEN, borderRadius: 2, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: MUTED, width: 22, flexShrink: 0 }}>#{i + 1}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: INK, flexShrink: 0, width: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                    {/* progress bar */}
                    <div style={{ flex: 1, height: 14, background: TAN, borderRadius: 7, overflow: 'hidden', position: 'relative' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: `linear-gradient(90deg, ${color}aa, ${color})`, borderRadius: 7, transition: 'width 0.5s' }} />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: INK, width: 60, textAlign: 'right', flexShrink: 0 }}>{pct}% <span style={{ color: MUTED, fontWeight: 400 }}>({d.score}/{d.maxScore})</span></span>
                    <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 999, border: `1px solid ${color}`, color, flexShrink: 0 }}>{(d.level || '—').toUpperCase()}</span>
                  </div>
                )
              })}
            </div>

            {/* ── DIMENSION CHART ─────────────────────────────── */}
            <SectionHeading text="Dimension Score Chart" />
            <div ref={chartRef} style={{ background: CREAM, border: `1px solid ${BORDER}`, padding: 16, marginBottom: 24 }}>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30, top: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={BORDER} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: MUTED }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: INK }} width={130} />
                  <Tooltip formatter={(v: any) => [`${v}%`, 'Score']} labelFormatter={(l: any) => chartData.find((d) => d.name === l)?.full || l} />
                  <Bar dataKey="pct" radius={[0, 4, 4, 0]} barSize={16}>
                    {chartData.map((d: any, i: number) => <Cell key={i} fill={LEVEL_COLOR[d.level] || BLUE} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* ── DETAILED BREAKDOWN ──────────────────────────── */}
            <SectionHeading text="Detailed Dimension Analysis" />
            <div style={{ marginBottom: 24 }}>
              {sorted.map((d, i) => {
                const color = LEVEL_COLOR[d.level] || BLUE
                return (
                  <div key={i} style={{ marginBottom: 14, border: `1px solid ${BORDER}`, borderLeft: `4px solid ${color}`, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                      <span style={{ fontFamily: '"Lora", serif', fontSize: 15, fontWeight: 700, color: INK }}>
                        <span style={{ fontSize: 11, color: MUTED, marginRight: 6 }}>#{i + 1}</span>
                        {d.name}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 700, color }}>{Math.round(d.pct)}%</span>
                    </div>
                    {d.description && <p style={{ fontSize: 12, color: '#475569', lineHeight: 1.6, margin: '0 0 8px' }}>{d.description}</p>}
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 11 }}>
                      <span style={{ color: MUTED }}>Score: <strong style={{ color: INK }}>{d.score}/{d.maxScore}</strong></span>
                      <span style={{ color: MUTED }}>Level: <strong style={{ color }}>{d.level}</strong></span>
                      {d.strengths?.length > 0 && <span style={{ color: MUTED }}>Strengths: <strong style={{ color: GREEN }}>{d.strengths.slice(0, 2).join(', ')}</strong></span>}
                      {d.developmentAreas?.length > 0 && <span style={{ color: MUTED }}>Development: <strong style={{ color: ORANGE }}>{d.developmentAreas.slice(0, 2).join(', ')}</strong></span>}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* ── DOMAIN BREAKDOWN (stream selector) ─────────── */}
            {score.domainBreakdown && score.domainBreakdown.length > 0 && (
              <>
                <SectionHeading text="Stream Comparison" />
                <div style={{ marginBottom: 24 }}>
                  {score.domainBreakdown.map((b: any, i: number) => (
                    <div key={b.code} style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', border: `1px solid ${BORDER}`, borderLeft: i === 0 ? `4px solid ${ORANGE}` : `4px solid ${MUTED}40`, background: i === 0 ? CREAM : '#fff' }}>
                      <span style={{ width: 24, height: 24, borderRadius: '50%', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center', color: '#fff', background: i === 0 ? ORANGE : MUTED, flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ flex: 1, fontWeight: 600, fontSize: 13, color: INK }}>{b.title}</span>
                      <span style={{ fontSize: 11, color: MUTED }}>Apt: <strong style={{ color: INK }}>{b.aptitude}</strong></span>
                      <span style={{ fontSize: 11, color: MUTED }}>Int: <strong style={{ color: INK }}>{b.interest}</strong></span>
                      <span style={{ fontSize: 14, fontWeight: 800, color: BLUE }}>{b.composite}</span>
                      {i === 0 && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: ORANGE, color: '#fff' }}>RECOMMENDED</span>}
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* ── TAKEAWAY ────────────────────────────────────── */}
            {score.recommendation && (
              <div style={{ margin: '0 0 24px', background: '#EBF2FB', border: `1px solid ${BLUE}55`, borderLeft: `5px solid ${BLUE}`, padding: '16px 20px' }}>
                <h3 style={{ fontSize: 12, fontWeight: 700, color: BLUE, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 6px' }}>Executive Takeaway for {report.student.name}</h3>
                <p style={{ fontSize: 13, color: INK, lineHeight: 1.6, margin: 0 }}>{score.recommendation}</p>
              </div>
            )}

            {/* ── INTERPRETATION ──────────────────────────────── */}
            {user?.role !== 'STUDENT' && showInterp && (
              <div style={{ marginBottom: 24, border: `1px solid ${BORDER}`, padding: 16 }}>
                <h3 style={{ fontFamily: '"Lora", serif', fontSize: 14, fontWeight: 700, color: NAVY, margin: '0 0 8px' }}>Counsellor's Deep-Dive Interpretation</h3>
                {interpretation ? (
                  <div className="prose prose-sm max-w-none" style={{ fontSize: 12, color: INK }} dangerouslySetInnerHTML={{ __html: interpretation }} />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: MUTED }}>
                    <Loader2 className="w-4 h-4 animate-spin" /> Generating interpretation…
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── FOOTER ─────────────────────────────────────────── */}
          <footer style={{ borderTop: `1px solid ${BORDER}`, padding: '10px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontSize: 9, color: MUTED, margin: 0 }}>Psychometric Testing Platform · Candidate: {report.student.name}</p>
            <p style={{ fontSize: 10, fontWeight: 700, color: INK, margin: 0 }}>Page 1 of 1</p>
          </footer>
        </article>

        {/* Disclaimer */}
        <p style={{ fontSize: 10, color: MUTED, textAlign: 'center', margin: '16px 0 0', lineHeight: 1.5 }}>
          This report is based on a self-report psychometric screening instrument and is intended for guidance purposes only. It is not a clinical diagnosis.
        </p>
      </div>
    </div>
  )
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function SectionHeading({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 12px' }}>
      <div style={{ width: 4, height: 16, background: BLUE, borderRadius: 2 }} />
      <h2 style={{ fontFamily: '"Lora", serif', fontSize: 15, fontWeight: 700, color: NAVY, margin: 0 }}>{text}</h2>
    </div>
  )
}

const btnPrimary: React.CSSProperties = {
  border: `1px solid ${BLUE}`, background: BLUE, color: '#fff', fontFamily: '"Poppins", sans-serif',
  fontWeight: 600, fontSize: 12, padding: '8px 14px', borderRadius: 8, cursor: 'pointer',
}
const btnOutline: React.CSSProperties = {
  border: `1px solid ${BORDER}`, background: '#fff', color: INK, fontFamily: '"Poppins", sans-serif',
  fontWeight: 600, fontSize: 12, padding: '8px 14px', borderRadius: 8, cursor: 'pointer',
}

function buildPayload(report: any, chartPngDataUrl?: string): ReportPayload {
  const score = report.score || {}
  const dims: any[] = score.dimensions || []
  const sorted = [...dims].sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
  const top = sorted[0]
  const items: ReportPayload['items'] = sorted.map((d) => ({
    label: d.name || d.code || 'Dimension',
    scoreText: d.level || '—',
    percentage: Math.round(d.pct ?? 0),
    badge: d.level === 'High' || d.level === 'Dominant' ? 'Strength' : undefined,
    details: d.description ? [d.description] : d.strengths?.slice(0, 2),
  }))
  return {
    testTitle: report.assessment?.title || 'Psychometric Report',
    candidateName: report.student?.name,
    generatedAt: report.attempt?.completedAt ? new Date(report.attempt.completedAt).toLocaleDateString('en-IN') : undefined,
    highlightLabel: score.recommendation ? 'Recommendation' : 'Top Dimension',
    highlightValue: score.recommendation || top?.name || '—',
    summaryText: `Completed the ${report.assessment?.shortTitle || report.assessment?.title || 'assessment'} — ${dims.length} dimensions measured.`,
    items,
    chartPngDataUrl,
  }
}

async function chartSvgToPng(svg: SVGSVGElement): Promise<string> {
  const clone = svg.cloneNode(true) as SVGSVGElement
  const bbox = (svg as any).getBoundingClientRect?.() || { width: 600, height: 260 }
  const w = Math.max(bbox.width, 600)
  const h = Math.max(bbox.height, 260)
  clone.setAttribute('width', String(w))
  clone.setAttribute('height', String(h))
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const xml = new XMLSerializer().serializeToString(clone)
  const svg64 = btoa(unescape(encodeURIComponent(xml)))
  const src = `data:image/svg+xml;base64,${svg64}`
  return new Promise<string>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('canvas 2d unavailable')); return }
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('chart SVG → PNG failed'))
    img.src = src
  })
}
