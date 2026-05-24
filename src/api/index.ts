// Single import point for the rest of the app.
// Components must import { api } from '@/api' (or relative path) — never mockApi directly.
// To swap in the real backend later, change ONLY this file.

import type { Api } from './Api';
import { mockApi } from './mockApi';

export const api: Api = mockApi;

export type { Api } from './Api';
export * from './types';
