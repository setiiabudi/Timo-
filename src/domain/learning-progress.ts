import { learningOverview, moduleProgress } from './learning'
import type { LearningMaterial, LearningModule, PracticeAttempt } from './types'

export type LearningDashboardState =
  | { status: 'empty' }
  | { status: 'active'; module: LearningModule; progress: number }
  | { status: 'complete'; completedCount: number }

export function learningDashboardState(modules: LearningModule[], materials: LearningMaterial[] = [], attempts: PracticeAttempt[] = []): LearningDashboardState {
  if (!modules.length) return { status: 'empty' }
  const overview = learningOverview(modules, materials, attempts)
  const activeModule = modules.find((module) => module.status === 'In Progress') ?? modules.find((module) => module.status === 'Not Started')
  if (activeModule) {
    return { status: 'active', module: activeModule, progress: moduleProgress(activeModule, materials.find((material) => material.moduleId === activeModule.id), attempts) }
  }
  return { status: 'complete', completedCount: overview.completed }
}
