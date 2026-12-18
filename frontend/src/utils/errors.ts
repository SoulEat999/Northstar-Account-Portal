import axios from 'axios';
import type { ApiErrorBody } from '../types/auth';

export interface ParsedApiError {
  message: string;
  code: string;
  status: number | null;
  fieldErrors: Record<string, string>;
  retryAfter: number | null;
  email?: string;
}

export function parseApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): ParsedApiError {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const data = error.response?.data;
    const status = error.response?.status ?? null;
    const fieldErrors: Record<string, string> = {};

    if (data?.errors && typeof data.errors === 'object') {
      for (const [key, value] of Object.entries(data.errors)) {
        if (Array.isArray(value) && value.length > 0) {
          fieldErrors[key] = String(value[0]);
        } else if (typeof value === 'string') {
          fieldErrors[key] = value;
        }
      }
    }

    const message =
      data?.message ||
      (status === 0 || !error.response
        ? 'Unable to reach the server. Please check that the backend is running.'
        : fallback);

    return {
      message,
      code: data?.code || 'REQUEST_ERROR',
      status,
      fieldErrors,
      retryAfter: typeof data?.retry_after === 'number' ? data.retry_after : null,
      email: data?.data?.email,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message || fallback,
      code: 'CLIENT_ERROR',
      status: null,
      fieldErrors: {},
      retryAfter: null,
    };
  }

  return {
    message: fallback,
    code: 'UNKNOWN_ERROR',
    status: null,
    fieldErrors: {},
    retryAfter: null,
  };
}
