import {PageId} from './catering';

export type AppPageId = 'ringkasan' | PageId | 'evaluasi-model';

export type BusinessMode = 'event' | 'daily';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ToastVariant = 'success' | 'info' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

export interface ProgressProcessConfig {
  title: string;
  steps: string[];
}
