import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { EVENT_TYPE_ICONS, EVENT_TYPE_LABELS, EventResponse } from '../../core/models/event.model';

/** An event summary. The page decides which actions to show (projected at the bottom). */
@Component({
  selector: 'app-event-card',
  imports: [DatePipe, MatIconModule],
  templateUrl: './event-card.html',
  styleUrl: './event-card.scss',
})
export class EventCard {
  readonly event = input.required<EventResponse>();
  protected readonly typeLabels = EVENT_TYPE_LABELS;
  protected readonly typeIcons = EVENT_TYPE_ICONS;
}
