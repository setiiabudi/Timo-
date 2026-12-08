export type DashboardArtKind = 'goal' | 'learning' | 'expenses' | 'insight' | 'calendar'

const artSources: Record<DashboardArtKind, string> = {
  goal: '/images/priority-target.png',
  learning: '/images/learning-cap.png',
  expenses: '/images/expense-wallet.png',
  insight: '/images/insight-bulb.png',
  calendar: '/images/calendar-mark.png',
}

export function DashboardArtIcon({ kind, size = 32, className = '' }: {
  kind: DashboardArtKind
  size?: number
  className?: string
}) {
  const classes = `dashboard-art-icon section-art-icon ${className}`.trim()

  if (kind === 'insight') {
    return (
      <svg
        className={classes}
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M20 4.5c-6.1 0-10.5 4.4-10.5 10.1 0 3.2 1.4 5.1 3.1 7.2 1.2 1.4 1.9 2.7 2 4.2h10.8c.1-1.5.8-2.8 2-4.2 1.7-2.1 3.1-4 3.1-7.2C30.5 8.9 26.1 4.5 20 4.5Z"
          fill="#FDE047"
          stroke="#1E3A5F"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M16.5 27h7M17.2 30.2h5.6M18.2 33.4h3.6" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
        <path d="M20 1.7v1.5M5.2 14.5H7M33 14.5h1.8M8.1 4.1l1.3 1.3M30.6 5.4l1.3-1.3" stroke="#D99A17" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M16 9.3c-1.5.9-2.4 2.4-2.6 4.1" stroke="#FFFDF2" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    )
  }

  return <img
    className={classes}
    src={artSources[kind]}
    width={size}
    height={size}
    style={{ width: size, height: size }}
    alt=""
    aria-hidden="true"
  />
}
