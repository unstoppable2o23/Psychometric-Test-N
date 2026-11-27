'use client'
import { useEffect, useRef } from 'react'
import { useApp } from '@/lib/store'
import { api } from '@/lib/api-client'
import { renderPsychometricReport } from '@/report-renderer/renderPsychometricReport'
import { ReportPayload } from '@/report-renderer/reportPdfHelper'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'

/**
 * Cream-themed (#FAF5EC + Poppins/Lora) report view.
 *
 * This is a thin React wrapper around the pure-TypeScript report renderer in
 * `src/report-renderer/` (no React inside the renderer itself). It loads the
 * report via the existing API, maps the platform's report shape to the generic
 * `ReportPayload`, and hands off to `renderPsychometricReport()` which paints
 * the cream card + metric boxes + ranked rows into a DOM container and wires
 * the "Download PDF Report" button (pdf-lib + fontkit, client-side).
 */
export function CreamReportView({ reportId }: { reportId: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const setView = useApp((s) => s.setView)
  const user = useApp((s) => s.user)

  useEffect(() => {
    let cancelled = false
    api.report(reportId)
      .then(({ report }) => {
        if (cancelled || !containerRef.current) return
        const payload = mapReportToPayload(report)
        renderPsychometricReport(containerRef.current, payload)
      })
      .catch(() => {
        if (cancelled || !containerRef.current) return
        containerRef.current.innerHTML =
          '<div class="report-screen"><div class="report-card"><p class="report-subtitle">Unable to load this report. You may not have access, or the report is still being generated.</p></div></div>'
      })
    return () => {
      cancelled = true
    }
  }, [reportId])

  const goBack = () =>
    setView(user?.role === 'STUDENT' ? 'student-dashboard' : user?.role === 'COUNSELLOR' ? 'counsellor-dashboard' : 'admin-dashboard')

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
      <Button variant="ghost" onClick={goBack} className="mb-3 text-slate-600">
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </Button>
      <div ref={containerRef} />
    </div>
  )
}

/** Map the platform's report object (from /api/reports/[id]) to the renderer's ReportPayload. */
function mapReportToPayload(report: any): ReportPayload {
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
    generatedAt: report.attempt?.completedAt
      ? new Date(report.attempt.completedAt).toLocaleDateString('en-IN')
      : undefined,
    highlightLabel: score.recommendation ? 'Recommendation' : 'Top Dimension',
    highlightValue: score.recommendation || top?.name || '—',
    summaryText: `Completed the ${report.assessment?.shortTitle || report.assessment?.title || 'assessment'} — ${dims.length} dimensions measured.`,
    items,
  }
}
