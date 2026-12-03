# 2인 숙제 관리 배포

프로젝트 기준 폴더는 이 문서와 `netlify.toml`이 있는 곳입니다. 기존 Netlify 사이트의 빌드 명령은 `npm run build`, 게시 폴더는 `build`입니다. 전용 화면은 `/loa/duo`, 같은 출처의 서버 엔드포인트는 `/.netlify/functions/duo`입니다. Functions 디렉터리는 Netlify 기본값인 `netlify/functions`입니다. 로컬 통합 실행은 Netlify CLI의 `netlify dev`를 사용합니다.

## Supabase 최초 설정

1. Supabase 무료 프로젝트의 SQL Editor에서 `supabase/migrations/001_duo.sql`, `supabase/migrations/002_multiple_rosters.sql`, `supabase/seeds/duo.sql` 순서로 실행합니다. 이미 001과 초기 보상표를 적용한 프로젝트는 002만 한 번 실행합니다. 002는 기존 캐릭터에 원정대 ID를 연결합니다. 등록한 원정대마다 골드 캐릭터를 지정할 수 있고 기기 초대는 사람별로 유지됩니다.
2. DB 관리자로 서버 전용 LOGIN 역할을 생성하고 마이그레이션에서 생성한 `duo_runtime` 권한을 부여합니다. 아래 자리표시자를 안전하게 생성한 비밀번호로 교체합니다.

```sql
create role duo_app login inherit password '<랜덤 비밀번호>';
grant duo_runtime to duo_app;
```

3. Netlify 사이트의 Functions 런타임 환경변수에 다음 값을 추가하고 새 배포에 적용합니다. 운영과 Preview에 같은 DB를 지정하면 둘 다 같은 실제 데이터를 수정합니다.

| 변수 | 값 |
|---|---|
| `DUO_DATABASE_URL` | Supabase Connect의 transaction pooler URI. 같은 호스트·포트·DB를 쓰고 사용자명을 `duo_app.<project-ref>`로, 비밀번호를 URL 인코딩한 전용 비밀번호로 지정합니다. TLS 옵션은 코드에서 지정하므로 URI에 sslmode나 sslrootcert 파라미터를 넣지 않습니다. |
| `DUO_DB_CA` | 연결 대상 인증서 체인에 Supabase CA가 필요한 경우 대시보드에서 받은 PEM. 실제 줄바꿈과 문자 그대로의 `\n`을 모두 지원합니다. |
| `LOSTARK_API_KEY` | 공식 개발자 포털에서 발급한 JWT 원문. Bearer 접두사는 Function이 추가합니다. |

## 기기 연결

SQL Editor에서 아래 쿼리를 **기기마다 한 번씩** 실행합니다. 푸룬 기기는 `left`, 벳포 기기는 `right`를 사용하고 사이트 주소를 교체합니다. 결과 링크를 해당 사용자에게 직접 전달합니다.

```sql
with token as materialized (
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as raw
), issued as (
  insert into duo.invites(hash, side, expires)
  select encode(sha256(convert_to(raw,'UTF8')),'hex'), 'left', now()+interval '1 hour'
  from token returning side
)
select 'https://<사이트 도메인>/loa/duo#invite=' || raw as invite_url from token, issued;
```

초대는 1시간 내 한 번 사용할 수 있습니다. 연결 후 90일 동안 같은 브라우저에서 전용 URL로 접속합니다. 두 원정대 모두 편집할 수 있습니다. 기기 접속 해제는 DB 관리자가 `duo.sessions`의 해당 행을 삭제합니다. 기기를 구별하기 어려우면 해당 side의 세션을 폐기한 뒤 필요한 기기에 새 링크를 발급합니다.

## 보상표 운영

초기 목록은 기존 계산기가 다루는 5개 레이드입니다. 4막·종막 노말/하드와 세르카 노말 10개 관문의 거래·귀속 분할은 2026년 6월 24일 패치 적용 금액입니다. [공식 변경표](https://lostark.game.onstove.com/News/Notice/Views/13472)

나머지 관문은 캐릭터 관리 → 레이드 설정에서 난이도를 선택하고 게임 내 보상 화면으로 거래·귀속 금액을 확인해 등록할 수 있습니다. 미확정 관문도 체크할 수 있으며, 해당 수익은 합계에서 제외됩니다. 이번 주 미확정 기록을 정정하려면 보상 등록 후 해당 관문의 체크를 해제하고 다시 완료합니다.

패치 시 관리자는 `duo.rewards`에 관문별로 새 시행일·금액·근거 URL을 추가하고, 같은 트랜잭션에서 `update duo.workspace set revision=revision+1 where id=1`을 실행합니다. 기존 수익은 완료 당시 저장한 금액을 유지합니다. 골드 대상에서 제외된 관문에는 0/0 보상 버전을 등록합니다. 새 격주 관문을 추가할 때는 `duo.gates.biweekly_anchor`에 공식 2주 구간이 시작되는 수요일을 지정합니다. 미래 시행 보상은 한국 날짜 기준으로 선택됩니다.

## 배포 확인

- 기존 계산기와 CPM 탭, 전용 경로 직접 접속·새로고침을 확인합니다.
- 초대 없는 브라우저에서 개인 데이터 조회가 거절되고, 동일 링크를 두 번 쓸 수 없는지 확인합니다.
- 원정대 등록 → 캐릭터 선택 → 레이드 설정 → 매칭 → 둘 다 완료를 진행합니다. 반대쪽 기기를 열어 둔 상태에서 15초 뒤 체크와 통계가 일치하는지 확인합니다.
- 주차는 PostgreSQL에서 수요일 06:00 KST로 결정합니다. 주차 경계 또는 다른 기기의 변경으로 오래된 화면에서 수정하면 서버가 충돌을 반환하고 화면이 최신 데이터를 다시 읽습니다.


## 전투력 필드 추가

기존 DB는 SQL Editor에서 `supabase/migrations/003_combat_power.sql`을 한 번 실행한 뒤 캐릭터 설정의 정보 갱신을 누릅니다. 신규 설치는 001, 002, 003 순서로 실행합니다. 프로필 API의 CombatPower를 저장하며, 값이 누락된 경우 화면은 전투력 —로 표시합니다. 최대 전투력 별도 필드는 공식 변경 기록에서 확인되지 않아 최대값 추정은 하지 않습니다.

## 최대 전투력 누적

003을 실행한 DB에서 `supabase/migrations/004_max_combat_power.sql`을 한 번 실행합니다. 기존 combat_power는 현재값, max_combat_power는 서비스에서 조회한 최대값입니다. 기존 현재값을 초기 최대값으로 옮기고 DB 트리거가 등록·정보 갱신·재등록 시 최대값을 보존합니다. API가 전투력을 반환하지 않으면 현재값은 비어 있고 기존 최대값은 유지됩니다. 화면에는 최대값을 표시합니다. 최초 조회 이전의 게임 내 최고 기록은 복원할 수 없습니다.

## 전투력 수동 수정

004까지 실행한 DB에서 `supabase/migrations/005_manual_combat_power.sql`을 한 번 실행합니다. 캐릭터 설정의 전투력 수정 버튼으로 현재값과 최대값을 수정하고 저장합니다. 잘못된 최대값을 낮춰 정정할 수도 있으며 최대값은 현재값 이상이어야 합니다. 이후 API 갱신은 현재값을 새로 저장하고 최대값은 더 높은 값이 조회될 때 갱신합니다.

## React 시작 시간 초과 시 로컬 실행

PowerShell 창 하나에서 `node scripts/start-local.cjs`를 먼저 실행하고 Compiled successfully가 표시될 때까지 기다립니다. 두 번째 PowerShell에서 프로젝트 폴더로 이동하고 DUO_DATABASE_URL, LOSTARK_API_KEY, DUO_DB_CA 환경변수를 설정한 뒤 `npx.cmd netlify-cli dev --offline --port 8888`을 실행합니다. 시작 스크립트는 이미 열린 3000번 서버를 재사용합니다. 두 창을 모두 유지하고 http://localhost:8888/loa/duo로 접속합니다.

## 전체 관문 보상 행 채우기

기존 DB에서는 `supabase/migrations/006_complete_reward_rows.sql`을 실행합니다. 등록된 모든 gates 조합에 rewards 행이 생기며 기존 금액은 보존됩니다. 미입력 행의 trade/bound는 NULL입니다. 실제 0골드는 0을 입력합니다. 두 금액을 모두 입력해야 앱이 확정 보상으로 취급합니다. 수동 입력 완료 후 workspace.revision을 증가시키면 열린 화면에도 반영됩니다.
