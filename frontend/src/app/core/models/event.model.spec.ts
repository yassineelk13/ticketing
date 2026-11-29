import { EVENT_TYPE_ICONS, EVENT_TYPE_LABELS } from './event.model';

describe('event type metadata', () => {
  it('has a label and an icon for every event type', () => {
    expect(Object.keys(EVENT_TYPE_ICONS).sort()).toEqual(Object.keys(EVENT_TYPE_LABELS).sort());
    expect(Object.values(EVENT_TYPE_ICONS).every((icon) => icon.length > 0)).toBe(true);
  });
});
