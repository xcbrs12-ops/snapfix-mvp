# SnapFix MVP

사진 한 장 + 장비/재질 컨텍스트로 원인을 역추적하고 실행 가능한 처방 카드를 반환하는 범용 물리적 디버거 MVP입니다.

## 프로젝트 구조

```text
snapfix-mvp/
├── app/                      # React Native (Expo SDK 52, expo-router) 모바일 앱
│   ├── app/
│   │   ├── _layout.tsx       # expo-router Stack 레이아웃
│   │   ├── index.tsx         # 촬영·사진 업로드 & 모드 선택 (메이커/엔지니어)
│   │   ├── follow-up.tsx     # AI 2문항 역추적 화면 → /api/diagnose/step2
│   │   ├── prescription.tsx  # 처방 액션 카드 & 해결 여부 피드백 → /api/feedback
│   │   └── logs.tsx          # 내 장비 해결 DB (저장된 장비 프로필·진단 기록/해결 상태)
│   ├── lib/api.ts            # 백엔드 API 클라이언트
│   ├── lib/local-logs.ts     # 기기 로컬 장비 프로필·진단 기록 저장소 (AsyncStorage)
│   ├── app.json              # Expo 설정
│   ├── babel.config.js
│   ├── package.json
│   └── tsconfig.json
├── vercel.json               # Vercel 배포 설정 (랜딩 / + FastAPI /api/*)
├── backend/                  # FastAPI 진단 서버
│   ├── main.py               # /api/diagnose/step1, /step2, /api/parse-slicer, /api/feedback
│   ├── parsers/
│   │   └── gcode_parser.py   # .3mf / .gcode 슬라이서 설정 추출기
│   └── requirements.txt
└── supabase/
    └── schema.sql            # diagnoses, feedback_logs, equipment_profiles 테이블
```

## 핵심 흐름
1. `POST /api/parse-slicer` (선택): `.gcode` 또는 `.3mf` 파일을 업로드하면 슬라이서 설정 JSON을 추출해 반환
2. `POST /api/diagnose/step1`: 사진(base64) + 모드(`maker` | `field`) + 선택적 설정값을 받아 증상 태깅 + **역추적 질문 2개** 생성
3. `POST /api/diagnose/step2`: 장비/증상 + 사용자 답변(2개)을 받아 **확신도 순 원인 + 구체적 수정 수치/부품 처방 카드**와 `diagnosis_id` 반환
4. `POST /api/feedback`: `diagnosis_id`, `equipment`, `solved: true | false`, `note` 저장 → 동일 장비/증상 정확도 개선 DB 축적

## 환경 변수

| 변수 | 사용처 | 설명 |
| --- | --- | --- |
| `GEMINI_API_KEY` | backend | `/api/diagnose/step1`, `/api/diagnose/step2` 호출에 필요 (Google Gemini API) |
| `DIAGNOSE_DAILY_LIMIT` | backend | IP당 24시간 무료 진단 한도 (기본값 `5`, `/api/diagnose/step1` 기준 카운트). `step2`는 같은 값의 3배까지 허용. 초과 시 HTTP 429 |
| `SUPABASE_URL`, `SUPABASE_KEY` | backend | 설정 시 `/api/feedback`이 `feedback_logs` 테이블에 저장. 미설정 시 서버 로그로만 기록 |
| `EXPO_PUBLIC_API_URL` | app | 앱이 호출할 백엔드 주소 (기본값 `http://localhost:8000`) |

## 실행

```bash
# backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# app
cd app
npm install
npx expo start
```
