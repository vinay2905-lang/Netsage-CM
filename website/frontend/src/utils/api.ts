import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
});

export const endpoints = {
  analyze: '/api/v1/analyze',
  analysis: (id: string) => `/api/v1/analysis/${id}`,
  results: (id: string) => `/api/v1/analysis/${id}/results`,
  stream: (id: string) => `${API_BASE_URL}/api/v1/analysis/${id}/stream`,
};
