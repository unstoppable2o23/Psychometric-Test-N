'use client'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/lib/store'
import { api } from '@/lib/api-client'
import '@/report-renderer/report-theme.css'
import { triggerReportPdfDownload, ReportPayload } from '@/report-renderer/reportPdfHelper'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Download, FileText, Sparkles, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

const LEVEL_COLORS: Record<string, string> = {
  High: '#10B981', Dominant: '#10B981', Moderate: '#2563EB', Low: '#F59E0B',
}

/**
 * Cream-themed (#FAF5EC + Poppins/Lora) report view — full replacement for the
 * legacy ReportView. Preserves every feature: student info, recommendation,
 * stream/domain breakdown, dimension profile chart, detailed breakdown with
 * strengths & development areas, counsellor smart interpretation, disclaimer,
 * and A4 PDF download. The on-screen chart is Recharts; on PDF export it is
 * rasterised to a PNG and fed to the pure-TypeScript pdf-lib builder.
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
      toast.success('Cream PDF downloaded')
    } catch (e: any) {
      toast.error(e.message || 'PDF generation failed')
    } finally { setPdfBusy(false) }
  }

  const goBack = () => setView(
    user?.role === 'STUDENT' ? 'student-dashboard'
      : user?.role === 'COUNSELLOR' ? 'counsellor-dashboard'
        : 'admin-dashboard'
  )

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8" style={{ background: 'var(--bg-cream)', minHeight: '80vh' }}>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="report-screen" style={{ paddingTop: '3rem' }}>
        <div className="report-card" style={{ textAlign: 'center' }}>
          <FileText style={{ width: 48, height: 48, color: 'var(--border-soft)', margin: '0 auto 12px' }} />
          <p className="report-subtitle">{error}</p>
          <Button onClick={goBack} variant="outline" className="mt-4"><ArrowLeft className="w-4 h-4" /> Back</Button>
        </div>
      </div>
    )
  }

  const score = report.score
  const dims = score.dimensions || []
  const chartData = dims.map((d: any) => ({
    name: d.name?.length > 18 ? d.name.slice(0, 16) + '…' : d.name,
    pct: d.pct, level: d.level, full: d.name,
  }))
  const topDim = [...dims].sort((a: any, b: any) => (b.pct ?? 0) - (a.pct ?? 0))[0]
  const completedDate = report.attempt?.completedAt ? new Date(report.attempt.completedAt).toLocaleDateString('en-IN') : '—'

  return (
    <div className="report-screen">
      {/* Toolbar */}
      <div className="report-toolbar">
        <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
          Prepared for <strong style={{ color: 'var(--ink-primary)' }}>{report.student.name}</strong> · {completedDate}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <a href={api.reportDownloadUrl(report.id)} target="_blank" rel="noreferrer">
            <button type="button" className="report-btn">A4 PDF (server)</button>
          </a>
          <button type="button" className="report-btn report-btn--primary" onClick={downloadPdf} disabled={pdfBusy}>
            {pdfBusy ? <><Loader2 className="w-3.5 h-3.5 animate-spin inline mr-1" /> Generating…</> : <><Download className="w-3.5 h-3.5 inline mr-1" /> Download PDF Report</>}
          </button>
        </div>
      </div>

      {/* Back button */}
      <div style={{ maxWidth: 900, margin: '0 auto 12px' }}>
        <Button variant="ghost" onClick={goBack} className="text-slate-600 hover:text-slate-900" style={{ background: 'var(--surface-card)', border: '1px solid var(--border-soft)' }}>
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Button>
      </div>

      {/* Main card */}
      <article className="report-card">
        <h1 className="report-title">{report.assessment.title}</h1>
        <p className="report-subtitle">
          Completed the {report.assessment.shortTitle || report.assessment.title} · {dims.length} dimensions measured · {report.assessment.category}
        </p>

        {/* Metric grid */}
        <div className="report-grid">
          <div className="metric-box">
            <div className="metric-label">{score.recommendation ? 'Recommendation' : 'Top Dimension'}</div>
            <div className="metric-value" style={{ fontSize: 16, lineHeight: 1.3 }}>
              {score.recommendation || topDim?.name || '—'}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Top Match</div>
            <div className="metric-value" style={{ color: 'var(--accent-emerald)' }}>{topDim?.name || '—'}</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Top Score</div>
            <div className="metric-value">{topDim ? `${Math.round(topDim.pct)}%` : '—'}</div>
          </div>
        </div>

        {/* Student info */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 20 }}>
          <Info label="Student" value={report.student.name} />
          <Info label="Email" value={report.student.email} />
          <Info label="Mobile" value={report.student.phone || '—'} />
          <Info label="Completed" value={completedDate} />
        </div>

        {/* Domain breakdown (stream selector) */}
        {score.domainBreakdown && score.domainBreakdown.length > 0 && (
          <Section title="Stream Comparison" icon={FileText}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              {score.domainBreakdown.map((b: any, i: number) => (
                <div key={b.code} className="metric-box" style={i === 0 ? { borderColor: 'var(--accent-amber)', borderWidth: 2 } : {}}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ width: 26, height: 26, borderRadius: '50%', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center', color: '#fff', background: i === 0 ? 'var(--accent-amber)' : 'var(--ink-secondary)' }}>{i + 1}</span>
                    {i === 0 && <span className="report-badge">Recommended</span>}
                  </div>
                  <p style={{ fontWeight: 700, color: 'var(--ink-primary)', marginTop: 6 }}>{b.title}</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8, textAlign: 'center' }}>
                    <div><p style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>Aptitude</p><p style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{b.aptitude}</p></div>
                    <div><p style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>Interest</p><p style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{b.interest}</p></div>
                    <div><p style={{ fontSize: 10, color: 'var(--ink-secondary)' }}>Composite</p><p style={{ fontWeight: 700, color: 'var(--accent-blue)', fontSize: 16 }}>{b.composite}</p></div>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Chart */}
        {chartData.length > 0 && (
          <Section title="Dimension Profile">
            <div ref={chartRef} style={{ height: 280, width: '100%', background: 'var(--surface-tint)', borderRadius: 12, padding: 12 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30, top: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC8" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} width={120} />
                  <Tooltip formatter={(v: any) => [`${v}%`, 'Score']} labelFormatter={(l: any) => chartData.find((d: any) => d.name === l)?.full || l} />
                  <Bar dataKey="pct" radius={[0, 6, 6, 0]}>
                    {chartData.map((_: any, i: number) => <Cell key={i} fill={LEVEL_COLORS[chartData[i].level] || '#2563EB'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        )}

        {/* Dimension details */}
        {dims.length > 0 && (
          <Section title="Detailed Breakdown">
            <div>
              {dims.map((d: any, i: number) => (
                <div key={i} className="report-row" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6, borderColor: LEVEL_COLORS[d.level] ? 'var(--border-soft)' : 'var(--border-soft)', borderLeft: `4px solid ${LEVEL_COLORS[d.level] || '#2563EB'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink-primary)' }}>{d.name}</span>
                      <span className="report-badge" style={{ background: LEVEL_COLORS[d.level] ? `${LEVEL_COLORS[d.level]}22` : 'rgba(37,99,235,0.12)', color: LEVEL_COLORS[d.level] || 'var(--accent-blue)' }}>{d.level}</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink-primary)' }}>{Math.round(d.pct)}%</span>
                      <span style={{ fontSize: 10, color: 'var(--ink-secondary)', marginLeft: 6 }}>{d.score}/{d.maxScore}</span>
                    </div>
                  </div>
                  {d.dimensionDescription && <p style={{ fontSize: 12, color: 'var(--ink-secondary)', margin: 0 }}>{d.dimensionDescription}</p>}
                  {d.description && <p style={{ fontSize: 12, color: 'var(--ink-secondary)', margin: 0 }}>{d.description}</p>}
                  {d.strengths?.length > 0 && (
                    <div style={{ width: '100%' }}>
                      <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-emerald)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '4px 0 2px' }}>Strengths</p>
                      <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
                        {d.strengths.slice(0, 3).map((s: string, j: number) => (
                          <li key={j} style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', gap: 6 }}><span style={{ color: 'var(--accent-emerald)' }}>+</span><span>{s}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {d.developmentAreas?.length > 0 && (
                    <div style={{ width: '100%' }}>
                      <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-amber)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '4px 0 2px' }}>Development Areas</p>
                      <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
                        {d.developmentAreas.slice(0, 3).map((s: string, j: number) => (
                          <li key={j} style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', gap: 6 }}><span style={{ color: 'var(--accent-amber)' }}>&rarr;</span><span>{s}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Smart interpretation */}
        {user?.role !== 'STUDENT' && (
          <Section title="Counsellor's Deep-Dive Interpretation" icon={Sparkles} action={
            !showInterp ? <button type="button" className="report-btn" onClick={loadInterpretation}>Generate Interpretation</button> : undefined
          }>
            {showInterp && (
              <div style={{ background: 'var(--surface-tint)', borderRadius: 12, padding: 16, border: '1px solid var(--border-soft)' }}>
                {interpretation ? (
                  <div className="prose prose-sm max-w-none" style={{ color: 'var(--ink-primary)' }} dangerouslySetInnerHTML={{ __html: interpretation }} />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--ink-secondary)' }}>
                    <Loader2 className="w-4 h-4 animate-spin" /> Generating interpretation…
                  </div>
                )}
              </div>
            )}
          </Section>
        )}

        {/* Disclaimer */}
        <div style={{ marginTop: 20, padding: 12, borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border-soft)', fontSize: 12, color: 'var(--ink-secondary)' }}>
          This report is based on a self-report psychometric screening instrument and is intended for guidance purposes only. It is not a clinical diagnosis.
        </div>
      </article>
    </div>
  )
}

// --- Helpers -----------------------------------------------------------------

function Section({ title, icon: Icon, action, children }: { title: string; icon?: any; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 17, fontWeight: 700, color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
          {Icon && <Icon style={{ width: 16, height: 16, color: 'var(--accent-blue)' }} />} {title}
        </h3>
        {action}
      </div>
      {children}
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-box" style={{ padding: 12 }}>
      <p style={{ fontSize: 10, color: 'var(--ink-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, margin: 0 }}>{label}</p>
      <p style={{ fontSize: 13, color: 'var(--ink-primary)', fontWeight: 600, margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</p>
    </div>
  )
}

/** Build the ReportPayload for the pure-TS pdf-lib builder from the platform report. */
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

/** Rasterise a Recharts SVG element to a PNG data URL (for embedding in the PDF). */
async function chartSvgToPng(svg: SVGSVGElement): Promise<string> {
  const clone = svg.cloneNode(true) as SVGSVGElement
  const bbox = (svg as any).getBoundingClientRect?.() || { width: 800, height: 280 }
  const w = Math.max(bbox.width, 600)
  const h = Math.max(bbox.height, 280)
  clone.setAttribute('width', String(w))
  clone.setAttribute('height', String(h))
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  // Ensure text is visible against a light PDF background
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
