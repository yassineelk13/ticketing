import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { catchError, map, of, Subject, switchMap, tap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { EventResponse } from '../../../core/models/event.model';
import { EventService } from '../../events/event.service';
import { ownEvents } from '../own-events';
import { EmptyState } from '../../../shared/state/empty-state';
import { ErrorState } from '../../../shared/state/error-state';
import { LoadingState } from '../../../shared/state/loading-state';
import { EventCard } from '../../../shared/event-card/event-card';

type LoadState = 'loading' | 'ready' | 'error';

interface LoadResult {
  events: EventResponse[];
  failed: boolean;
}

@Component({
  selector: 'app-my-events',
  imports: [RouterLink, MatButtonModule, EventCard, EmptyState, ErrorState, LoadingState],
  templateUrl: './my-events.html',
  styleUrl: './my-events.scss',
})
export class MyEvents {
  private readonly eventService = inject(EventService);
  private readonly auth = inject(AuthService);
  private readonly reloads = new Subject<void>();

  protected readonly state = signal<LoadState>('loading');
  protected readonly events = signal<EventResponse[]>([]);

  constructor() {
    this.reloads
      .pipe(
        tap(() => this.state.set('loading')),
        switchMap(() =>
          this.eventService.list().pipe(
            map((events): LoadResult => ({ events, failed: false })),
            catchError(() => of<LoadResult>({ events: [], failed: true })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ events, failed }) => {
        this.events.set(ownEvents(events, this.auth.userId()));
        this.state.set(failed ? 'error' : 'ready');
      });

    this.reloads.next();
  }

  protected reload(): void {
    this.reloads.next();
  }
}
