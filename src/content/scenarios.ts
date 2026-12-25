import type { AgeGroup, Scenario } from '../game/types';
import data from './scenarios.json';

export const SCENARIOS = data as Scenario[];

export const scenariosFor = (ageGroup: AgeGroup) =>
  SCENARIOS.filter((scenario) => scenario.ageGroup === ageGroup);
