import request from 'supertest';

// ── Env setup (must happen before any module imports that read env) ──────────
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.FRONTEND_URL = 'http://localhost:3000';
process.env.FACEBOOK_APP_ID = 'test';
process.env.FACEBOOK_APP_SECRET = 'test';
process.env.CLOUDINARY_CLOUD_NAME = 'test';
process.env.CLOUDINARY_API_KEY = 'test';
process.env.CLOUDINARY_API_SECRET = 'test';

// ── Mock Prisma ──────────────────────────────────────────────────────────────
jest.mock('../../src/lib/prisma', () => {
  return {
    __esModule: true,
    default: {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
        deleteMany: jest.fn(),
      },
      $disconnect: jest.fn(),
    },
  };
});

import app from '../../src/index';
import prisma from '../../src/lib/prisma';
import bcrypt from 'bcryptjs';

const mockCreate = prisma.user.create as jest.MockedFunction<typeof prisma.user.create>;
const mockFindUnique = prisma.user.findUnique as jest.MockedFunction<
  typeof prisma.user.findUnique
>;

// ── In-memory "users" store to simulate DB uniqueness ───────────────────────
type StoredUser = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'user';
  createdAt: Date;
};

let usersStore: StoredUser[] = [];

beforeEach(() => {
  usersStore = [];

  (mockCreate as jest.Mock).mockImplementation(async ({ data }: { data: { email: string; name: string; passwordHash: string } }) => {
    const existing = usersStore.find((u) => u.email === data.email);
    if (existing) {
      const err: NodeJS.ErrnoException & { code?: string } = new Error('Unique constraint failed');
      err.code = 'P2002';
      throw err;
    }
    const user: StoredUser = {
      id: `user-${Date.now()}-${Math.random()}`,
      email: data.email,
      name: data.name,
      passwordHash: data.passwordHash,
      role: 'user',
      createdAt: new Date(),
    };
    usersStore.push(user);
    return { id: user.id, email: user.email, name: user.name } as StoredUser;
  });

  (mockFindUnique as jest.Mock).mockImplementation(async ({ where }: { where: { email?: string; id?: string } }) => {
    if (where.email) {
      return (usersStore.find((u) => u.email === where.email) ?? null) as StoredUser | null;
    }
    if (where.id) {
      return (usersStore.find((u) => u.id === where.id) ?? null) as StoredUser | null;
    }
    return null;
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

// ── Tests ────────────────────────────────────────────────────────────────────

describe('POST /auth/register', () => {
  it('creates a user and sets a cookie', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'user@example.com', name: 'Test User', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'user@example.com', name: 'Test User' });
    expect(res.body.user.id).toBeDefined();

    // Cookie should be set
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies).toBeDefined();
    expect(cookies.some((c: string) => c.startsWith('token='))).toBe(true);
  });

  it('rejects duplicate email with 409', async () => {
    await request(app)
      .post('/auth/register')
      .send({ email: 'dup@example.com', name: 'First', password: 'pass1' });

    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'dup@example.com', name: 'Second', password: 'pass2' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });
});

describe('POST /auth/login', () => {
  it('succeeds with correct credentials', async () => {
    // Pre-seed a user with known hash
    const hash = await bcrypt.hash('correctpassword', 10);
    usersStore.push({
      id: 'user-login-test',
      email: 'login@example.com',
      name: 'Login User',
      passwordHash: hash,
      role: 'user',
      createdAt: new Date(),
    });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login@example.com', password: 'correctpassword' });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'login@example.com', name: 'Login User' });

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c: string) => c.startsWith('token='))).toBe(true);
  });

  it('rejects wrong password with 401', async () => {
    const hash = await bcrypt.hash('correctpassword', 10);
    usersStore.push({
      id: 'user-wrong-pass',
      email: 'wrong@example.com',
      name: 'Wrong Pass User',
      passwordHash: hash,
      role: 'user',
      createdAt: new Date(),
    });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'wrong@example.com', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });
});
