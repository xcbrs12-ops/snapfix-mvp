# PartSnap (구 SnapFix) MVP

현장 설치 매뉴얼을 저장해 두고, 부품·배선 사진 한 장으로 해당 매뉴얼 페이지를 찾아 19개국 언어로 번역·체크리스트·엑셀(.xlsx) 내보내기까지 해 주는 **현장 설치 도우미 + 장비 고장 진단 AI 디버거**입니다. 사진과 증상·매뉴얼 텍스트로 원인을 역추적하고 실행 가능한 처방 카드를 반환하는 흐름은 고장 진단 보조 탭으로 함께 제공됩니다. 웹(`/app`)과 Android 앱(`app/`) 모두 같은 PartSnap API를 사용합니다.

## 프로젝트 구조

```text
snapfix-mvp/
├── app/                      # React Native (Expo SDK 52, expo-router) 모바일 앱 — PartSnap
│   ├── app/
│   │   ├── _layout.tsx       # expo-router Stack 레이아웃 (한/영 토글, 9개 화면)
│   │   ├── index.tsx         # PartSnap 홈 — 매뉴얼 보관함(PDF 추가·저장·클릭 선택·삭제) + 번역 언어 선택
│   │   ├── match.tsx         # 사진 촬영/앨범 → /api/manuals/photo-keywords·match-photo → 매칭 페이지·주의사항·번역
│   │   ├── checklist.tsx     # /api/manuals/checklist 설치 순서도·체크리스트 + translate-checklist + 체크 저장
│   │   ├── worklogs.tsx      # 작업 이력(매칭·체크리스트·진단) + 엑셀(.xlsx) 일괄 저장/초기화
│   │   ├── diagnosis.tsx     # 고장 진단 입력(장비·증상·사진·매뉴얼/슬라이서) & 30일 테스터 패스
│   │   ├── follow-up.tsx     # AI 2문항 역추적 화면 → /api/diagnose/step2
│   │   ├── prescription.tsx  # 처방 액션 카드 & 해결 여부 피드백 → /api/feedback + 진단 엑셀 내보내기
│   │   └── logs.tsx          # 내 장비 해결 DB (저장된 장비 프로필·진단 기록/해결 상태)
│   ├── components/
│   │   └── TargetLangChips.tsx # 19개국 번역 언어 선택 칩
│   ├── lib/
│   │   ├── api.ts            # 백엔드 API 클라이언트(진단·매뉴얼 파싱·photo-keywords·match-photo·translate-page·checklist·translate-checklist)
│   │   ├── i18n.ts           # 한국어/영어 UI 문구·로케일·번역 대상 언어(targetLang) 전역 상태
│   │   ├── languages.ts      # 19개국 언어 목록·정규화
│   │   ├── manual-library.ts # 기기 매뉴얼 보관함(AsyncStorage + 앱 저장소 PDF)·키워드·매칭 페이지 prefilter
│   │   ├── work-logs.ts      # 작업 이력 저장(partsnap_work_logs_v1, 최대 200건)·빌더
│   │   ├── excel.ts          # SheetJS(.xlsx) 생성 + expo-file-system 저장 + expo-sharing 공유
│   │   ├── export-i18n.ts    # 엑셀 헤더 라벨 19개국 번역(웹과 동일)
│   │   ├── local-logs.ts     # 기기 로컬 장비 프로필·진단 기록 저장소 (AsyncStorage)
│   │   └── device.ts         # 익명 기기 ID(X-Device-Id)
│   ├── app.json              # Expo 설정 (앱 이름 PartSnap, 패키지 com.snapfix.app, 권한)
│   ├── babel.config.js
│   ├── package.json
│   └── tsconfig.json
├── vercel.json               # Vercel 배포 설정 (랜딩 / + FastAPI /api/*)
├── backend/                  # FastAPI 진단 서버
│   ├── main.py               # /api/diagnose/*, /api/parse-slicer, /api/parse-manual, /api/manuals/*, /api/codes/*, /api/feedback
│   ├── tests/
│   │   └── test_features.py  # 매뉴얼 RAG·photo match·체크리스트·다국어·테스터 코드 한도 TestClient 테스트
│   ├── parsers/
│   │   └── gcode_parser.py   # .3mf / .gcode 슬라이서 설정 추출기
│   └── requirements.txt
├── landing/                  # 랜딩·PartSnap 웹 체험판(/app)·어드민(/admin)·개인정보처리방침(/privacy)
├── store-assets/             # Google Play 등록 패키지 (문구·아이콘·Feature Graphic·스크린샷)
└── supabase/
    └── schema.sql            # diagnoses, feedback_logs, equipment_profiles, manual_documents, manual_chunks, tester_codes, tester_redemptions
```

## 핵심 흐름
1. `POST /api/parse-slicer` (선택): `.gcode` 또는 `.3mf` 파일을 업로드하면 슬라이서 설정 JSON을 추출해 반환
2. `POST /api/diagnose/step1`: 사진(base64) + 장비 힌트/증상 + 선택적 설정값을 받아 증상 태깅 + **역추적 질문 2개** 생성 (`mode` 기본값 `"field"`, 레거시 `"maker"`도 허용, `locale`/`target_lang`: 지원 언어 코드·언어명 — `ko`, `en`, `ja`, `zh-CN`, `zh-TW`, `es`, `de`, `fr`, `pt`, `it`, `vi`, `th`, `id`, `ar`, `ru`, `hi`, `tr`, `pl`, `nl`, 기본 `en`)
3. `POST /api/diagnose/step2`: 장비/증상 + 사용자 답변(2개)을 받아 **확신도 순 원인 + 구체적 수정 수치/부품 처방 카드**와 `diagnosis_id`, `matched_fixes_count` 반환 (`mode` 기본값 `"field"`, `locale: "ko"`이면 모든 사용자 노출 문구를 한국어로 생성). `feedback_logs`의 해결(`solved=true`) 사례 중 장비/증상 키워드가 겹치는 최근 사례(최대 3건)를 `Verified Past Field Fixes (from solved feedback_logs)` 섹션으로 프롬프트에 주입
4. `POST /api/feedback`: `diagnosis_id`, `equipment`, `solved: true | false`, `note`와 함께 `symptom_summary`, `root_cause`, `actions`([{label, instruction}]) 저장 → 해결된 사례가 `/api/diagnose/step2`의 과거 해결 사례 주입으로 이어지는 Fix DB 루프 완성
5. `POST /api/manuals/index`: 어드민 전용(`X-Admin-Key` == `ADMIN_API_KEY`). 대형 매뉴얼 인덱싱 (JSON `{equipment, title, pages[]}` 또는 multipart PDF 업로드). 페이지를 ~1,500자 청크로 분할 저장
6. `GET /api/manuals/search`: `document_id`, `q`, `limit=5`로 상위 매칭 청크 검색. 어드민(`X-Admin-Key`) 또는 활성 테스터 기기(`X-Device-Id`)만 허용 (`/api/diagnose/step1`, `/step2`에 `manual_document_id`를 넘기면 자동으로 top 5 청크를 `manual_context`로 주입)
   - `POST /api/parse-manual`: `/app` Step 0에서 테스터 코드 없이 누구나(무료 포함) 자신의 PDF 매뉴얼/작업도를 파싱해 진단 컨텍스트로 사용할 수 있음. 파일은 저장하거나 Supabase에 기록하지 않고 메모리에서만 읽음. IP당 24시간 한도 적용(무료 `DIAGNOSE_DAILY_LIMIT` 기본 5회, 활성 테스터 `TESTER_DAILY_LIMIT` 기본 50회, 유효한 `X-Admin-Key`는 무제한). 응답은 `manual_context`(24,000자, `[Page N]` 태그) 외에 **`pages`(페이지별 텍스트 배열 `[{page, text}]`, 페이지당 2,000자·전체 100,000자 상한)**와 `pages_char_count`를 함께 반환해 Android 앱이 로컬 PDF 파서 없이도 `/api/manuals/photo-keywords`·`/api/manuals/match-photo`로 사진 부위 매칭을 할 수 있음. 저장된 매뉴얼 DB는 위 `/api/manuals/index`·`/api/manuals/search` 잠금을 그대로 유지
   - `POST /api/manuals/checklist`: `manual_context`(또는 `manual_document_id`로 인덱싱된 매뉴얼 조회)와 선택 `equipment`, `locale`/`target_lang`(전 세계 19개 언어 코드 또는 언어명, `target_lang`이 `locale`보다 우선)을 받아 Gemini로 **설치 순서도(4-8단계) + 현장 체크리스트(6-14항목, `critical` 표시)** JSON을 생성. 둘 다 비어 있으면 422. IP당 24시간 한도는 진단과 동일하게 무료 `DIAGNOSE_DAILY_LIMIT`의 3배(`STEP2_LIMIT_MULTIPLIER`), 활성 테스터는 `TESTER_DAILY_LIMIT`의 3배, 유효한 `X-Admin-Key`는 무제한. `/app` Step 0에서 PDF 매뉴얼 첨부(또는 매뉴얼 문서 ID 입력) 시 나타나는 **「📋 설치 순서도 · 체크리스트 만들기」** 버튼으로 호출되며, 체크 상태는 브라우저 `localStorage`에 매뉴얼 제목/해시 키로 저장됨
   - `POST /api/manuals/translate-page`: `text`(레거시, 최대 15,000자로 절단) 또는 `blocks: [{id, text}]`(최대 120블록·총 15,000자로 정리, `id`는 int|str) 중 하나 이상과 선택 `page_number`, `target_lang`(신규) / `target_locale`(하위 호환) / `locale`(폴백) — 19개 글로벌 언어 코드·언어명(기본 `ko`), 선택 `equipment`를 받는다. 둘 다 비어 있으면 422. `text`만 주면 기존처럼 `{page_number, target_locale, translated_text, key_terms}`를, `blocks`가 있으면 각 블록을 1:1 `id` 그대로 번역해 `{page_number, target_locale, translated_blocks: [{id, translated}], translated_text, key_terms}`를 반환한다(블록 번역은 원문 박스에 들어가도록 간결한 기술 용어로 요청). `POST /api/manuals/translate-checklist`, `POST /api/manuals/match-photo`, `POST /api/manuals/photo-keywords`도 같은 `target_lang`/`locale` 다국어 규칙을 따르며, `/app` 상단·PDF 모달의 **🌐 번역 언어** 드롭다운(`#targetLangSelect`, `#pdfTargetLangSelect`, `localStorage` `partsnap_target_lang` 저장)에서 고른 언어로 동작한다. IP당 24시간 한도는 무료 `DIAGNOSE_DAILY_LIMIT * STEP2_LIMIT_MULTIPLIER * 2`(기본 30회), 활성 테스터는 `TESTER_DAILY_LIMIT * STEP2_LIMIT_MULTIPLIER * 2`(기본 300회), 유효한 `X-Admin-Key`는 무제한. `/app` PDF 원문 보기 팝업의 **「🌐 이 페이지 번역 / Translate Page」** 버튼으로 호출되며, PDF.js 텍스트 아이템을 줄/문단 블록으로 묶어 좌표를 뽑아 `#pdfOverlayLayer` 위에 원문 박스 위치·크기에 맞춘 번역 오버레이로 표시한다(폰트 자동 축소, 확대/축소 스케일 연동). 버튼은 오버레이 활성 시 **「📄 원문 보기 / Show original」**로 토글되며, 번역 결과는 `state.manualPageTranslations`에 `"{page}:{locale}"` 키로 캐시되어 같은 페이지를 다시 열면 추가 API 호출 없이 즉시 표시됨
7. `POST /api/codes/issue`: 어드민(`X-Admin-Key` == `ADMIN_API_KEY`)이 30일 테스터 초대 코드 발급 (`SNAP-XXXX-XXXX`)
8. `POST /api/codes/redeem`: 테스터 코드 등록(`code`, `device_id`, 선택 `email`) → `plan: "tester_30d"`, 만료일/잔여일 반환
9. `GET /api/codes/status?device_id=...`: 기기의 활성 테스터 플랜 여부 확인. 활성 테스터 기기(`X-Device-Id`)는 일일 진단 한도가 50회(`TESTER_DAILY_LIMIT`)로 상향됨

10. **엑셀(.xlsx) 내보내기 (`/app`, 클라이언트 전용 · 서버 비용 없음)**: high 수준의 현장 기록용 엑셀 다운로드
    - 사진 부위 매칭 결과·고장 진단 결과·설치 체크리스트 화면의 **「📊 엑셀(.xlsx) 내보내기」** 버튼과 상단 **「📊 작업 이력 엑셀 저장 (N건)」** 버튼(및 **이력 초기화**)으로 `.xlsx`를 생성·다운로드한다. SheetJS(`xlsx`)는 `cdnjs`(폴백 `cdn.sheetjs.com`)에서 지연 로드하며, CDN 로드 실패 시 UTF-8 BOM `.csv`로 폴백한다.
    - 매칭 결과를 받거나 진단 결과가 나오거나 해결/미해결 피드백을 누를 때마다 핵심 기록(일시, 구분, 매뉴얼명, 감지 부품/장비, 증상/메모, 매칭 페이지/원인, 조치사항, 주의사항, 상태)이 브라우저 `localStorage`(`partsnap_work_logs_v1`, 최대 200건)에 자동 누적된다.
    - 헤더/라벨은 진단·작업 이력은 UI 언어(ko/en), 매칭·체크리스트는 🌐 번역 언어(19개 언어)를 따르며 열 너비(`!cols`)·행 높이를 자동 맞춤한다.

## 환경 변수

| 변수 | 사용처 | 설명 |
| --- | --- | --- |
| `GEMINI_API_KEY` | backend | `/api/diagnose/step1`, `/api/diagnose/step2` 호출에 필요 (Google Gemini API) |
| `DIAGNOSE_DAILY_LIMIT` | backend | IP당 24시간 무료 진단 한도 (기본값 `5`, `/api/diagnose/step1`·`/api/parse-manual` 기준 카운트). `step2`는 같은 값의 3배까지 허용. 초과 시 HTTP 429 |
| `SUPABASE_URL`, `SUPABASE_KEY` | backend | 설정 시 `/api/feedback`이 `feedback_logs` 테이블에 저장하고 과거 해결 사례 조회에 사용. 미설정/실패 시 인메모리 `FEEDBACK_STORE`로 저장·조회 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | backend | 둘 다 설정 시 매뉴얼 인덱싱/검색과 테스터 코드가 Supabase REST(`manual_documents`, `manual_chunks`, `tester_codes`, `tester_redemptions`)에 저장됨. 미설정 시 인메모리 저장소(`storage: "memory"`)로 동작 |
| `ADMIN_API_KEY` | backend | `/api/codes/issue`, `/api/manuals/index`의 `X-Admin-Key` 헤더와 일치해야 하며, `/api/manuals/search`는 유효한 `X-Admin-Key` 또는 활성 테스터 기기(`X-Device-Id`)여야 함. `/api/parse-manual`은 유효한 `X-Admin-Key`이면 IP 한도 없이 허용. 미설정 시 `/api/codes/issue`·`/api/manuals/index`는 503을 반환해 차단 |
| `TESTER_DAILY_LIMIT` | backend | 활성 테스터 코드를 등록한 기기(`X-Device-Id` 헤더)의 일일 진단·`/api/parse-manual` 한도 (기본값 `50`, `step2`는 3배) |
| `EXPO_PUBLIC_API_URL` | app | 앱이 호출할 백엔드 주소 (기본값 `https://snapfix-mvp.vercel.app` — 실서버) |

## 실행

```bash
# backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# backend tests (저장소 루트에서)
python3 -m unittest discover -s backend/tests -v

# app
cd app
npm install
npx expo start
```

## Android 앱 빌드·스토어 등록 준비 (PartSnap)

- 앱 설정(`app/app.json`): 이름 `PartSnap`, 패키지 `com.snapfix.app`, `version` 1.0.0, `versionCode` 1, 아이콘·적응형 아이콘·스플래시(`app/assets/`, PartSnap 뷰파인더+육각 너트 마크), `targetSdkVersion` 35(Play 요건)·`minSdkVersion` 24(`expo-build-properties`), 권한은 `CAMERA`만 사용(`RECORD_AUDIO`·`WRITE_EXTERNAL_STORAGE`·`SYSTEM_ALERT_WINDOW` 차단). `expo-image-picker` 권한 안내 문구도 PartSnap(매뉴얼 부위 사진 매칭)에 맞게 설정.
- 의존성: `expo-document-picker`·`expo-image-picker`·`expo-file-system`·`expo-sharing`(엑셀 파일 저장·공유)·`xlsx`(SheetJS, 클라이언트 .xlsx 생성).
- 릴리스 산출물: `app/dist/partsnap-1.0.0-versionCode1-release.aab` (사본 `downloads/partsnap-android-1.0.0-versionCode1-release.aab`, 31,184,017 bytes, 서명 키 `snapfix-android-upload.jks` alias `snapfix-upload`, `jarsigner -verify` 통과).
- API 기본 주소는 `app/lib/api.ts`의 `DEFAULT_API_BASE = https://snapfix-mvp.vercel.app`이며, `EXPO_PUBLIC_API_URL` 환경변수로 덮어쓸 수 있습니다.
- EAS 클라우드 빌드(`app/eas.json`): `cd app && npx eas-cli@latest build -p android --profile production` → `app-bundle`(.aab) 생성. EAS 계정 로그인(`eas login`)이 먼저 필요합니다. `preview` 프로파일은 내부 테스트용 APK입니다.
- 로컬 빌드: JDK 17 + Android SDK(platform 35, build-tools 35.0.0, NDK 26.1.10909125, CMake 3.22.1)가 필요합니다.
  ```bash
  cd app
  npx expo prebuild --platform android --no-install
  # android/app/build.gradle의 release signingConfig는 아래 환경변수를 읽습니다.
  export SNAPFIX_KEYSTORE_FILE=/path/to/snapfix-android-upload.jks
  export SNAPFIX_KEYSTORE_PASSWORD=...   # 금고의 named secret SNAPFIX_KEYSTORE_PASSWORD
  export SNAPFIX_KEYSTORE_ALIAS=snapfix-upload
  cd android && ./gradlew :app:bundleRelease
  # → app/build/outputs/bundle/release/app-release.aab
  ```
  업로드 키스토어는 `/workspace/keystores/snapfix-android-upload.jks`(커밋 금지, `app/.gitignore`에 `*.jks`·`keystore.properties` 제외).
  `android/`는 gitignore된 생성 폴더이므로 `expo prebuild --clean` 후에는 `android/app/build.gradle`의 release signingConfig가 디버그 키로 되돌아갑니다. 로컬 릴리스 빌드 전에는 release signingConfig를 위 `SNAPFIX_KEYSTORE_*` 환경변수를 읽도록 다시 설정하거나, 서명을 자동 관리하는 EAS 빌드(`build:aab`)를 사용하세요. 로컬 빌드 시 이 환경의 Gradle 메모리 제한(4GB RAM) 때문에 `android/gradle.properties`에 `org.gradle.jvmargs=-Xmx1024m`, `org.gradle.workers.max=1`, `kotlin.compiler.execution.strategy=in-process`를 두어야 빌드가 성공했습니다. 같은 이유로 `mergeExtDexRelease`/`signReleaseBundle` 단계에서 Gradle JVM이 OOM으로 죽으면, 캐시된 태스크를 이어서 한 번 더 `./gradlew :app:bundleRelease --no-daemon`을 실행하면 성공합니다(2026-12-23 PartSnap 빌드에서 3회째 성공).
- 개인정보처리방침: `https://snapfix-mvp.vercel.app/privacy` (`landing/privacy.html`, 한국어/영어 전환).
- 스토어 등록 자료(`store-assets/`): `store-listing.md`(PartSnap 한·영 문구, 기능 범위, Data Safety 가이드, 앱 액세스), `play-icon-512.png`, `feature-graphic-1024x500.png`, `phone-screenshots/01~07-*.png`(1080×1920, 실제 `/app` 모바일 화면), 그래픽 생성 스크립트 `tools/make_graphics.py`.
