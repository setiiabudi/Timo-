import { BookOpen, Brain, Briefcase, Calculator, ChartNoAxesColumnIncreasing, Code2, Compass, Database, FlaskConical, Globe2, Languages, Layers, Music, Palette } from 'lucide-react'

const icons = {
  code: Code2,
  brain: Brain,
  database: Database,
  chart: ChartNoAxesColumnIncreasing,
  globe: Globe2,
  book: BookOpen,
  calculator: Calculator,
  palette: Palette,
  music: Music,
  language: Languages,
  science: FlaskConical,
  briefcase: Briefcase,
  compass: Compass,
  layers: Layers,
}

export function LearningModuleIcon({ icon, size = 20 }: { icon: string; size?: number }) {
  const Icon = icons[icon as keyof typeof icons] ?? BookOpen
  return <Icon size={size} aria-hidden="true" />
}
