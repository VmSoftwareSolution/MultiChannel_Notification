/**
 * Convención de commits: Conventional Commits.
 * Todas las reglas se dejan como aviso (nivel 1): commitlint muestra el problema
 * pero no bloquea el commit.
 */
import conventional from '@commitlint/config-conventional';

const ERROR = 2;
const WARNING = 1;

const rulesAsWarnings = Object.fromEntries(
  Object.entries(conventional.rules).map(([name, [level, ...options]]) => [
    name,
    [level === ERROR ? WARNING : level, ...options],
  ]),
);

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    ...rulesAsWarnings,
    'scope-enum': [WARNING, 'always', ['back', 'ui', 'script', 'repo', 'ci', 'deps']],
    'subject-case': [0],
  },
  helpUrl: 'https://www.conventionalcommits.org/es/v1.0.0/',
};
