import { DAYS_PER_YEAR, SECONDS_PER_DAY, SECONDS_PER_YEAR } from './game-time';
import type { Settler } from './settlers';

export const SKILL_NAMES = {
  chop: 'Kácení dřeva',
  stone: 'Těžba kamene',
  mine: 'Těžba nerostů',
  build: 'Stavění',
  terrain: 'Úprava terénu',
  gather: 'Sběr bobulí',
  catch: 'Ochočování',
  hunt: 'Lukostřelba',
  carry: 'Nošení',
} as const;
export type Skill = keyof typeof SKILL_NAMES;
export type SkillPractice = Partial<Record<Skill, number>>;
export const SKILLS = Object.keys(SKILL_NAMES) as Skill[];
export const MAX_SKILL_LEVEL = 6;
const BONUS_PER_LEVEL = 20;
export const MAX_PRACTICE = (MAX_SKILL_LEVEL - 1) * SECONDS_PER_YEAR;
export const studySpeed = (academy = false) => (academy ? 8 : 4);

export const isSkill = (action: string): action is Skill =>
  Object.prototype.hasOwnProperty.call(SKILL_NAMES, action);
export const canStudySkill = (person: Settler, skill: Skill) =>
  (person.skills?.[skill] ?? 0) < MAX_PRACTICE;

export const practicedDays = (person: Settler, skill: Skill) =>
  Math.floor((person.skills?.[skill] ?? 0) / SECONDS_PER_DAY);

export const skillLevel = (person: Settler, skill: Skill) =>
  Math.min(MAX_SKILL_LEVEL, 1 + Math.floor((person.skills?.[skill] ?? 0) / SECONDS_PER_YEAR));

export function skillProgress(person: Settler, skill: Skill) {
  const level = skillLevel(person, skill);
  const days =
    level === MAX_SKILL_LEVEL ? DAYS_PER_YEAR : practicedDays(person, skill) % DAYS_PER_YEAR;
  return { level, days };
}

export const skillBonus = (person: Settler, skill: Skill) =>
  (skillLevel(person, skill) - 1) * BONUS_PER_LEVEL;

export const skillSpeed = (person: Settler, skill: Skill) => 1 + skillBonus(person, skill) / 100;

export function practiceSkill(person: Settler, skill: Skill, seconds: number) {
  const current = person.skills?.[skill] ?? 0;
  if (seconds <= 0 || current >= MAX_PRACTICE) return;
  (person.skills ??= {})[skill] = Math.min(MAX_PRACTICE, current + seconds);
}

/** Work and training both stop counting when the current task is complete. */
export function workTime(person: Settler, skill: Skill, remaining: number, dt: number) {
  const speed = skillSpeed(person, skill);
  const work = Math.min(remaining, dt * speed);
  practiceSkill(person, skill, work / speed);
  return work;
}

export function workProgress(
  person: Settler,
  skill: Skill,
  progress: number,
  duration: number,
  dt: number,
) {
  const remaining = duration * (1 - progress);
  const work = workTime(person, skill, remaining, dt);
  return work >= remaining ? 1 : progress + work / duration;
}
