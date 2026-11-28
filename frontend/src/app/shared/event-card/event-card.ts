import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { EVENT_TYPE_LABELS, EventResponse } from '../../core/models/event.model';

/** An event summary. The page decides which actions to show (projected inside the card). */
@Component({
  selector: 'app-event-card',
  imports: [DatePipe, MatCardModule],
  template: `
    <mat-card class="event-card">
      <mat-card-header>
        <h2 mat-card-title class="event-title">{{ event().title }}</h2>
        <mat-card-subtitle>{{ typeLabels[event().type] }}</mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        <p>
          <time [attr.datetime]="event().startDate">
            {{ event().startDate | date: 'EEEE d MMMM y, HH:mm' }}
          </time>
        </p>
        <p>{{ event().venue }}, {{ event().city }}</p>
        <p>{{ event().totalSeats }} places au total</p>
      </mat-card-content>
      <mat-card-actions>
        <ng-content />
      </mat-card-actions>
    </mat-card>
  `,
})
export class EventCard {
  readonly event = input.required<EventResponse>();
  protected readonly typeLabels = EVENT_TYPE_LABELS;
}
