# PartSnap — Google Play 스토어 등록 패키지

- 대상 앱: PartSnap Android (`com.snapfix.app`), version 1.0.0 (versionCode 1)
- 빌드 산출물: `app/dist/partsnap-1.0.0-versionCode1-release.aab` (사본: `downloads/partsnap-android-1.0.0-versionCode1-release.aab`, 31,184,017 bytes)
- 개인정보처리방침 URL: `https://snapfix-mvp.vercel.app/privacy`
- 지원 이메일: `xcvrs12@gmail.com`
- Play Console 계정: 황구할배 (`7379767014377823691`, `xcvrs12@gmail.com`)
- 웹 버전: `https://snapfix-mvp.vercel.app/app`

> 스토어 문구는 **안드로이드 앱이 실제로 하는 일**을 기준으로 씁니다. 매뉴얼 보관함(기기 저장) · 사진 부위 페이지 매칭 · 19개국 번역 · 설치 순서도/체크리스트 · 엑셀(.xlsx) 내보내기 · 작업 이력 · 고장 진단 보조 탭이 모두 모바일 앱에 들어 있습니다. (아래 "앱 기능 범위" 참고)

---

## 1. 기본 정보 (한국어 — 기본 언어)

| 항목 | 값 | 글자 수 |
| --- | --- | --- |
| 앱 이름 | `PartSnap — 사진으로 매뉴얼 부위 찾기` | 25 / 30 |
| 간단한 설명 | `설치 매뉴얼 PDF 저장, 사진으로 부품 페이지 매칭, 19개국 번역, 체크리스트·엑셀 내보내기` | 53 / 80 |

### 자세한 설명 (한국어, 4,000자 이내)

```
현장 설치 매뉴얼을 저장해 두고, 부품·배선·커넥터 사진 한 장으로 해당 매뉴얼 페이지를 찾아 19개국 언어로 번역해 주는 현장 설치 도우미, PartSnap입니다.

■ 매뉴얼 보안 — 올린 PDF는 이 기기에만 저장됩니다
올린 매뉴얼 PDF와 추출한 텍스트는 이 기기에만 저장되며, 다른 사용자는 볼 수 없습니다. 매뉴얼 파일·페이지 텍스트를 서버 DB나 공용 매뉴얼 DB에 저장하는 일은 없습니다.
- PDF 원본은 앱 저장소에, 추출한 페이지 텍스트는 기기 내부 저장소에만 보관합니다
- 서버는 텍스트 추출을 메모리에서만 처리하며 파일과 텍스트를 저장하지 않습니다
- 번역·체크리스트·사진 매칭을 요청할 때는 그 순간 필요한 페이지 텍스트·사진만 처리하고, 어떤 공용 매뉴얼 DB에도 저장하지 않습니다
- 매뉴얼은 보관함에서 언제든 바로 삭제할 수 있습니다

■ 1. 매뉴얼 보관함 — 한 번 올리면 계속 씁니다
설치 매뉴얼·작업도 PDF(최대 10MB)를 추가하면 이 기기에 저장되고, 목록에서 눌러 바로 선택할 수 있습니다. 다시 현장에 가도 PDF를 매번 찾아 올릴 필요가 없습니다.
- 목록에서 매뉴얼을 클릭해 선택
- 페이지 수·텍스트 페이지 수·추출 글자 수·키워드 표시
- 원본 PDF는 앱 저장소에 보관, 삭제도 한 번에
- 매뉴얼 파일과 추출한 텍스트는 기기 밖으로 저장되지 않으며, 내 기기에서만 매칭·번역·체크리스트에 사용합니다.

■ 2. 사진으로 부위 매칭 — 찍으면 그 부위 페이지가 열립니다
보관함에서 매뉴얼을 고른 뒤 「📷 사진 촬영」 또는 「🖼 앨범에서 선택」으로 부품·배선·커넥터·밸브를 찍으면, AI가 사진 속 부품과 라벨을 읽고 매뉴얼에서 가장 관련 높은 페이지를 최대 3순위까지 찾아 줍니다.
- 사진에서 감지된 부품명·읽어낸 라벨·요약
- 1~3순위 매칭 페이지, 일치도(%), 매칭 이유
- 페이지별 설치 주의사항 (예: "핫엔드를 250°C로 가열한 후 PTFE 튜브를 분리하십시오")
- 매칭된 페이지의 원문과 선택한 언어의 번역을 바로 확인

■ 3. 19개국 번역 — 현장 언어로 바로
번역 언어를 고르면 매칭 이유·주의사항·매뉴얼 페이지·설치 체크리스트가 모두 그 언어로 만들어지고 번역됩니다.
한국어, English, 日本語, 中文(简体), 中文(繁體), Español, Deutsch, Français, Português, Italiano, Tiếng Việt, ภาษาไทย, Bahasa Indonesia, العربية, Русский, हिन्दी, Türkçe, Polski, Nederlands — 19개 언어 지원.
언어를 바꾸면 매뉴얼을 다시 고르지 않아도 체크리스트가 즉시 번역됩니다.

■ 4. 설치 순서도 · 현장 체크리스트
선택한 매뉴얼을 근거로 4~8단계 설치 순서도와 6~14개 항목의 현장 체크리스트를 만들어 줍니다.
- 단계별 요약·핵심 확인·주의사항·참고 페이지
- 항목별 CRITICAL(중요) 배지, 기준값(spec), 참고 페이지
- 체크한 항목은 기기에 저장되어 앱을 껐다 켜도 진행률이 유지됩니다.

■ 5. 엑셀(.xlsx) 내보내기 · 작업 이력
사진 매칭 결과, 설치 체크리스트, 작업 이력, 고장 진단 결과를 엑셀(.xlsx) 파일로 만들어 기기에서 저장·공유할 수 있습니다.
- 매칭·체크리스트·진단 기록은 「작업 이력」에 자동으로 쌓입니다 (최대 200건)
- 「📊 작업 이력 엑셀 저장」으로 전체 이력을 한 파일로 내보내기
- 체크리스트는 체크 여부·진행률·CRITICAL·참고 페이지를 포함한 2개 시트(체크리스트/순서도)

■ 6. 고장 진단 보조 탭
설치뿐 아니라 고장 진단도 같은 앱에서 쓸 수 있습니다. 고장 부위 사진 한 장을 넣고 「바로 해결책 받기」를 누르면 질문 없이 원인·확신도·3단계 조치·안전 주의사항을 돌려줍니다. 「정밀 질문 2개 먼저 받기」를 고르면 두 가지만 확인한 뒤 더 정밀한 처방을 만듭니다.
- 서비스 매뉴얼 텍스트를 근거로 진단 (보관함 매뉴얼을 진단에 사용 가능)
- 슬라이서 설정 파일(.gcode, .3mf)을 첨부하면 설정값도 함께 분석
- 「해결됨 / 아직 안 됨」 피드백을 남기면 같은 장비·증상의 다음 진단에 참고됩니다

■ 30일 테스터 패스
앱은 코드 없이도 무료로 바로 쓸 수 있습니다. 운영자에게 받은 테스터 코드(SNAP-XXXX-XXXX)를 등록하면 30일 동안 일일 사용 한도가 늘어난 테스터 패스가 적용됩니다.

■ 언어와 권한
- 앱 UI: 한국어 / English, 번역 대상 언어: 19개국
- 카메라 권한: 부위·고장 사진 촬영용(선택, 촬영할 때만 요청). 앨범 선택은 시스템 사진 선택기를 사용합니다.
- 녹음·연락처·위치 권한은 요청하지 않습니다.
- 계정 가입·로그인 없음. 광고·사용자 추적 없음.

■ 개인정보
매뉴얼 PDF 원본과 추출한 텍스트는 이 기기에만 저장되며 다른 사용자와 공유되지 않습니다. 매칭·번역·체크리스트·진단 분석을 위해서는 그 순간 필요한 페이지 텍스트와 사진만 PartSnap API를 거쳐 Google Gemini API로 전송되고 어떤 공용 매뉴얼 DB에도 저장하지 않습니다. 자세한 내용은 개인정보처리방침(https://snapfix-mvp.vercel.app/privacy)을 확인해 주세요.
문의: xcvrs12@gmail.com
```

---

## 2. English listing

| Field | Value | Length |
| --- | --- | --- |
| App name | `PartSnap — Photo Manual Match` | 29 / 30 |
| Short description | `Save manuals, snap a part, find the page and translate it in 19 languages.` | 74 / 80 |

### Full description (English, under 4,000 characters)

```
PartSnap is a field-install companion: save your installation manuals, snap a photo of a part or wire, and jump straight to the matching manual page — translated into 19 languages.

■ Manual security — your uploaded PDFs stay on your device
Manual PDFs and extracted text you add are stored only on this device, never shared with other users or saved in our server database.
- PDF original in app storage, extracted page text on the device only
- Text extraction runs in server memory and stores nothing
- Translation, checklist and photo-match requests process only the page text or photo needed at that moment; nothing is stored in a shared manual database
- Delete a manual any time

■ 1. Manual library — add once, use every visit
Add an installation manual or work sheet PDF (up to 10 MB); it is saved on this device and ready to tap from the list — no need to hunt for the PDF again on site.
- Page count, text pages, extracted characters and keywords
- The original PDF stays in app storage and can be deleted in one tap

■ 2. Photo part match — shoot it, open that page
Pick a manual, tap "📷 Take Photo" or "🖼 Pick from Album" and photograph a part, wire, connector or valve. The AI reads the part and labels, ranking up to 3 matching manual pages.
- Detected part name, read labels and a short summary
- Ranked 1–3 matches with confidence (%) and why each page matches
- Installation cautions per page (e.g. "Heat the hotend to 250°C and remove the PTFE tube")
- View the matched page and its translation in your language

■ 3. 19-language translation — on-site language, instantly
Pick a language and match reasons, cautions, manual pages and the checklist are generated and translated into it.
Korean, English, Japanese, Chinese (Simplified/Traditional), Spanish, German, French, Portuguese, Italian, Vietnamese, Thai, Indonesian, Arabic, Russian, Hindi, Turkish, Polish and Dutch.
Switching language re-translates the existing checklist in place.

■ 4. Installation flowchart and field checklist
PartSnap builds a 4–8 stage flowchart and a 6–14 item field checklist grounded in the selected manual.
- Stage summary, key check, caution and reference page
- CRITICAL badges, target values and page references per item
- Checked items stay on the device across restarts.

■ 5. Excel (.xlsx) export and work log
Export photo matches, checklists, work log and diagnoses as Excel (.xlsx) files you can save or share.
- Matches, checklists and diagnoses are recorded automatically in the Work Log (up to 200 entries)
- "📊 Export Work Log Excel" downloads the whole history as one file
- Checklist export has two sheets (checklist / flowchart) with done state, progress, CRITICAL and page refs.

■ 6. Fault diagnosis tab
Add one fault photo and tap "Get the Fix Now" for the likely cause, confidence, 3 action steps and safety notes — no questions asked. "Get 2 Follow-up Questions First" adds two quick checks and a sharper fix.
- Grounded in your service manual text (including library manuals)
- Attach a slicer file (.gcode, .3mf) to include its settings
- "Fixed / Not Yet" feedback guides later diagnoses of the same equipment and symptom

■ 30-day tester pass
The app works with no code. A tester code (SNAP-XXXX-XXXX) from the operator unlocks a 30-day pass with higher daily limits.

■ Languages and permissions
- App UI: Korean / English · Translation target: 19 languages
- Camera: for part/fault photos only (optional). Album picks use the system photo picker.
- No microphone, contacts or location permissions.
- No account or sign-in. No ads or user tracking.

■ Privacy
Your manual PDFs and extracted text stay only on this device and are not shared with other users. For matching, translation, checklists and diagnosis, only the page text or photo needed at that moment is sent via the PartSnap API to Google Gemini; nothing is stored in a shared manual database. See https://snapfix-mvp.vercel.app/privacy.
Contact: xcvrs12@gmail.com
```

---

## 3. 앱 기능 범위 (스토어 문구와 실제 앱 대조)

| 기능 | Android 앱 (이번 빌드) | 웹 `/app` |
| --- | --- | --- |
| 매뉴얼 보관함 (PDF 추가·저장·클릭 선택·삭제·키워드) | ✅ `expo-document-picker` → `POST /api/parse-manual` → 기기 AsyncStorage(페이지 텍스트)·앱 저장소(PDF 원본) | ✅ IndexedDB + 브라우저 내 PDF.js 텍스트 추출(대용량) |
| 사진 부위 페이지 매칭 | ✅ 카메라(`expo-image-picker`)·앨범 → 대용량 시 `POST /api/manuals/photo-keywords` → `POST /api/manuals/match-photo` (최대 3순위, 이유·주의사항) | ✅ 동일 API + 로컬 prefilter |
| 매칭 페이지 확인·번역 (19개국) | ✅ 페이지 원문 + `POST /api/manuals/translate-page`(`target_lang`) + 핵심 용어, 자동 번역 | ✅ PDF 원문 좌표 기반 인플레이스 오버레이 번역 |
| 설치 순서도·현장 체크리스트 | ✅ `POST /api/manuals/checklist`, 체크 상태 기기 저장, `POST /api/manuals/translate-checklist`로 언어 전환 시 자동 번역 | ✅ 동일 API, localStorage 저장 |
| 엑셀(.xlsx) 내보내기 | ✅ SheetJS(`xlsx`) + `expo-file-system` + `expo-sharing` — 매칭/체크리스트(2시트)/작업 이력/진단 | ✅ SheetJS CDN + 브라우저 다운로드 |
| 작업 이력 | ✅ AsyncStorage `partsnap_work_logs_v1` (최대 200건), 일괄 엑셀 저장·초기화 | ✅ localStorage `partsnap_work_logs_v1` |
| 고장 진단 (사진 한 장 → 처방 카드 / 질문 2개) | ✅ `POST /api/diagnose/step2`·`step1`, 기존 흐름 유지 | ✅ |
| 슬라이서 파일(.gcode/.3mf) 첨부 | ✅ `POST /api/parse-slicer` | ❌ |
| 해결 사례 DB 피드백 | ✅ `POST /api/feedback` | ✅ |
| 내 장비 DB (기기 로컬 진단 기록) | ✅ AsyncStorage | 부분 |
| 30일 테스터 코드 | ✅ (이메일 입력 없음) | ✅ |
| UI 한국어/영어 | ✅ | ✅ |

---

## 4. 데이터 보안(Data Safety) 설문 답변 가이드

실제 코드 동작(2026-12-23 기준)에 맞춘 답변입니다. Play Console 설문은 아래 순서로 나옵니다.

### 4-1. 개요
- **앱이 사용자 데이터를 수집하거나 공유하나요?** → **예**
- **계정 생성이 필요한가요?** → **아니요** (앱에는 로그인·회원가입이 없음)
- **아동 대상인가요?** → **아니요** (만 14세 미만 대상 아님)

### 4-2. 데이터 유형별 답변

| 데이터 유형 | 수집 | 공유 | 처리 목적 / 메모 |
| --- | --- | --- | --- |
| 위치 (대략/정확) | 아니요 | — | 요청·수집 안 함 (위치 권한 없음) |
| 개인 정보 (이름, 이메일, 주소, 전화번호, 사용자 ID) | 아니요 | — | 앱 내 테스터 코드 등록은 코드만 입력(이메일 입력란 없음). 기기 식별자(`X-Device-Id`)는 임의 생성값이며 계정·사용자 ID가 아님 → 아래 "앱 정보 및 성능" 참고 |
| 금융 정보 | 아니요 | — | 결제·인앱 구매 없음 |
| 건강 및 피트니스 | 아니요 | — | — |
| 메시지 (SMS/MMS, 이메일, 기타 인앱 메시지) | 아니요 | — | — |
| 사진 및 동영상 | **예** | **예(권장)** | 부품·고장 사진이 서버를 거쳐 **Google Gemini API**로 전송됨(부위 매칭·번역·진단). 목적: **앱 기능**. 필수 아님(사용자가 선택). 자체 DB에 저장하지 않음. 매뉴얼 보관함의 원본 PDF는 기기에만 저장 |
| 오디오 파일 / 음성 | 아니요 | — | `RECORD_AUDIO` 권한 차단됨 |
| 파일 및 문서 | **예** | **예(권장)** | 사용자가 선택한 PDF 매뉴얼·슬라이서 파일(.gcode/.3mf). 추출한 페이지 텍스트·설정값이 **Google Gemini API**로 전송되고, 매칭·번역·체크리스트·진단에 사용됨. 목적: 앱 기능. 원본 PDF는 기기에만 저장되고 자체 DB에 저장하지 않음 |
| 캘린더 / 연락처 / 웹 브라우징 기록 | 아니요 | — | — |
| 앱 활동 (앱 상호작용, 검색 기록 등) | 아니요 | — | 분석 SDK 없음 |
| 앱 정보 및 성능 (진단 정보, 기기 ID 등) | **예** | 아니요 | 무작위 생성 기기 식별자(`X-Device-Id`, 예: `sf-xxxxxxxx-xxxx`)와 접속 IP(서버 메모리에서 24시간 한도 적용에만 일시 사용, DB 저장 없음). 목적: **앱 기능(사용 한도·테스터 패스 연결)**, **사기 방지·보안** |
| 기타 (사용자가 입력한 내용) | **예** | **예(권장)** | 장비명·모델·증상 메모·피드백 메모, 증상 요약·추정 원인·조치 단계. `feedback_logs`(Supabase, eu-west-2)에 저장되고 진단 시 Google Gemini API로 전송. 목적: **앱 기능**, **분석(해결 사례 DB)** |

각 데이터 유형의 세부 체크:
- **필수/선택**: 모두 **선택**(사진도 선택 업로드, 텍스트·첨부도 선택).
- **전송 중 암호화**: 예 (HTTPS 전 구간).
- **삭제 요청 가능**: 예 — 이메일 `xcvrs12@gmail.com`로 요청 시 진단 피드백·테스터 등록 정보 삭제. 기기에 저장된 매뉴얼·작업 이력·체크리스트는 앱에서 삭제 가능.
- **데이터 보안 관행**: "독립적인 보안 검토(Independent security review)"는 **아니요**.

### 4-3. 참고: 제3자 서비스
- Google Gemini API (Google LLC) — AI 사진 매칭·번역·체크리스트·진단 분석 처리
- Supabase (Supabase Inc.), 리전 eu-west-2(영국 런던) — `feedback_logs`, `tester_codes`, `tester_redemptions`, 관리자 매뉴얼 인덱스
- Vercel Inc. — 웹·API 호스팅
- 광고·분석 도구 없음.

---

## 5. 앱 액세스(App access) 안내

Play Console의 "앱 액세스" 섹션에 아래 내용을 그대로 쓰면 됩니다.

**선택: 모든 기능이 제한 없이 제공되나요?** → 아니요(일일 무료 한도와 테스터 패스가 있지만, **로그인·코드 없이 앱을 바로 사용**할 수 있음)

**로그인·코드 없이 심사위원이 수행할 수 있는 것**
- 앱 실행 → 「📄 PDF 매뉴얼 추가」로 텍스트가 있는 PDF 매뉴얼(최대 10MB)을 추가 → 목록에서 매뉴얼 선택 → 「📷 사진 촬영」 또는 「🖼 앨범에서 선택」으로 부품·배선 사진 촬영 → 감지 부품과 매칭 페이지(최대 3순위)·주의사항 확인 → 「📄 p.N 원문 · 번역 보기」로 번역 확인(번역 언어는 상단 칩에서 선택).
- 같은 매뉴얼로 「📋 설치 순서도 · 체크리스트」 생성 → 항목 체크 → 「📊 엑셀(.xlsx) 내보내기」로 저장.
- 또는 「🩺 고장 진단」 탭에서 고장 사진 + 증상으로 「바로 해결책 받기」 → 처방 카드 확인.
- 테스터 코드 입력 없이 무료 체험 모드로 사용 가능(무료 한도: IP 기준 24시간 동안 매칭·번역·체크리스트 30회, 매뉴얼 파싱 5회, 진단 step1 5회·step2 15회).
- 추가 사용 한도가 필요하면 관리자에게 30일 테스터 코드를 요청해 주세요.

**심사용 테스터 코드(필요한 경우)**
- Play Console의 「앱 액세스」 지침란에 `관리자에게 요청: xcvrs12@gmail.com` 또는 발급한 코드를 기입하세요. 코드 발급은 `/admin`(관리자 키 필요)에서 가능하며, 이 문서 작성 시점에는 코드를 발급하지 않았습니다.

---

## 6. 스토어 그래픽 체크리스트

| 자산 | 규격 | 파일 | 상태 |
| --- | --- | --- | --- |
| 앱 아이콘 | 512×512 PNG(32비트, 알파 허용) | `store-assets/play-icon-512.png` | ✅ PartSnap 뷰파인더 + 육각 너트 (앱 `app/assets/icon.png`·적응형 아이콘·스플래시·파비콘 동일 마크) |
| Feature Graphic | 1024×500 PNG/JPEG | `store-assets/feature-graphic-1024x500.png` | ✅ "PartSnap — 매뉴얼 저장 → 사진으로 부위 찾기 → 19개국 번역" |
| 휴대전화 스크린샷 | 최소 2장, 9:16 권장(최소 320px, 최대 3,840px) | `store-assets/phone-screenshots/01~07-*.png` (1080×1920) | ✅ 7장 (원본 432×768 사본: `phone-screenshots/raw/`) |

스크린샷 구성 (실서버 `https://snapfix-mvp.vercel.app/app` 을 모바일 폭 432×768로 렌더링해 캡처 후 1080×1920으로 확대, 실제 `manual_large.pdf` 40페이지 매뉴얼 + 데모 사진으로 실동작):
1. `01-library-ko.png` — 매뉴얼 보관함: 선택한 매뉴얼 + 사진 촬영/앨범 버튼, 19개국 번역 언어 선택
2. `02-photo-match-ko.png` — 사진 부위 매칭: 감지 부품·1순위 p.25 (일치도 95%)·이유·주의사항·엑셀 버튼
3. `03-page-translation-ko.png` — 매뉴얼 p.25 원문 + 한국어 번역
4. `04-checklist-flow-ko.png` — 설치 순서도(5단계) + 진행률
5. `05-checklist-items-ko.png` — 현장 체크리스트 항목(CRITICAL·기준값·참고 페이지·체크)
6. `06-multilang-es.png` — 19개국 번역 예시: 같은 페이지 Español 번역
7. `07-excel-worklog-ko.png` — 엑셀(.xlsx) 저장 완료 + 작업 이력(1건) + 체크리스트

그래픽 재생성: `python3 store-assets/tools/make_graphics.py` (Pillow 필요)

---

## 7. 출시 전 남은 사용자 작업 (자동화 불가)

1. Play Console 신원 확인 심사 완료 확인 → 전화번호 인증
2. Play Console에서 새 앱 생성 → 앱 이름·언어(한국어) 등록 → 위 문구·그래픽 업로드
3. **앱 번들 업로드**: `downloads/partsnap-android-1.0.0-versionCode1-release.aab` (또는 `app/dist/...`)
   - 업로드 키: `/workspace/keystores/snapfix-android-upload.jks`, alias `snapfix-upload`, 비밀번호는 금고 `SNAPFIX_KEYSTORE_PASSWORD` — **분실 금지** (Play Console의 업로드 키 등록·향후 업데이트에 계속 필요)
4. 개인정보처리방침 URL 입력: `https://snapfix-mvp.vercel.app/privacy`
5. 데이터 보안 설문: 위 4장 가이드대로 입력
6. 앱 액세스: 위 5장 안내 입력
7. 콘텐츠 등급 설문(광고 없음·사용자 간 콘텐츠 없음·폭력/성인 콘텐츠 없음 → 전체 이용가 예상), 대상 연령 선택
8. 비공개 테스트 트랙에 먼저 배포(테스터 12명·14일) → 프로덕션 출시 신청
