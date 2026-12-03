import {
  authorize,
  clock,
  exchange,
  requireValue,
  snapshot,
  transaction,
  history,
  databaseTlsDiagnostics,
} from "../lib/duo.mjs";
import { mutate, prepare } from "../lib/actions.mjs";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      ...headers,
    },
  });
export default async function handler(request) {
  try {
    const url = new URL(request.url);
    const cookie = request.headers.get("cookie");
    if (request.method === "GET") {
      const result = await transaction(async (q) => {
        await authorize(q, cookie);
        const stamp = await clock(q, false);
        if (url.searchParams.get("history") === "1")
          return { ...stamp, history: await history(q) };
        if (
          url.searchParams.get("revision") === stamp.revision &&
          url.searchParams.get("week") === stamp.week
        )
          return stamp;
        return snapshot(q, stamp);
      });
      return json(result);
    }
    requireValue(request.method === "POST", "지원하지 않는 요청입니다.", 405);
    requireValue(
      request.headers.get("origin") === url.origin,
      "요청 출처를 확인해 주세요.",
      403,
    );
    requireValue(
      request.headers.get("content-type")?.startsWith("application/json"),
      "JSON 요청이 필요합니다.",
      415,
    );
    const body = await request.text();
    requireValue(body.length <= 32000, "요청이 너무 큽니다.", 413);
    let b;
    try {
      b = JSON.parse(body);
    } catch {
      requireValue(false, "잘못된 요청입니다.");
    }
    requireValue(b && typeof b.action === "string", "작업을 선택해 주세요.");
    if (b.action === "invite") {
      const token = await transaction((q) => exchange(q, b.token));
      return json({ ok: true }, 200, {
        "Set-Cookie": `__Host-duo=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=7776000`,
      });
    }
    let data;
    if (["search", "register", "refresh"].includes(b.action)) {
      await transaction((q) => authorize(q, cookie));
      data = await prepare(b.action, b);
    }
    if (b.action === "search") return json(data);
    return json(
      await transaction(async (q) => {
        await authorize(q, cookie);
        const stamp = await clock(q, true);
        requireValue(
          b.week === stamp.week && b.revision === stamp.revision,
          "다른 변경 사항이 있습니다. 최신 상태를 확인하고 다시 시도해 주세요.",
          409,
        );
        const patch = await mutate(q, b.action, b, data, stamp.week);
        const [row] = await q(
          "update workspace set revision=revision+1 where id=1 returning revision::text",
        );
        if (b.action === "checkRaid") return { ...stamp, ...row, patch };
        return snapshot(q, { ...stamp, ...row });
      }),
    );
  } catch (error) {
    if (!error.status)
      console.error("duo request failed", error.code || error.name);
    if (
      [
        "SELF_SIGNED_CERT_IN_CHAIN",
        "DEPTH_ZERO_SELF_SIGNED_CERT",
        "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
        "CERT_HAS_EXPIRED",
      ].includes(error.code)
    )
      console.error(
        "duo TLS diagnostics",
        JSON.stringify(databaseTlsDiagnostics()),
      );
    return json(
      {
        error: error.status
          ? error.message
          : "서버 요청에 실패했습니다. 연결 설정을 확인하거나 다시 시도해 주세요.",
      },
      error.status || 500,
    );
  }
}
