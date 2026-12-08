import type { LanguagePreference } from './types'

export function greetingForLocalHour(hour: number): 'Good morning' | 'Good afternoon' | 'Good evening' {
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function localizedGreeting(hour: number, language: LanguagePreference = 'en'): string {
  const english = greetingForLocalHour(hour)
  if (language === 'id') {
    if (english === 'Good morning') return 'Selamat pagi'
    if (english === 'Good afternoon') return 'Selamat siang'
    return 'Selamat malam'
  }
  return english
}
