export const fragmentChoices = [
  { id: 'rChoice30', amount: 30, rOnly: true },
  { id: 'rChoice60', amount: 60, rOnly: true },
  { id: 'choice20', amount: 20, rOnly: false },
  { id: 'choice30', amount: 30, rOnly: false },
  { id: 'choice40', amount: 40, rOnly: false },
  { id: 'choice50', amount: 50, rOnly: false },
  { id: 'choice60', amount: 60, rOnly: false },
] as const

export function isRecruitmentResource(id: string) {
  return id === 'records' || id === 'tickets' || fragmentChoices.some(choice => choice.id === id)
}

const ticketsByChapter: Record<string, number[]> = {
  '1': [1, 1, 1, 1, 3, 1, 1, 1, 1, 4],
  '2': [1, 1, 1, 1, 5, 1, 1, 1, 1, 7],
  '3': [2, 2, 2, 2, 4, 2, 2, 2, 2, 5],
  '4': [2, 2, 2, 2, 6, 2, 2, 2, 2, 8],
  '5': [3, 3, 3, 3, 5, 3, 3, 3, 3, 6],
}

const choiceByStage: Record<string, typeof fragmentChoices[number]['id']> = {
  '1-5': 'rChoice30', '1-10': 'rChoice60',
  '2-5': 'choice20', '2-10': 'choice30',
  '3-5': 'choice30', '3-10': 'choice40',
  '4-5': 'choice50', '4-10': 'choice60',
  '5-5': 'choice50', '5-10': 'choice60',
}

/** New first-clear grants only. Older saves already received the original records. */
export function recruitmentRewards(number: string): Record<string, number> {
  const [chapter, stage] = number.split('-')
  const tickets = ticketsByChapter[chapter]?.[Number(stage) - 1]
  if (!tickets) return {}
  const choice = choiceByStage[number]
  return choice ? { tickets, [choice]: 1 } : { tickets }
}
