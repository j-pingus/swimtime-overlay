import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../api/api.service';
import { EventAndHeatDto } from '../api/api.models';

export interface SessionEventRow {
  number: string;
  distance: string;
  stroke: string;
  category: string;
  time: string;
  heatsNumber: string;
}

@Injectable({ providedIn: 'root' })
export class SessionEventsService {
  private readonly api = inject(ApiService);

  private readonly _sessions = signal<{ number: number; name: string }[]>([]);
  private readonly _eventRowsMap = signal<Map<number, SessionEventRow[]>>(new Map());
  private readonly _loading = new Set<number>();
  private _sessionsLoaded = false;

  readonly sessions = this._sessions.asReadonly();

  loadSessions(): void {
    if (this._sessionsLoaded) return;
    this._sessionsLoaded = true;
    this.api.getCompetitionInfo().subscribe({
      next: (info) => this._sessions.set((info.sessions ?? []).map(s => ({ number: s.number, name: s.name }))),
      error: () => {},
    });
  }

  loadEventRows(sessionNumber: number): void {
    if (this._loading.has(sessionNumber) || this._eventRowsMap().has(sessionNumber)) return;
    this._loading.add(sessionNumber);
    this.api.getSessionHeats(sessionNumber).subscribe({
      next: (heats) => {
        const rows = buildEventRows(heats);
        this._eventRowsMap.update(m => new Map(m).set(sessionNumber, rows));
      },
      error: () => this._loading.delete(sessionNumber),
    });
  }

  getEventRows(sessionNumber: number | null): SessionEventRow[] {
    if (sessionNumber == null) return [];
    return this._eventRowsMap().get(sessionNumber) ?? [];
  }
}

function buildEventRows(heats: EventAndHeatDto[]): SessionEventRow[] {
  const map = new Map<string, EventAndHeatDto[]>();
  for (const h of heats) {
    const key = h.event ?? '?';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(h);
  }
  return Array.from(map.entries()).map(([number, eventHeats]) => {
    const first = eventHeats[0];
    return {
      number,
      distance: first.distance ?? '',
      stroke: first.stroke ?? '',
      category: first.category ?? '',
      time: first.time ?? '',
      heatsNumber: first.countHeats != null ? String(first.countHeats) : '',
    };
  });
}
