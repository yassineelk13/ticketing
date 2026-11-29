import { randomUUID } from 'node:crypto';
import type { Page, Request, Route } from '@playwright/test';

export type Role = 'USER' | 'ORGANIZER';
export type TicketStatus = 'RESERVED' | 'PAID' | 'CANCELLED';

export interface FakeUser {
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: Role;
}

export interface FakeTicket {
  id: string;
  eventId: string;
  status: TicketStatus;
  createdAt: string;
}

export interface FakeApiOptions {
  /** true (default): a RESERVED ticket becomes PAID on the first refresh. false: statuses never change. */
  autoPay?: boolean;
}

export interface FakeApi {
  /** Creates a user and stores its session token before the page loads. */
  signIn(role: Role): Promise<FakeUser>;
  /** Adds a ticket to the simulated database. */
  addTicket(eventId: string, status: TicketStatus): FakeTicket;
}

function inDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(20, 0, 0, 0);
  return date.toISOString();
}

const EVENTS = [
  {
    id: 'evt-gnawa',
    title: 'Concert Gnawa',
    description: 'Soirée musicale',
    type: 'CONCERT',
    city: 'Agadir',
    venue: 'Theatre de Verdure',
    startDate: inDays(30),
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
    startDate: inDays(35),
    totalSeats: 2,
    organizerId: 'org-1',
    attributes: {},
  },
  {
    id: 'evt-meetup',
    title: 'Meetup Angular',
    description: 'Talks et réseautage autour d’Angular',
    type: 'CONFERENCE',
    city: 'Casablanca',
    venue: 'Technopark',
    startDate: inDays(45),
    totalSeats: 120,
    organizerId: 'org-1',
    attributes: { language: 'Français' },
  },
  {
    id: 'evt-trail',
    title: 'Trail du Souss',
    description: 'Course de 21 km dans l’arrière-pays',
    type: 'SPORT',
    city: 'Agadir',
    venue: 'Plage d’Agadir',
    startDate: inDays(60),
    totalSeats: 300,
    organizerId: 'org-1',
    attributes: { distance: '21 km' },
  },
];

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function makeJwt(user: FakeUser): string {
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

function subjectOf(request: Request): string | null {
  const token = (request.headers()['authorization'] ?? '').replace(/^Bearer\s+/i, '');
  const payload = token.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
    };
    return typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}

function publicProfile(user: FakeUser) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
  };
}

/**
 * A small in-memory copy of the backend API, answered at the browser level.
 * By default a reserved ticket becomes PAID the second time the ticket list is requested
 * (the first polling refresh), so the live status update can be tested without waiting.
 */
export async function installFakeApi(page: Page, options: FakeApiOptions = {}): Promise<FakeApi> {
  const autoPay = options.autoPay ?? true;
  const users = new Map<string, FakeUser>();
  const tickets: FakeTicket[] = [];
  let ticketListReads = 0;

  const findById = (id: string | null): FakeUser | undefined =>
    id ? [...users.values()].find((user) => user.id === id) : undefined;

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
        return reply(route, 201, publicProfile(user));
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

      if (path === '/users/me') {
        const user = loggedIn ? findById(subjectOf(request)) : undefined;
        if (!user) {
          return reply(route, 401);
        }
        if (method === 'GET') {
          return reply(route, 200, publicProfile(user));
        }
        if (method === 'PUT') {
          user.firstName = String(body['firstName'] ?? user.firstName);
          user.lastName = String(body['lastName'] ?? user.lastName);
          return reply(route, 200, publicProfile(user));
        }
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
        if (autoPay && ticketListReads > 1) {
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

  return {
    async signIn(role) {
      const user: FakeUser = {
        id: role === 'ORGANIZER' ? 'org-1' : randomUUID(), // org-1 owns the simulated events
        email: `${role.toLowerCase()}@example.com`,
        password: 'password123',
        firstName: role === 'ORGANIZER' ? 'Omar' : 'Aya',
        lastName: 'Benali',
        role,
      };
      users.set(user.email, user);
      await page.addInitScript((token: string) => {
        sessionStorage.setItem('billetterie.access-token', token);
      }, makeJwt(user));
      return user;
    },

    addTicket(eventId, status) {
      const ticket: FakeTicket = {
        id: randomUUID(),
        eventId,
        status,
        createdAt: new Date().toISOString(),
      };
      tickets.push(ticket);
      return ticket;
    },
  };
}
