export function CircularProgress({ value, size = 76, stroke = 8, label, tone = 'green' }: {
  value: number; size?: number; stroke?: number; label: string; tone?: 'blue' | 'green'
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value)))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (safe / 100) * circumference
  return <span className={`circular-progress circular-progress-${tone}`} style={{ width: size, height: size }} role="img" aria-label={`${label}: ${safe}%`}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="circular-track" cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} />
      <circle className="circular-value" cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
    <strong>{safe}%</strong>
  </span>
}
