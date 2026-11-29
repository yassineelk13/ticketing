import { randomUUID } from 'node:crypto';
import type { Page, Request, Route } from '@playwright/test';

type Role = 'USER' | 'ORGANIZER';
type TicketStatus = 'RESERVED' | 'PAID' | 'CANCELLED';

interface FakeUser {
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: Role;
}

interface FakeTicket {
  id: string;
  eventId: string;
  status: TicketStatus;
  createdAt: string;
}

const EVENTS = [
  {
    id: 'evt-gnawa',
    title: 'Concert Gnawa',
    description: 'Soirée musicale',
    type: 'CONCERT',
    city: 'Agadir',
    venue: 'Theatre de Verdure',
    startDate: '2099-12-20T20:00:00Z',
    totalSeats: 200,
    organizerId: 'org-1',
    attributes: { artist: 'Maalem Hamid' },
  },
  {
    id: 'evt-rap',
    title: 'Rap marocaine',
    description: 'Soirée musicale',
    type: 'CONCERT',
    city: 'Agadir',
    venue: 'Theatre de Verdure',
    startDate: '2099-12-21T20:00:00Z',
    totalSeats: 2,
    organizerId: 'org-1',
    attributes: {},
  },
];

function makeJwt(user: FakeUser): string {
  const encode = (value: object): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return [
    encode({ alg: 'HS256', typ: 'JWT' }),
    encode({ sub: user.id, email: user.email, role: user.role, exp }),
    'signature',
  ].join('.');
}

function readBody(request: Request): Record<string, unknown> {
  try {
    return (request.postDataJSON() as Record<string, unknown> | null) ?? {};
  } catch {
    return {};
  }
}

/**
 * A small in-memory copy of the backend API, answered at the browser level.
 * Payment is simulated like the real one, but deterministic: a reserved ticket becomes PAID
 * the second time the ticket list is requested (that is, on the first polling refresh).
 */
export async function installFakeApi(page: Page): Promise<void> {
  const users = new Map<string, FakeUser>();
  const tickets: FakeTicket[] = [];
  let ticketListReads = 0;

  const reply = (route: Route, status: number, body?: unknown): Promise<void> =>
    route.fulfill({
      status,
      contentType: 'application/json',
      body: body === undefined ? '' : JSON.stringify(body),
    });

  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname.slice('/api'.length);
      const method = request.method();
      const loggedIn = (request.headers()['authorization'] ?? '').startsWith('Bearer ');
      const body = readBody(request);

      if (method === 'POST' && path === '/users/register') {
        const email = String(body['email'] ?? '').toLowerCase();
        if (users.has(email)) {
          return reply(route, 409, {
            title: 'Conflict',
            status: 409,
            detail: 'Email already used',
          });
        }
        const user: FakeUser = {
          id: randomUUID(),
          email,
          password: String(body['password'] ?? ''),
          firstName: String(body['firstName'] ?? ''),
          lastName: String(body['lastName'] ?? ''),
          role: body['role'] === 'ORGANIZER' ? 'ORGANIZER' : 'USER',
        };
        users.set(email, user);
        return reply(route, 201, {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        });
      }

      if (method === 'POST' && path === '/users/login') {
        const user = users.get(String(body['email'] ?? '').toLowerCase());
        if (!user || user.password !== body['password']) {
          return reply(route, 401); // Spring Security answers 401 with an empty body
        }
        return reply(route, 200, {
          accessToken: makeJwt(user),
          tokenType: 'Bearer',
          expiresInSeconds: 3600,
        });
      }

      if (method === 'GET' && path === '/events') {
        return reply(route, 200, EVENTS);
      }

      const eventMatch = /^\/events\/([^/]+)$/.exec(path);
      if (method === 'GET' && eventMatch) {
        const event = EVENTS.find((candidate) => candidate.id === eventMatch[1]);
        return event
          ? reply(route, 200, event)
          : reply(route, 404, { title: 'Not Found', status: 404 });
      }

      if (method === 'POST' && path === '/tickets/reserve') {
        if (!loggedIn) {
          return reply(route, 401);
        }
        const eventId = String(body['eventId'] ?? '');
        if (!EVENTS.some((event) => event.id === eventId)) {
          return reply(route, 404, { title: 'Not Found', status: 404 });
        }
        const ticket: FakeTicket = {
          id: randomUUID(),
          eventId,
          status: 'RESERVED',
          createdAt: new Date().toISOString(),
        };
        tickets.push(ticket);
        return reply(route, 201, ticket);
      }

      if (method === 'GET' && path === '/tickets/my-tickets') {
        if (!loggedIn) {
          return reply(route, 401);
        }
        ticketListReads += 1;
        if (ticketListReads > 1) {
          for (const ticket of tickets) {
            if (ticket.status === 'RESERVED') {
              ticket.status = 'PAID';
            }
          }
        }
        return reply(route, 200, tickets);
      }

      // Anything else is a missing mock: fail loudly instead of hiding it.
      return reply(route, 501, { title: 'Not mocked', detail: `${method} ${path}` });
    },
  );
}
