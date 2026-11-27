'use client'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/lib/store'
import { api } from '@/lib/api-client'
import '@/report-renderer/report-theme.css'
import { triggerReportPdfDownload, ReportPayload } from '@/report-renderer/reportPdfHelper'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ArrowLeft, Download, FileText, Sparkles, Loader2, Trophy, Medal, Award,
  Target, TrendingUp, Zap, Crown, Lightbulb, CheckCircle2, ArrowUpRight,
  Compass, BarChart3,
} from 'lucide-react'
import { toast } from 'sonner'

const LEVEL_COLORS: Record<string, string> = {
  High: '#10B981', Dominant: '#10B981', Moderate: '#2563EB', Low: '#F59E0B',
}
const DIM_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#E11D48', '#8B5CF6', '#0EA5E9', '#D946EF', '#14B8A6']
const MEDAL_GRADIENTS = [
  'linear-gradient(135deg, #D4AF37 0%, #F4D160 50%, #D4AF37 100%)', // gold
  'linear-gradient(135deg, #A8A8A8 0%, #D1D5DB 50%, #A8A8A8 100%)', // silver
  'linear-gradient(135deg, #B87333 0%, #DDA15E 50%, #B87333 100%)', // bronze
]

/**
 * Premium magazine-meets-consulting-report report view.
 * Hero cover · executive summary · radar + donut infographics · medal podium ·
 * premium dimension cards with progress bars · recommendation callout ·
 * counsellor interpretation · polished footer.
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
      toast.success('Premium PDF downloaded')
    } catch (e: any) {
      toast.error(e.message || 'PDF generation failed')
    } finally { setPdfBusy(false) }
  }

  const goBack = () => setView(
    user?.role === 'STUDENT' ? 'student-dashboard'
      : user?.role === 'COUNSELLOR' ? 'counsellor-dashboard'
        : 'admin-dashboard'
  )

  if (loading) return <div style={{ background: 'var(--bg-cream)', minHeight: '90vh' }} className="px-4 py-10"><Skeleton className="h-[600px] rounded-2xl" /></div>
  if (error) return (
    <div className="report-screen" style={{ paddingTop: '3rem' }}>
      <div className="report-card" style={{ textAlign: 'center' }}>
        <FileText style={{ width: 48, height: 48, color: 'var(--border-soft)', margin: '0 auto 12px' }} />
        <p className="report-subtitle">{error}</p>
        <Button onClick={goBack} variant="outline" className="mt-4"><ArrowLeft className="w-4 h-4" /> Back</Button>
      </div>
    </div>
  )

  const score = report.score
  const dims: any[] = score.dimensions || []
  const sorted = [...dims].sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
  const top3 = sorted.slice(0, 3)
  const topDim = sorted[0]
  const completedDate = report.attempt?.completedAt ? new Date(report.attempt.completedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
  const radarData = sorted.map((d) => ({ dimension: (d.name || d.code || '').slice(0, 14), score: Math.round(d.pct ?? 0), full: d.name }))
  const donutData = sorted.slice(0, 6).map((d, i) => ({ name: d.name, value: Math.round(d.pct ?? 0), color: DIM_COLORS[i % DIM_COLORS.length] }))

  return (
    <div className="report-screen" style={{ padding: 0 }}>
      {/* ── HERO COVER ─────────────────────────────────────────────── */}
      <div style={{
        position: 'relative',
        minHeight: 340,
        overflow: 'hidden',
        backgroundImage: 'linear-gradient(135deg, rgba(30,41,59,0.88) 0%, rgba(37,99,235,0.78) 100%), url(/report-hero.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '40px 24px 36px',
      }}>
        <div style={{ maxWidth: 900, margin: '0 auto', width: '100%' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 14px', borderRadius: 999, background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.25)', marginBottom: 16 }}>
            <Compass style={{ width: 13, height: 13, color: '#F4D160' }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: '#fff', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{report.assessment.category} Assessment</span>
          </div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 700, color: '#fff', margin: 0, lineHeight: 1.1, textShadow: '0 2px 12px rgba(0,0,0,0.3)' }}>
            {report.assessment.title}
          </h1>
          <div style={{ display: 'flex', gap: 20, marginTop: 14, flexWrap: 'wrap', color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Crown style={{ width: 14, height: 14, color: '#F4D160' }} /> {report.student.name}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Target style={{ width: 14, height: 14 }} /> {dims.length} dimensions measured</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Sparkles style={{ width: 14, height: 14 }} /> {completedDate}</span>
          </div>
        </div>
      </div>

      {/* ── TOOLBAR ────────────────────────────────────────────────── */}
      <div style={{ maxWidth: 900, margin: '20px auto 0', padding: '0 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button variant="ghost" onClick={goBack} style={{ background: '#fff', border: '1px solid var(--border-soft)', borderRadius: 10 }}>
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Button>
        <div style={{ display: 'flex', gap: 8 }}>
          <a href={api.reportDownloadUrl(report.id)} target="_blank" rel="noreferrer">
            <button type="button" className="report-btn"><FileText style={{ width: 13, height: 13, display: 'inline', marginRight: 4 }} /> A4 PDF (server)</button>
          </a>
          <button type="button" className="report-btn report-btn--primary" onClick={downloadPdf} disabled={pdfBusy}>
            {pdfBusy ? <><Loader2 className="w-3.5 h-3.5 animate-spin inline mr-1" /> Generating…</> : <><Download className="w-3.5 h-3.5 inline mr-1" /> Download PDF</>}
          </button>
        </div>
      </div>

      {/* ── EXECUTIVE SUMMARY ──────────────────────────────────────── */}
      <section style={{ maxWidth: 900, margin: '20px auto 0', padding: '0 16px' }}>
        <SectionLabel icon={Lightbulb} num="01" text="Executive Summary" />
        <div style={{
          background: 'linear-gradient(135deg, #FFFFFF 0%, #FBF8F2 100%)',
          border: '1px solid var(--border-soft)',
          borderRadius: 18,
          padding: 28,
          boxShadow: '0 8px 28px rgba(30,41,59,0.06)',
        }}>
          <p style={{ fontFamily: 'var(--font-serif)', fontSize: 19, lineHeight: 1.5, color: 'var(--ink-primary)', margin: '0 0 20px', fontWeight: 600 }}>
            {score.recommendation || `${topDim?.name || 'Your profile'} emerged as your strongest dimension with ${Math.round(topDim?.pct || 0)}% — indicating a clear natural inclination in this area.`}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
            <MetricChip icon={Trophy} label="Top Dimension" value={topDim?.name || '—'} accent="#D4AF37" />
            <MetricChip icon={TrendingUp} label="Top Score" value={`${Math.round(topDim?.pct || 0)}%`} accent="#10B981" />
            <MetricChip icon={BarChart3} label="Dimensions" value={String(dims.length)} accent="#2563EB" />
            <MetricChip icon={Award} label="Level" value={topDim?.level || '—'} accent="#8B5CF6" />
          </div>
          {/* Student info row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginTop: 18, paddingTop: 18, borderTop: '1px solid var(--border-soft)' }}>
            <InfoCell label="Student" value={report.student.name} />
            <InfoCell label="Email" value={report.student.email} />
            <InfoCell label="Mobile" value={report.student.phone || '—'} />
            <InfoCell label="Completed" value={completedDate} />
          </div>
        </div>
      </section>

      {/* ── SCORE VISUALISATION: RADAR + DONUT ─────────────────────── */}
      {sorted.length > 0 && (
        <section style={{ maxWidth: 900, margin: '28px auto 0', padding: '0 16px' }}>
          <SectionLabel icon={BarChart3} num="02" text="Score Visualisation" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            {/* Radar chart */}
            <div ref={chartRef} style={{ background: '#fff', border: '1px solid var(--border-soft)', borderRadius: 18, padding: 20, minHeight: 300 }}>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 15, fontWeight: 700, color: 'var(--ink-primary)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Target style={{ width: 14, height: 14, color: 'var(--accent-blue)' }} /> Dimension Radar
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#E6DEC8" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94A3B8' }} axisLine={false} />
                  <Radar dataKey="score" stroke="#2563EB" strokeWidth={2} fill="#2563EB" fillOpacity={0.25} />
                  <Tooltip formatter={(v: any) => [`${v}%`, 'Score']} labelFormatter={(_l: any, p: any) => p?.[0]?.payload?.full || ''} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            {/* Donut chart */}
            <div style={{ background: '#fff', border: '1px solid var(--border-soft)', borderRadius: 18, padding: 20, minHeight: 300 }}>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 15, fontWeight: 700, color: 'var(--ink-primary)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <PieChartIcon style={{ width: 14, height: 14, color: 'var(--accent-emerald)' }} /> Score Distribution
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} stroke="#fff" strokeWidth={2}>
                    {donutData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: any, n: any) => [`${v}%`, n]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* ── PODIUM: TOP 3 ──────────────────────────────────────────── */}
      {top3.length > 0 && (
        <section style={{ maxWidth: 900, margin: '28px auto 0', padding: '0 16px' }}>
          <SectionLabel icon={Trophy} num="03" text="Top Performers" />
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(top3.length, 3)}, 1fr)`, gap: 14, alignItems: 'flex-end' }}>
            {top3.map((d, i) => {
              const medal = ['Gold', 'Silver', 'Bronze'][i]
              const height = [180, 150, 120][i] || 100
              return (
                <div key={i} style={{
                  background: '#fff',
                  border: '1px solid var(--border-soft)',
                  borderRadius: '16px 16px 0 0',
                  padding: '20px 16px',
                  textAlign: 'center',
                  position: 'relative',
                  minHeight: height,
                  boxShadow: i === 0 ? '0 12px 32px rgba(212,175,55,0.18)' : '0 6px 18px rgba(30,41,59,0.06)',
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: '50%', margin: '0 auto 10px',
                    background: MEDAL_GRADIENTS[i] || MEDAL_GRADIENTS[2],
                    display: 'grid', placeItems: 'center',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  }}>
                    {i === 0 ? <Crown style={{ width: 22, height: 22, color: '#fff' }} /> : <Medal style={{ width: 22, height: 22, color: '#fff' }} />}
                  </div>
                  <p style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: i === 0 ? '#D4AF37' : '#64748B', margin: '0 0 4px' }}>{medal} · Rank {i + 1}</p>
                  <p style={{ fontFamily: 'var(--font-serif)', fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)', margin: '0 0 6px', lineHeight: 1.2 }}>{d.name}</p>
                  <p style={{ fontSize: 22, fontWeight: 800, color: LEVEL_COLORS[d.level] || 'var(--accent-blue)', margin: 0 }}>{Math.round(d.pct)}<span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>%</span></p>
                  <span style={{ display: 'inline-block', marginTop: 6, fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: `${LEVEL_COLORS[d.level] || '#2563EB'}18`, color: LEVEL_COLORS[d.level] || '#2563EB' }}>{d.level}</span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* ── DOMAIN BREAKDOWN (stream selector) ─────────────────────── */}
      {score.domainBreakdown && score.domainBreakdown.length > 0 && (
        <section style={{ maxWidth: 900, margin: '28px auto 0', padding: '0 16px' }}>
          <SectionLabel icon={Compass} num="04" text="Stream Comparison" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {score.domainBreakdown.map((b: any, i: number) => (
              <div key={b.code} style={{
                background: '#fff', border: i === 0 ? '2px solid #D4AF37' : '1px solid var(--border-soft)',
                borderRadius: 14, padding: 18, position: 'relative',
                boxShadow: i === 0 ? '0 8px 24px rgba(212,175,55,0.14)' : '0 4px 12px rgba(30,41,59,0.04)',
              }}>
                {i === 0 && <div style={{ position: 'absolute', top: -10, right: 14, background: '#D4AF37', color: '#fff', fontSize: 9, fontWeight: 700, padding: '3px 10px', borderRadius: 999, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Recommended</div>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ width: 28, height: 28, borderRadius: '50%', fontSize: 12, fontWeight: 800, display: 'grid', placeItems: 'center', color: '#fff', background: i === 0 ? '#D4AF37' : 'var(--ink-secondary)' }}>{i + 1}</span>
                  <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink-primary)' }}>{b.title}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, textAlign: 'center' }}>
                  <div><p style={{ fontSize: 9, color: 'var(--ink-secondary)', textTransform: 'uppercase', margin: 0 }}>Aptitude</p><p style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink-primary)', margin: '2px 0 0' }}>{b.aptitude}</p></div>
                  <div><p style={{ fontSize: 9, color: 'var(--ink-secondary)', textTransform: 'uppercase', margin: 0 }}>Interest</p><p style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink-primary)', margin: '2px 0 0' }}>{b.interest}</p></div>
                  <div><p style={{ fontSize: 9, color: 'var(--ink-secondary)', textTransform: 'uppercase', margin: 0 }}>Composite</p><p style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-blue)', margin: '2px 0 0' }}>{b.composite}</p></div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── DETAILED BREAKDOWN ─────────────────────────────────────── */}
      {sorted.length > 0 && (
        <section style={{ maxWidth: 900, margin: '28px auto 0', padding: '0 16px' }}>
          <SectionLabel icon={FileText} num={score.domainBreakdown ? '05' : '04'} text="Detailed Breakdown" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sorted.map((d, i) => {
              const color = LEVEL_COLORS[d.level] || '#2563EB'
              return (
                <div key={i} style={{
                  background: '#fff', border: '1px solid var(--border-soft)', borderRadius: 14,
                  overflow: 'hidden', boxShadow: '0 4px 12px rgba(30,41,59,0.04)',
                }}>
                  <div style={{ height: 4, background: color }} />
                  <div style={{ padding: '18px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-secondary)' }}>#{i + 1}</span>
                          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 16, fontWeight: 700, color: 'var(--ink-primary)' }}>{d.name}</span>
                          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: `${color}18`, color }}>{d.level}</span>
                        </div>
                        {d.description && <p style={{ fontSize: 12, color: 'var(--ink-secondary)', margin: 0, lineHeight: 1.5 }}>{d.description}</p>}
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <p style={{ fontSize: 28, fontWeight: 800, color: 'var(--ink-primary)', margin: 0, lineHeight: 1 }}>{Math.round(d.pct)}<span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>%</span></p>
                        <p style={{ fontSize: 10, color: 'var(--ink-secondary)', margin: '2px 0 0' }}>{d.score}/{d.maxScore} pts</p>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div style={{ height: 8, background: '#F1F5F9', borderRadius: 999, overflow: 'hidden', marginBottom: 14 }}>
                      <div style={{ height: '100%', width: `${Math.round(d.pct)}%`, background: `linear-gradient(90deg, ${color}88, ${color})`, borderRadius: 999, transition: 'width 0.6s ease' }} />
                    </div>
                    {/* Strengths + Development */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      {d.strengths?.length > 0 && (
                        <div>
                          <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-emerald)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 4 }}><CheckCircle2 style={{ width: 11, height: 11 }} /> Strengths</p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {d.strengths.slice(0, 3).map((s: string, j: number) => (
                              <span key={j} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'rgba(16,185,129,0.1)', color: '#047857', fontWeight: 500 }}>{s}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {d.developmentAreas?.length > 0 && (
                        <div>
                          <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-amber)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 4 }}><ArrowUpRight style={{ width: 11, height: 11 }} /> Development</p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {d.developmentAreas.slice(0, 3).map((s: string, j: number) => (
                              <span key={j} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'rgba(245,158,11,0.12)', color: '#B45309', fontWeight: 500 }}>{s}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* ── RECOMMENDATION CALLOUT ─────────────────────────────────── */}
      {score.recommendation && (
        <section style={{ maxWidth: 900, margin: '28px auto 0', padding: '0 16px' }}>
          <SectionLabel icon={Zap} num={score.domainBreakdown ? '06' : '05'} text="Key Recommendation" />
          <div style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #10B981 100%)',
            borderRadius: 18, padding: 28, color: '#fff', position: 'relative', overflow: 'hidden',
            boxShadow: '0 12px 32px rgba(37,99,235,0.2)',
          }}>
            <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ position: 'absolute', bottom: -30, left: -10, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
            <div style={{ position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.2)', display: 'grid', placeItems: 'center' }}>
                  <Lightbulb style={{ width: 18, height: 18 }} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.9 }}>Guidance Insight</span>
              </div>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: 18, lineHeight: 1.5, margin: 0, fontWeight: 600 }}>{score.recommendation}</p>
            </div>
          </div>
        </section>
      )}

      {/* ── INTERPRETATION (counsellor) ────────────────────────────── */}
      {user?.role !== 'STUDENT' && (
        <section style={{ maxWidth: 900, margin: '28px auto 0', padding: '0 16px' }}>
          <SectionLabel icon={Sparkles} num={score.recommendation ? (score.domainBreakdown ? '07' : '06') : (score.domainBreakdown ? '06' : '05')} text="Counsellor's Deep-Dive" />
          <div style={{ background: '#fff', border: '1px solid var(--border-soft)', borderRadius: 18, padding: 24, minHeight: 80 }}>
            {!showInterp ? (
              <div style={{ textAlign: 'center', padding: 12 }}>
                <p style={{ fontSize: 13, color: 'var(--ink-secondary)', margin: '0 0 12px' }}>Generate an AI-powered interpretation of this profile for counselling guidance.</p>
                <button type="button" className="report-btn report-btn--primary" onClick={loadInterpretation}><Sparkles style={{ width: 14, height: 14, display: 'inline', marginRight: 4 }} /> Generate Interpretation</button>
              </div>
            ) : interpretation ? (
              <div className="prose prose-sm max-w-none" style={{ color: 'var(--ink-primary)' }} dangerouslySetInnerHTML={{ __html: interpretation }} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--ink-secondary)' }}>
                <Loader2 className="w-4 h-4 animate-spin" /> Generating interpretation…
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── FOOTER ─────────────────────────────────────────────────── */}
      <footer style={{ maxWidth: 900, margin: '32px auto 40px', padding: '0 16px' }}>
        <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 20, textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)', marginBottom: 4 }}>Psychometric Testing Platform</div>
          <p style={{ fontSize: 11, color: 'var(--ink-secondary)', maxWidth: 600, margin: '0 auto', lineHeight: 1.5 }}>
            This report is based on a self-report psychometric screening instrument and is intended for guidance purposes only. It is not a clinical diagnosis. All scores are relative to the assessment's normative framework.
          </p>
        </div>
      </footer>
    </div>
  )
}

// ── Sub-components ─────────────────────────────────────────────────────────

function SectionLabel({ icon: Icon, num, text }: { icon: any; num: string; text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #2563EB, #10B981)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <Icon style={{ width: 16, height: 16, color: '#fff' }} />
      </div>
      <div>
        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-blue)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{num}</span>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 700, color: 'var(--ink-primary)', margin: 0, lineHeight: 1.2 }}>{text}</h2>
      </div>
    </div>
  )
}

function MetricChip({ icon: Icon, label, value, accent }: { icon: any; label: string; value: string; accent: string }) {
  return (
    <div style={{ background: '#fff', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ width: 36, height: 36, borderRadius: 10, background: `${accent}15`, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <Icon style={{ width: 18, height: 18, color: accent }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: 10, color: 'var(--ink-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, margin: 0 }}>{label}</p>
        <p style={{ fontFamily: 'var(--font-serif)', fontSize: 15, fontWeight: 700, color: 'var(--ink-primary)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</p>
      </div>
    </div>
  )
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p style={{ fontSize: 9, color: 'var(--ink-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700, margin: 0 }}>{label}</p>
      <p style={{ fontSize: 13, color: 'var(--ink-primary)', fontWeight: 600, margin: '3px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</p>
    </div>
  )
}

// Inline PieChart icon (recharts doesn't export one; avoid extra lucide import clash)
function PieChartIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} style={style}>
      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
      <path d="M22 12A10 10 0 0 0 12 2v10z" />
    </svg>
  )
}

// ── Helpers ────────────────────────────────────────────────────────────────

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
  const bbox = (svg as any).getBoundingClientRect?.() || { width: 600, height: 250 }
  const w = Math.max(bbox.width, 600)
  const h = Math.max(bbox.height, 250)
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
