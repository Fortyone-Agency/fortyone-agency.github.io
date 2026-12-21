/**
 * Short-lived shared state. Neither object stores names, addresses, messages
 * or IPs: callers pass keyed hashes, and an alarm deletes everything on expiry.
 */

import { DurableObject } from "cloudflare:workers";

/** Counts attempts for one source in a fixed window. */
export class RateLimiter extends DurableObject {
  async hit(limit, windowSeconds) {
    const now = Date.now();
    let window = await this.ctx.storage.get("window");
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + windowSeconds * 1000 };
      await this.ctx.storage.setAlarm(window.resetAt);
    }
    if (window.count >= limit) {
      return { allowed: false, retryAfter: Math.ceil((window.resetAt - now) / 1000) };
    }
    window.count += 1;
    await this.ctx.storage.put("window", window);
    return { allowed: true };
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

/** Longer than a delivery attempt can take, in case the Worker dies mid-send. */
const LEASE_MS = 30_000;
/** Resend remembers idempotency keys for the same 24 hours. */
const KEEP_MS = 24 * 60 * 60 * 1000;

/** Tracks one submission ID so that retries never send a second email. */
export class SubmissionLedger extends DurableObject {
  /**
   * Returns the status "reserved", "accepted", "in_flight" or "conflict".
   * `receivedAt` stays the same across retries: Resend refuses a repeated
   * idempotency key if the email body differs.
   */
  async reserve(contentHash) {
    const now = Date.now();
    let entry = await this.ctx.storage.get("entry");
    if (!entry) {
      entry = { contentHash, receivedAt: now, accepted: false, leaseUntil: 0 };
      await this.ctx.storage.setAlarm(now + KEEP_MS);
    }
    if (entry.contentHash !== contentHash) return { status: "conflict" };
    if (entry.accepted) return { status: "accepted" };
    if (entry.leaseUntil > now) return { status: "in_flight" };

    entry.leaseUntil = now + LEASE_MS;
    await this.ctx.storage.put("entry", entry);
    return { status: "reserved", receivedAt: entry.receivedAt };
  }

  /** Records the outcome of a reserved attempt. */
  async settle(accepted) {
    const entry = await this.ctx.storage.get("entry");
    if (entry) await this.ctx.storage.put("entry", { ...entry, accepted, leaseUntil: 0 });
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
