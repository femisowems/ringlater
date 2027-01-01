import { beforeEach, describe, expect, it } from "vitest";
import { POST as createReceipt } from "@/app/api/receipts/route";
import { GET as getReceipt } from "@/app/api/receipts/[ref]/route";
import { POST as postAction } from "@/app/api/receipts/[ref]/actions/route";
import { __resetMemoryStoreForTests } from "@/lib/store";

// Integration tests against the route handlers with the in-memory dev store
// (NODE_ENV=test, no DATABASE_URL). Fictional 555 numbers only.

let ipCounter = 0;
function req(url: string, body?: unknown, origin?: string): Request {
  ipCounter += 1;
  return new Request(url, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": `203.0.113.${ipCounter % 250}`,
      ...(origin ? { Origin: origin } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const future = () => new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

async function create(ref = "RL-7K2Q") {
  const res = await createReceipt(
    req("http://localhost:3000/api/receipts", {
      ref,
      kind: "scheduled",
      callerName: "Alex",
      callerMobile: "(437) 555-0100",
      recipientNumber: "(403) 555-0148",
      recipientLabel: "Sam",
      scheduledFor: future(),
      reason: "Existing job",
      detail: "Testing 123",
    }, "chrome-extension://abcdefghijklmnopabcdefghijklmnop"),
  );
  return { res, body: await res.json() };
}

const tokenOf = (url: string) => new URL(url).searchParams.get("t")!;

beforeEach(() => __resetMemoryStoreForTests());

describe("POST /api/receipts", () => {
  it("creates a receipt with two distinct manage links and CORS for extensions", async () => {
    const { res, body } = await create();
    expect(res.status).toBe(201);
    expect(res.headers.get("access-control-allow-origin")).toContain("chrome-extension://");
    expect(body.manageUrl).toContain("/r/RL-7K2Q?t=");
    expect(body.callerManageUrl).toContain("/r/RL-7K2Q?t=");
    expect(tokenOf(body.manageUrl)).not.toBe(tokenOf(body.callerManageUrl));
    expect(tokenOf(body.manageUrl)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(new Date(body.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("rejects invalid bodies (400) and duplicate refs (409)", async () => {
    const bad = await createReceipt(req("http://localhost:3000/api/receipts", { ref: "nope" }));
    expect(bad.status).toBe(400);
    await create();
    const dup = await create();
    expect(dup.res.status).toBe(409);
    expect(dup.body.error).toBe("ref_exists");
  });
});

describe("GET + actions round trip", () => {
  it("recipient confirms; caller sees it; hashes never leave the API", async () => {
    const { body } = await create();
    const recipientToken = tokenOf(body.manageUrl);
    const callerToken = tokenOf(body.callerManageUrl);

    const get = await getReceipt(
      req(`http://localhost:3000/api/receipts/RL-7K2Q?t=${recipientToken}`),
      { params: Promise.resolve({ ref: "RL-7K2Q" }) },
    );
    expect(get.status).toBe(200);
    const got = await get.json();
    expect(got.actor).toBe("recipient");
    expect(got.receipt.status).toBe("scheduled");
    expect(JSON.stringify(got)).not.toContain("TokenHash");
    expect(got.timeline).toHaveLength(1);

    const confirm = await postAction(
      req("http://localhost:3000/api/receipts/RL-7K2Q/actions", { t: recipientToken, action: "confirm" }),
      { params: Promise.resolve({ ref: "RL-7K2Q" }) },
    );
    expect(confirm.status).toBe(200);
    const confirmed = await confirm.json();
    expect(confirmed.receipt.status).toBe("confirmed");
    expect(confirmed.notificationPreview).toContain("Manage: <their link>");
    expect(confirmed.notificationPreview).not.toContain(callerToken);
    expect(confirmed.timeline).toHaveLength(2);

    // recipient cannot change the callback number
    const forbidden = await postAction(
      req("http://localhost:3000/api/receipts/RL-7K2Q/actions", {
        t: recipientToken,
        action: "edit",
        callerMobile: "(437) 555-0199",
      }),
      { params: Promise.resolve({ ref: "RL-7K2Q" }) },
    );
    expect(forbidden.status).toBe(403);

    // caller reschedules, then cancels; further mutation is 409
    const move = await postAction(
      req("http://localhost:3000/api/receipts/RL-7K2Q/actions", {
        t: callerToken,
        action: "reschedule",
        scheduledFor: future(),
      }),
      { params: Promise.resolve({ ref: "RL-7K2Q" }) },
    );
    expect((await move.json()).receipt.status).toBe("rescheduled");

    const cancel = await postAction(
      req("http://localhost:3000/api/receipts/RL-7K2Q/actions", { t: callerToken, action: "cancel" }),
      { params: Promise.resolve({ ref: "RL-7K2Q" }) },
    );
    expect((await cancel.json()).receipt.status).toBe("cancelled");

    const after = await postAction(
      req("http://localhost:3000/api/receipts/RL-7K2Q/actions", { t: recipientToken, action: "confirm" }),
      { params: Promise.resolve({ ref: "RL-7K2Q" }) },
    );
    expect(after.status).toBe(409);
  });

  it("invalid token / unknown ref are an indistinguishable 404 with no PII", async () => {
    await create();
    for (const [ref, t] of [
      ["RL-7K2Q", "x".repeat(43)],
      ["RL-ZZZZ", "x".repeat(43)],
      ["RL-7K2Q", ""],
    ]) {
      const res = await getReceipt(req(`http://localhost:3000/api/receipts/${ref}?t=${t}`), {
        params: Promise.resolve({ ref }),
      });
      expect(res.status).toBe(404);
      const text = await res.text();
      expect(text).not.toContain("555");
      expect(text).not.toContain("Alex");
    }
  });
});
