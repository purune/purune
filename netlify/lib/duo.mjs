import pg from "pg";
import { createHash, randomBytes, X509Certificate } from "node:crypto";

let pool;
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export function requireValue(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export function databaseConfig(env = process.env) {
  requireValue(env.DUO_DATABASE_URL, "서버 DB 연결 설정이 필요합니다.", 503);
  const address = new URL(env.DUO_DATABASE_URL.trim());
  // pg otherwise replaces the explicit ssl object, including its CA.
  for (const name of ["ssl", "sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    address.searchParams.delete(name);
  }
  const ca = env.DUO_DB_CA?.trim()
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(
      /-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----/g,
      (_, body) => {
        const lines = body.replace(/\s/g, "").match(/.{1,64}/g) || [];
        return `-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----`;
      },
    );
  requireValue(
    !ca ||
      (ca.startsWith("-----BEGIN CERTIFICATE-----") &&
        ca.endsWith("-----END CERTIFICATE-----")),
    "DUO_DB_CA에 인증서 파일 경로 대신 BEGIN/END를 포함한 인증서 본문 전체를 입력해 주세요.",
    503,
  );
  return {
    connectionString: address.toString(),
    max: 2,
    ssl: {
      rejectUnauthorized: true,
      ca: ca || undefined,
    },
    connectionTimeoutMillis: 7000,
    idleTimeoutMillis: 10000,
  };
}
export function databaseTlsDiagnostics(env = process.env) {
  const result = {
    version: "duo-tls-v4",
    caConfigured: Boolean(env.DUO_DB_CA?.trim()),
  };
  let config;
  try {
    config = databaseConfig(env);
  } catch {
    return { ...result, caStatus: "invalid-connection-config" };
  }
  try {
    const certificates =
      config.ssl.ca?.match(
        /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g,
      ) || [];
    result.certificateCount = certificates.length;
    result.lineBreakCount = (config.ssl.ca?.match(/\n/g) || []).length;
    result.base64BodyValid = certificates.every((pem) => {
      const body = pem
        .replace("-----BEGIN CERTIFICATE-----", "")
        .replace("-----END CERTIFICATE-----", "")
        .replace(/\s/g, "");
      return (
        body.length > 0 &&
        body.length % 4 === 0 &&
        /^[A-Za-z0-9+/]+={0,2}$/.test(body)
      );
    });
    const parsed = certificates.map((pem) => new X509Certificate(pem));
    return {
      ...result,
      caStatus: parsed.length ? "parsed" : "missing",
      certificateCount: parsed.length,
      expired: parsed.some((cert) => Date.parse(cert.validTo) < Date.now()),
      notYetValid: parsed.some(
        (cert) => Date.parse(cert.validFrom) > Date.now(),
      ),
      pooler: new URL(config.connectionString).hostname.endsWith(
        ".pooler.supabase.com",
      ),
    };
  } catch (error) {
    const parseCode =
      typeof error.code === "string" && /^ERR_[A-Z0-9_]+$/.test(error.code)
        ? error.code
        : "CERTIFICATE_PARSE_FAILED";
    return { ...result, caStatus: "invalid-certificate", parseCode };
  }
}
export async function transaction(run) {
  pool ??= new pg.Pool(databaseConfig());
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("set local search_path = duo, pg_catalog");
    const result = await run(
      async (sql, args = []) => (await client.query(sql, args)).rows,
    );
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
export async function exchange(q, token) {
  requireValue(
    typeof token === "string" && /^[a-f0-9]{64}$/.test(token),
    "유효하지 않은 초대입니다.",
    401,
  );
  const [invite] = await q(
    "delete from invites where hash=$1 and expires>now() returning side",
    [digest(token)],
  );
  requireValue(invite, "만료되었거나 사용한 초대입니다.", 401);
  const session = randomBytes(32).toString("hex");
  await q("insert into sessions values($1,$2,now()+interval '90 days')", [
    digest(session),
    invite.side,
  ]);
  return session;
}
export async function authorize(q, cookie) {
  const token = /(?:^|;\s*)__Host-duo=([a-f0-9]{64})(?:;|$)/.exec(
    cookie || "",
  )?.[1];
  requireValue(token, "이 기기에서 초대 링크를 먼저 열어 주세요.", 401);
  requireValue(
    (
      await q("select side from sessions where hash=$1 and expires>now()", [
        digest(token),
      ])
    ).length,
    "기기 연결이 만료되었습니다. 새 초대 링크를 열어 주세요.",
    401,
  );
}
export async function clock(q, lock) {
  const [row] = await q(`select revision::text, week_start(now())::text week
    from workspace where id=1 for ${lock ? "update" : "share"}`);
  return row;
}
export async function snapshot(q, stamp) {
  return {
    ...stamp,
    rosters: await q(
      "select id,side,representative,server from rosters order by side,representative",
    ),
    characters: await q("select * from characters order by level desc,name"),
    pairs: await q("select id,l,r from pairs order by position"),
    plans: await q(
      "select p.character,p.raid,p.difficulty,true as gold from plans p join characters c on c.id=p.character where c.active",
    ),
    gates:
      await q(`select g.*,a.name,w.trade,w.bound,w.since::text from gates g join raids a on a.id=g.raid
      left join lateral (select
      case when trade is not null and bound is not null then trade end trade,
      case when trade is not null and bound is not null then bound end bound,since from rewards where raid=g.raid and difficulty=g.difficulty
      and gate=g.gate and since<=(now() at time zone 'Asia/Seoul')::date order by since desc limit 1) w on true
      order by a.name,g.gate`),
    records: await q("select * from records where week=$1", [stamp.week]),
    carry: await q(
      `select r.* from records r join gates g using(raid,difficulty,gate)
      where r.week < $1 and r.period=period_start($1,g.biweekly_anchor)`,
      [stamp.week],
    ),
  };
}
export async function history(q) {
  return q(`select week::text,character,sum(trade)::int trade,sum(bound)::int bound,
    count(*) filter(where trade is null)::int pending from records
    group by week,character order by week desc`);
}
export async function game(path) {
  requireValue(
    process.env.LOSTARK_API_KEY,
    "로스트아크 API 키 설정이 필요합니다.",
    503,
  );
  const response = await fetch(
    "https://developer-lostark.game.onstove.com" + path,
    {
      headers: {
        Authorization: "bearer " + process.env.LOSTARK_API_KEY,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(9000),
    },
  );
  if (response.status === 429) {
    const reset = Number(response.headers.get("x-ratelimit-reset"));
    const seconds = Math.max(1, Math.ceil(reset - Date.now() / 1000));
    requireValue(
      false,
      `조회 한도에 도달했습니다. ${reset ? seconds : 60}초 후 다시 시도해 주세요.`,
      429,
    );
  }
  requireValue(response.ok, "공식 API 조회에 실패했습니다.", 502);
  if (response.status === 204) return null;
  return response.json();
}
export const siblings = (name) =>
  game("/characters/" + encodeURIComponent(name) + "/siblings");
export async function profile(name) {
  const p = await game(
    "/armories/characters/" + encodeURIComponent(name) + "/profiles",
  );
  requireValue(
    p?.CharacterName && p.ServerName,
    "프로필을 찾을 수 없습니다.",
    404,
  );
  const level = Number(String(p.ItemAvgLevel).replace(/,/g, ""));
  requireValue(
    Number.isFinite(level) && level > 0 && p.CharacterClassName,
    "공식 프로필 정보가 불완전합니다.",
    502,
  );
  const image =
    typeof p.CharacterImage === "string" &&
    p.CharacterImage.startsWith("https://")
      ? p.CharacterImage
      : null;
  const rawPower = p.CombatPower;
  const power =
    rawPower == null || rawPower === ""
      ? null
      : Number(String(rawPower).replace(/,/g, ""));
  return [
    p.CharacterName,
    p.ServerName,
    p.CharacterClassName,
    level,
    image,
    Number.isFinite(power) && power >= 0 ? power : null,
  ];
}
