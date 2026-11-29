import { TICKET_STATUS_ICONS, TICKET_STATUS_LABELS } from './ticket.model';

describe('ticket status metadata', () => {
  it('has a label and an icon for every status', () => {
    expect(Object.keys(TICKET_STATUS_ICONS).sort()).toEqual(
      Object.keys(TICKET_STATUS_LABELS).sort(),
    );
  });
});
