# SnapFix — Google Play 스토어 등록 패키지

- 대상 앱: SnapFix Android (`com.snapfix.app`), version 1.0.0 (versionCode 1)
- 빌드 산출물: `app/dist/snapfix-1.0.0-versionCode1-release.aab` (사본: `downloads/snapfix-android-1.0.0-versionCode1-release.aab`)
- 개인정보처리방침 URL: `https://snapfix-mvp.vercel.app/privacy`
- 지원 이메일: `xcvrs12@gmail.com`
- Play Console 계정: 황구할배 (`7379767014377823691`, `xcvrs12@gmail.com`)

> 스토어 문구는 **모바일 앱이 실제로 하는 일**을 기준으로 씁니다. 대용량 PDF의 브라우저 직접 읽기·설치 순서도/체크리스트·원문 페이지 인플레이스 번역은 웹 테스터(`/app`) 기능이며, 모바일 앱은 사진 진단 + 매뉴얼 PDF 첨부(≤10MB, 텍스트 추출) + 내 장비 DB까지 지원합니다. (아래 "앱 기능 범위" 참고)

---

## 1. 기본 정보 (한국어 — 기본 언어)

| 항목 | 값 | 글자 수 |
| --- | --- | --- |
| 앱 이름 | `SnapFix — 장비 고장 AI 진단` | 21 / 30 |
| 간단한 설명 | `사진 한 장으로 장비 고장 원인과 조치를 바로. 산업·의료·3D 프린터 AI 디버거` | 46 / 80 |

### 자세한 설명 (한국어, 4,000자 이내)

```
사진 한 장으로 장비 고장의 원인과 바로 실행할 조치를 알려주는 현장·장비 AI 디버거, SnapFix입니다.

■ 사진 한 장이면 충분합니다
고장·이상 부위를 촬영하거나 앨범에서 고르고 「바로 해결책 받기」를 누르면, 질문 없이 처방 카드를 받습니다.
- 추정 원인과 확신도(%)
- 바로 실행할 처방 3단계 (구체적인 부품·설정값·점검 순서)
- 안전 주의사항 (고온·고전압·냉각계 등)

질문을 먼저 받고 싶다면 「정밀 질문 2개 먼저 받기」를 선택하세요. 사진에서 읽은 장비·증상을 바탕으로 두 가지만 확인한 뒤 더 정밀한 처방을 만듭니다. 장비명·모델·증상 메모는 선택 입력이며, 사진만 있어도 진단됩니다.

■ 서비스 매뉴얼을 근거로 진단합니다
서비스 매뉴얼이나 작업도 PDF(최대 10MB)를 첨부하면, 문서에서 추출한 내용을 근거로 포트 이름·케이블 라벨·전압·절차를 인용해 진단합니다. 슬라이서 설정 파일(.gcode, .3mf)을 첨부하면 설정값을 함께 분석합니다.
같은 서비스는 웹 테스터(https://snapfix-mvp.vercel.app/app)에서도 쓸 수 있으며, 웹에서는 대용량 PDF 매뉴얼을 브라우저에서 직접 읽어 설치 순서도·현장 체크리스트 생성과 원문 페이지 번역(인플레이스 오버레이)까지 제공합니다.

■ 쓸수록 똑똑해지는 해결 사례 DB
처방을 적용한 뒤 「해결됨 / 아직 안 됨」으로 결과를 남겨 주세요. 해결된 사례는 같은 장비·증상의 다음 진단에 참고 자료로 쓰입니다. 내 기기에는 장비 프로필과 지난 진단·해결 기록이 「내 장비 DB」로 쌓여 다시 볼 수 있습니다.

■ 30일 테스터 패스
앱은 테스터 코드 없이도 무료로 바로 사용할 수 있습니다. 운영자에게 받은 테스터 코드(SNAP-XXXX-XXXX)를 등록하면 30일 동안 일일 진단 한도가 늘어난 테스터 패스가 적용됩니다.

■ 이런 장비를 다룹니다
산업 설비, 의료·MRI, 실험실 장비, CNC, HVAC, 3D 프린터(FDM·레진) 등.

■ 언어와 권한
- 한국어 / English 지원
- 카메라 권한: 고장 부위 촬영용(선택). 앨범 선택은 시스템 사진 선택기를 사용하며, 녹음·연락처·위치 권한은 요청하지 않습니다.
- 계정 가입·로그인 없음. 광고·사용자 추적 없음.

■ 개인정보
진단 사진은 Google Gemini API로 분석을 요청하며 SnapFix 데이터베이스에 저장하지 않습니다. 자세한 내용은 개인정보처리방침(https://snapfix-mvp.vercel.app/privacy)을 확인해 주세요.
문의: xcvrs12@gmail.com
```

---

## 2. English listing

| Field | Value | Length |
| --- | --- | --- |
| App name | `SnapFix — AI Equipment Fix` | 26 / 30 |
| Short description | `One photo. Exact fix. AI debugger for industrial, medical & 3D printer faults.` | 78 / 80 |

### Full description (English, under 4,000 characters)

```
SnapFix is a field-service AI debugger that turns one photo of a fault into the likely cause and concrete actions to fix it.

■ One photo is enough
Take a photo of the fault or pick one from your gallery and tap "Get the Fix Now". No questions asked — you get a prescription card with:
- The likely root cause and a confidence score (%)
- Three concrete action steps (parts, settings, checks)
- Safety notes (high temperature, high voltage, cryogen systems, and more)

Prefer to answer a couple of questions first? Tap "Get 2 Follow-up Questions First". SnapFix reads the equipment and symptom from your photo and asks two quick checks before generating a sharper fix. Equipment name, model and symptom notes are optional — a photo alone works.

■ Grounded in your service manuals
Attach a service manual or work sheet PDF (up to 10 MB) and SnapFix grounds its diagnosis in the extracted text, citing port names, cable labels, voltages and procedures from the document. Attach a slicer file (.gcode, .3mf) to include its settings in the analysis.
The same service is available as a web tester at https://snapfix-mvp.vercel.app/app, where large PDF manuals are read locally in the browser to build installation flowcharts, field checklists and in-place page translations.

■ A fix database that gets smarter
After trying a fix, mark it "Fixed" or "Not Yet". Solved cases become reference evidence for later diagnoses of the same equipment and symptom. Your device keeps equipment profiles and past diagnoses in "My Fix DB" so you can revisit them.

■ 30-day tester pass
The app works right away without any code. Enter a tester code (SNAP-XXXX-XXXX) from the operator to activate a 30-day tester pass with higher daily diagnosis limits.

■ Built for many kinds of equipment
Industrial machinery, medical/MRI systems, lab equipment, CNC, HVAC and 3D printers (FDM and resin).

■ Languages and permissions
- Korean and English
- Camera permission: for taking fault photos (optional). Library picks use the system photo picker. No microphone, contacts or location permissions.
- No account or sign-in. No ads or user tracking.

■ Privacy
Diagnosis photos are sent to the Google Gemini API for analysis and are not stored in the SnapFix database. See the privacy policy at https://snapfix-mvp.vercel.app/privacy.
Contact: xcvrs12@gmail.com
```

---

## 3. 앱 기능 범위 (스토어 문구와 실제 앱 대조)

| 기능 | Android 앱 (이번 빌드) | 웹 `/app` |
| --- | --- | --- |
| 사진 한 장 → 질문 없이 처방 카드 | ✅ (`바로 해결책 받기` → `POST /api/diagnose/step2`, `qa_pairs: []`) | ✅ |
| 정밀 질문 2개 → 처방 카드 | ✅ (`정밀 질문 2개 먼저 받기` → step1 → follow-up → step2) | ✅ |
| 매뉴얼 PDF 첨부 진단 | ✅ 최대 10MB, 서버 메모리에서 텍스트 추출(`POST /api/parse-manual`), 저장 안 함 | ✅ 브라우저에서 직접 읽음(대용량·100MB+ 가능) |
| 설치 순서도·현장 체크리스트 | ❌ (웹 전용) | ✅ (`POST /api/manuals/checklist`, localStorage 저장) |
| PDF 원문 페이지 인플레이스 번역 | ❌ (웹 전용) | ✅ (`POST /api/manuals/translate-page`, 좌표 오버레이) |
| 슬라이서 파일(.gcode/.3mf) 첨부 | ✅ (`POST /api/parse-slicer`) | ❌ |
| 해결 사례 DB | ✅ 피드백 시 증상·원인·조치 전송(`feedback_logs`) | ✅ |
| 내 장비 DB (기기 로컬 기록) | ✅ AsyncStorage | 부분(체크리스트·사용횟수만) |
| 30일 테스터 코드 | ✅ (이메일 입력 없음) | ✅ (이메일 선택 입력) |
| 한국어/영어 | ✅ | ✅ |

> Play 심사에서 앱 내 기능만 평가하므로, 스토어 문구의 핵심은 모바일 앱 기능으로 두고 웹 전용 기능은 "웹 테스터에서 제공"이라고 명시했습니다. 모바일 앱에도 체크리스트·인플레이스 번역을 넣으려면 WebView 기반 포팅이 별도 작업으로 필요합니다.

---

## 4. 데이터 보안(Data Safety) 설문 답변 가이드

실제 코드 동작(2026-12-21 기준)에 맞춘 답변입니다. Play Console 설문은 아래 순서로 나옵니다.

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
| 사진 및 동영상 | **예** | **예(권장)** | 진단용 사진이 서버를 거쳐 **Google Gemini API**로 전송됨. 목적: **앱 기능**. 필수 아님(사용자가 선택). 자체 DB에 저장하지 않음. Google이 처리업체(서비스 제공자)로만 처리한다고 확인되면 "공유=아니요"로 표시할 수 있으나, 보수적으로 "공유=예"로 두는 것을 권장 |
| 오디오 파일 / 음성 | 아니요 | — | `RECORD_AUDIO` 권한 차단됨 |
| 파일 및 문서 | **예** | **예(권장)** | 사용자가 선택 첨부한 PDF 매뉴얼·슬라이서 파일(.gcode/.3mf). 텍스트·설정값 추출 후 **Google Gemini API**로 발췌 텍스트 전송. 파일 자체는 저장 안 함. 목적: 앱 기능 |
| 캘린더 / 연락처 / 웹 브라우징 기록 | 아니요 | — | — |
| 앱 활동 (앱 상호작용, 검색 기록 등) | 아니요 | — | 분석 SDK 없음 |
| 앱 정보 및 성능 (진단 정보, 기기 ID 등) | **예** | 아니요 | 무작위 생성 기기 식별자(`X-Device-Id`, 예: `sf-xxxxxxxx-xxxx`)와 접속 IP(서버 메모리에서 24시간 한도 적용에만 일시 사용, DB 저장 없음). 목적: **앱 기능(사용 한도·테스터 패스 연결)**, **사기 방지·보안** |
| 기타 (사용자가 입력한 내용) | **예** | **예(권장)** | 장비명·모델·증상 메모·피드백 메모, 증상 요약·추정 원인·조치 단계. `feedback_logs`(Supabase, eu-west-2)에 저장되고 진단 시 Google Gemini API로 전송. 목적: **앱 기능**, **분석(해결 사례 DB)** |

각 데이터 유형의 세부 체크:
- **필수/선택**: 모두 **선택**(사진도 선택 업로드, 텍스트·첨부도 선택).
- **전송 중 암호화**: 예 (HTTPS 전 구간).
- **삭제 요청 가능**: 예 — 이메일 `xcvrs12@gmail.com`로 요청 시 진단 피드백·테스터 등록 정보 삭제.
- **데이터 보안 관행**: "독립적인 보안 검토(Independent security review)"는 **아니요**.

### 4-3. 참고: 제3자 서비스
- Google Gemini API (Google LLC) — AI 진단·번역 분석 처리
- Supabase (Supabase Inc.), 리전 eu-west-2(영국 런던) — `feedback_logs`, `tester_codes`, `tester_redemptions`, 관리자 매뉴얼 인덱스
- Vercel Inc. — 웹·API 호스팅
- 광고·분석 도구 없음.

---

## 5. 앱 액세스(App access) 안내

Play Console의 "앱 액세스" 섹션에 아래 내용을 그대로 쓰면 됩니다.

**선택: 모든 기능이 제한 없이 제공되나요?** → 아니요(일일 무료 한도와 테스터 패스가 있지만, **로그인·코드 없이 앱을 바로 사용**할 수 있음)

**로그인·코드 없이 심사위원이 수행할 수 있는 것**
- 앱 실행 → 「고장·실패 사진 올리기」로 사진 선택(또는 촬영) → 「바로 해결책 받기」 → 처방 카드(원인·확신도·3단계 조치·안전 주의) 확인.
- 테스터 코드 입력 없이 무료 체험 모드로 진단 가능(무료 한도: IP 기준 24시간 동안 진단 5회·후속 단계 15회).
- 추가 파싱·진단 한도가 필요하면 관리자에게 30일 테스터 코드를 요청해 주세요.

**심사용 테스터 코드(필요한 경우)**
- Play Console의 「앱 액세스」 지침란에 `관리자에게 요청: xcvrs12@gmail.com` 또는 발급한 코드를 기입하세요. 코드 발급은 `/admin`(관리자 키 필요)에서 가능하며, 이 문서 작성 시점에는 코드를 발급하지 않았습니다.

---

## 6. 스토어 그래픽 체크리스트

| 자산 | 규격 | 파일 | 상태 |
| --- | --- | --- | --- |
| 앱 아이콘 | 512×512 PNG(32비트, 알파 허용) | `store-assets/play-icon-512.png` | ✅ |
| Feature Graphic | 1024×500 PNG/JPEG | `store-assets/feature-graphic-1024x500.png` | ✅ |
| 휴대전화 스크린샷 | 최소 2장, 9:16 권장(최소 320px, 최대 3,840px) | `store-assets/phone-screenshots/01~05-*.png` (1080×1920) | ✅ 5장 (원본 432×768 사본: `phone-screenshots/raw/`) |

스크린샷 구성(실제 `https://snapfix-mvp.vercel.app/app` 화면을 모바일 폭 432px로 렌더링해 캡처 후 1080×1920으로 확대):
1. `01-home-ko.png` — 홈: 사진 한 장으로 바로 진단
2. `02-input-details-ko.png` — 선택 입력(장비명·모델·증상), 테스터 코드, 개인정보 안내
3. `03-photo-attached-ko.png` — 데모 사진 첨부 상태 (데모 사진은 AI로 생성한 3D 프린터 적층 불량 이미지: `downloads/snapfix-store-demo-photo.png`)
4. `04-fix-card-ko.png` — 실제 진단 결과: 처방 카드(확신도 95%, 추정 원인)
5. `05-fix-actions-ko.png` — 처방 3단계·안전 주의사항·해결 피드백

그래픽 재생성: `python3 store-assets/tools/make_graphics.py` (Pillow 필요)

---

## 7. 출시 전 남은 사용자 작업 (자동화 불가)

1. Play Console 신원 확인 심사 완료 확인
2. Play Console에서 새 앱 생성 → 앱 이름·언어(한국어) 등록 → 위 문구·그래픽 업로드
3. **앱 번들 업로드**: `downloads/snapfix-android-1.0.0-versionCode1-release.aab` (또는 `app/dist/...`)
   - 업로드 키: `/workspace/keystores/snapfix-android-upload.jks`, alias `snapfix-upload`, 비밀번호는 금고 `SNAPFIX_KEYSTORE_PASSWORD` — **분실 금지** (Play Console의 업로드 키 등록·향후 업데이트에 계속 필요)
4. 개인정보처리방침 URL 입력: `https://snapfix-mvp.vercel.app/privacy`
5. 데이터 보안 설문: 위 4장 가이드대로 입력
6. 앱 액세스: 위 5장 안내 입력
7. 콘텐츠 등급 설문(광고 없음·사용자 간 콘텐츠 없음·폭력/성인 콘텐츠 없음 → 전체 이용가 예상), 대상 연령 선택
8. 내부 테스트 트랙에 먼저 배포해 실제 기기에서 확인 후 프로덕션 출시
