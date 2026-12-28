import { isSupabaseAuthConfigured, isSupabaseDbConfigured } from '../supabase/server';

/**
 * Provider-ready interfaces for Email, Calendar (Google Calendar / Calendly), and AI Research.
 * All run in mock/tracking mode until external API credentials are configured.
 */

export interface EmailProvider {
  name: 'mock' | 'resend' | 'smtp';
  send(input: { to: string; subject: string; body: string }): Promise<{ ok: boolean; id?: string; error?: string }>;
}

export interface CalendarProvider {
  name: 'mock' | 'google_calendar' | 'calendly';
  createEvent(input: {
    title: string;
    startTime: string;
    durationMinutes: number;
    attendeeEmails: string[];
  }): Promise<{ ok: boolean; meetingLink?: string; externalEventId?: string }>;
}

export interface AIResearchProvider {
  name: 'mock' | 'claude' | 'openai' | 'gemini';
  summarizeLead(input: { name: string; company: string; rawNotes: string }): Promise<{
    trigger: string;
    weakPoint: string;
    scoreHint: number;
  }>;
}

export function getProviderStatuses() {
  return {
    auth: isSupabaseAuthConfigured() ? 'supabase_auth' : 'local_scrypt_cookie',
    database: isSupabaseDbConfigured() ? 'supabase_postgres' : 'local_json_store',
    whatsapp:
      (process.env.WHATSAPP_PROVIDER || 'mock').toLowerCase() === 'meta' &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env.WHATSAPP_ACCESS_TOKEN
        ? 'meta_live'
        : 'mock',
    email: process.env.EMAIL_PROVIDER || 'mock',
    calendar: process.env.CALENDAR_PROVIDER || 'mock',
    ai: process.env.AI_PROVIDER || 'mock',
  };
}
