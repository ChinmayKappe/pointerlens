// Runs a program in the language it is written in.
import { trace as c } from '../engine/interp.js';
import { trace as python } from '../python/interp.js';

export const trace = (source, options, language = 'c') => (language === 'python' ? python : c)(source, options);
