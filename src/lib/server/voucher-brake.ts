import "server-only";

import { createMissBudget } from "./rate-limit";

// The admin may choose memorable codes, which can be guessed. Wrong codes from all visitors are counted
// together on each running copy of the site: after 100 in ten minutes, nobody can try a code on that copy
// until the window ends. A real customer very rarely meets this. Kept on globalThis so the voucher check
// page and checkout share one count.
const shared = globalThis as typeof globalThis & { __vegoraVoucherMisses?: ReturnType<typeof createMissBudget> };

export const voucherMisses = shared.__vegoraVoucherMisses ??= createMissBudget({ limit: 100, windowMs: 10 * 60_000 });
