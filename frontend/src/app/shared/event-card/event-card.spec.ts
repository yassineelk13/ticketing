import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EventResponse } from '../../core/models/event.model';
import { EventCard } from './event-card';

const sample: EventResponse = {
  id: 'e1',
  title: 'Concert Gnawa',
  description: null,
  type: 'CONCERT',
  city: 'Agadir',
  venue: 'Theatre de Verdure',
  startDate: '2026-12-20T20:00:00Z',
  totalSeats: 200,
  organizerId: 'o1',
  attributes: {},
};

@Component({
  imports: [EventCard],
  template: `
    <app-event-card [event]="event">
      <a class="action" href="/somewhere">Action</a>
    </app-event-card>
  `,
})
class Host {
  readonly event = sample;
}

describe('EventCard', () => {
  it('shows the event summary and the actions given by the page', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;

    expect(root.querySelector('h2.event-title')?.textContent).toContain('Concert Gnawa');
    expect(root.textContent).toContain('Concert');
    expect(root.textContent).toContain('Theatre de Verdure, Agadir');
    expect(root.textContent).toContain('200 places au total');
    expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-20T20:00:00Z');
    expect(root.querySelector('.event-card a.action')).not.toBeNull();
  });

  it('shows the icon and the colour group of the event type', async () => {
    const fixture = TestBed.createComponent(EventCard);
    fixture.componentRef.setInput('event', { ...sample, type: 'SPORT' });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;

    expect(root.querySelector('.type-icon')?.textContent).toContain('sports_soccer');
    expect(root.querySelector('.event-card')?.getAttribute('data-type')).toBe('SPORT');
  });

  it('hides the date badge from assistive technologies (the full date is in the text)', async () => {
    const fixture = TestBed.createComponent(EventCard);
    fixture.componentRef.setInput('event', sample);
    await fixture.whenStable();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.date-badge');
    expect(badge?.getAttribute('aria-hidden')).toBe('true');
  });
});
