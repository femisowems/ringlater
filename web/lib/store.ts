import { randomUUID } from "node:crypto";
import { DomainError, type ReceiptRecord, type TimelineEvent } from "./types";

/**
 * Storage abstraction.
 *
 * - DATABASE_URL set  -> Prisma against Neon Postgres (production path).
 * - DATABASE_URL unset, non-production -> in-memory dev store, clearly
 *   labelled dev-only. Data vanishes on restart; never use it for real links.
 * - DATABASE_URL unset, production -> fail closed: getStore() throws a 503
 *   "setup-required" DomainError. A production deploy without a database
 *   must say so loudly instead of silently losing receipts in memory.
 */
export interface ReceiptStore {
  readonly kind: "prisma" | "memory-dev";
  create(receipt: ReceiptRecord, event: Omit<TimelineEvent, "id">): Promise<void>;
  getByRef(ref: string): Promise<{ receipt: ReceiptRecord; timeline: TimelineEvent[] } | null>;
  update(receipt: ReceiptRecord, event: Omit<TimelineEvent, "id">): Promise<void>;
  listByHost(host: string, limit?: number): Promise<ReceiptRecord[]>;
}

/* ---------------- in-memory dev store ---------------- */

interface MemoryData {
  receipts: Map<string, ReceiptRecord>;
  timeline: Map<string, TimelineEvent[]>;
}

// Survive Next.js dev HMR module reloads.
const globalForStore = globalThis as unknown as { __ringlaterMemory?: MemoryData };
const memory: MemoryData =
  globalForStore.__ringlaterMemory ??
  (globalForStore.__ringlaterMemory = { receipts: new Map(), timeline: new Map() });

const memoryStore: ReceiptStore = {
  kind: "memory-dev",
  async create(receipt, event) {
    if (memory.receipts.has(receipt.ref)) {
      throw new DomainError(409, "ref_exists", "A receipt with this ref already exists.");
    }
    memory.receipts.set(receipt.ref, { ...receipt });
    memory.timeline.set(receipt.ref, [{ ...event, id: randomUUID() }]);
  },
  async getByRef(ref) {
    const receipt = memory.receipts.get(ref);
    if (!receipt) return null;
    return {
      receipt: { ...receipt },
      timeline: [...(memory.timeline.get(ref) ?? [])].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      ),
    };
  },
  async listByHost(host, limit = 100) {
    return [...memory.receipts.values()].filter((r) => r.host === host)
      .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)).slice(0, limit)
      .map((r) => ({ ...r }));
  },
  async update(receipt, event) {
    memory.receipts.set(receipt.ref, { ...receipt });
    const list = memory.timeline.get(receipt.ref) ?? [];
    list.push({ ...event, id: randomUUID() });
    memory.timeline.set(receipt.ref, list);
  },
};

/* ---------------- Prisma store (Neon Postgres) ---------------- */

// Minimal structural type so typecheck/build do not depend on a generated
// Prisma client being present before `prisma generate` has run.
interface PrismaLike {
  receipt: {
    create(args: unknown): Promise<unknown>;
    findUnique(args: unknown): Promise<Record<string, unknown> | null>;
    findMany(args: unknown): Promise<Array<Record<string, unknown>>>;
    update(args: unknown): Promise<unknown>;
  };
  timelineEvent: { create(args: unknown): Promise<unknown> };
  $transaction<T>(fn: (tx: PrismaLike) => Promise<T>): Promise<T>;
}

const globalForPrisma = globalThis as unknown as { __ringlaterPrisma?: PrismaLike };

async function prismaClient(): Promise<PrismaLike> {
  if (!globalForPrisma.__ringlaterPrisma) {
    const mod = (await import("@prisma/client")) as unknown as {
      PrismaClient: new () => PrismaLike;
    };
    globalForPrisma.__ringlaterPrisma = new mod.PrismaClient();
  }
  return globalForPrisma.__ringlaterPrisma;
}

function toRow(r: ReceiptRecord) {
  return {
    id: r.id,
    ref: r.ref,
    kind: r.kind,
    status: r.status,
    callerName: r.callerName,
    callerMobile: r.callerMobile,
    recipientNumber: r.recipientNumber,
    recipientLabel: r.recipientLabel,
    scheduledFor: new Date(r.scheduledFor),
    reason: r.reason,
    detail: r.detail,
    host: r.host,
    cancelReason: r.cancelReason,
    recipientTokenHash: r.recipientTokenHash,
    callerTokenHash: r.callerTokenHash,
    expiresAt: new Date(r.expiresAt),
    createdAt: new Date(r.createdAt),
    updatedAt: new Date(r.updatedAt),
  };
}

function fromRow(row: Record<string, unknown>): ReceiptRecord {
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));
  const str = (v: unknown) => (v == null ? null : String(v));
  return {
    id: String(row.id),
    ref: String(row.ref),
    kind: row.kind as ReceiptRecord["kind"],
    status: row.status as ReceiptRecord["status"],
    callerName: str(row.callerName),
    callerMobile: str(row.callerMobile),
    recipientNumber: String(row.recipientNumber),
    recipientLabel: str(row.recipientLabel),
    scheduledFor: iso(row.scheduledFor),
    reason: str(row.reason),
    detail: str(row.detail),
    host: str(row.host),
    cancelReason: str(row.cancelReason),
    recipientTokenHash: String(row.recipientTokenHash),
    callerTokenHash: String(row.callerTokenHash),
    expiresAt: iso(row.expiresAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

const prismaStore: ReceiptStore = {
  kind: "prisma",
  async create(receipt, event) {
    const db = await prismaClient();
    try {
      await db.$transaction(async (tx) => {
        await tx.receipt.create({ data: toRow(receipt) });
        const { receiptRef: _rr, ...eventData } = event;
        await tx.timelineEvent.create({
          data: { id: randomUUID(), receiptId: receipt.id, ...eventData, createdAt: new Date(event.createdAt) },
        });
      });
    } catch (e) {
      if (typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002") {
        throw new DomainError(409, "ref_exists", "A receipt with this ref already exists.");
      }
      throw e;
    }
  },
  async getByRef(ref) {
    const db = await prismaClient();
    const row = await db.receipt.findUnique({
      where: { ref },
      include: { timeline: { orderBy: { createdAt: "asc" } } },
    });
    if (!row) return null;
    const rawTimeline = (row.timeline as Array<Record<string, unknown>>) ?? [];
    return {
      receipt: fromRow(row),
      timeline: rawTimeline.map((t) => ({
        id: String(t.id),
        receiptRef: ref,
        actor: t.actor as TimelineEvent["actor"],
        action: String(t.action),
        note: String(t.note),
        createdAt: t.createdAt instanceof Date ? t.createdAt.toISOString() : String(t.createdAt),
      })),
    };
  },
  async listByHost(host, limit = 100) {
    const db = await prismaClient();
    const rows = await db.receipt.findMany({ where: { host }, orderBy: { scheduledFor: "asc" }, take: limit });
    return rows.map(fromRow);
  },
  async update(receipt, event) {
    const db = await prismaClient();
    await db.$transaction(async (tx) => {
      const { id: _id, ref: _ref, createdAt: _c, ...data } = toRow(receipt);
      await tx.receipt.update({ where: { ref: receipt.ref }, data });
      const { receiptRef: _rr, ...eventData } = event;
      await tx.timelineEvent.create({
        data: { id: randomUUID(), receiptId: receipt.id, ...eventData, createdAt: new Date(event.createdAt) },
      });
    });
  },
};

/* ---------------- selection ---------------- */

export function getStore(): ReceiptStore {
  if (process.env.DATABASE_URL) return prismaStore;
  if (process.env.NODE_ENV === "production") {
    throw new DomainError(
      503,
      "setup-required",
      "RingLater web is not set up yet: DATABASE_URL (Neon Postgres) must be configured. Receipts are not being stored.",
    );
  }
  return memoryStore;
}

/** Test helper: wipe the in-memory dev store. */
export function __resetMemoryStoreForTests(): void {
  memory.receipts.clear();
  memory.timeline.clear();
}
