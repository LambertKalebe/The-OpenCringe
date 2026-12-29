import { DAY_MS } from '../dataset/calendar';
import type { Metrics } from '../types';
import type { Achievement, AchievementKey, Harmony, PersonInsights } from './types';

export function findAchievements(metrics: Metrics, insights: PersonInsights[], harmony: Harmony | null): Achievement[] {
  const { total, days, streak, busiestDay, longestSilence, heatmap, people } = metrics;
  const hours = heatmap.reduce((acc, day) => acc.map((n, h) => n + day[h]), new Array<number>(24).fill(0)).filter((n) => n > 0).length;
  const laughs = people.reduce((sum, p) => sum + p.laughs, 0);
  const words = insights.reduce((sum, p) => Math.max(sum, p.uniqueWords), 0);
  const silence = longestSilence ? (longestSilence.to - longestSilence.from) / DAY_MS : 0;
  const values: [AchievementKey, number, number][] = [
    ['messages1k', total, 1000],
    ['messages10k', total, 10_000],
    ['messages100k', total, 100_000],
    ['streak7', streak?.days ?? 0, 7],
    ['streak30', streak?.days ?? 0, 30],
    ['streak100', streak?.days ?? 0, 100],
    ['year', days, 365],
    ['years3', days, 1095],
    ['day500', busiestDay?.count ?? 0, 500],
    ['comeback', silence, 30],
    ['allHours', hours, 24],
    ['laughs1k', laughs, 1000],
    ['polyglot', words, 5000],
  ];
  if (harmony?.status === 'ok') values.push(['balanced', harmony.score, 80]);
  return values
    .map(([key, value, goal]) => ({ key, done: value >= goal, progress: Math.min(1, value / goal) }))
    .sort((a, b) => Number(b.done) - Number(a.done) || (a.done ? 0 : b.progress - a.progress));
}
