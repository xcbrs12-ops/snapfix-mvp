# SnapFix MVP

사진 한 장 + 장비/재질 컨텍스트로 원인을 역추적하고 실행 가능한 처방 카드를 반환하는 범용 물리적 디버거 MVP입니다.

## 프로젝트 구조

```text
snapfix-mvp/
├── app/                      # React Native (Expo) 모바일 앱
│   ├── app/
│   │   ├── index.tsx         # 촬영·사진 업로드 & 모드 선택 (메이커/엔지니어)
│   │   ├── follow-up.tsx     # AI 2문항 역추적 화면
│   │   ├── prescription.tsx  # 처방 액션 카드 & 해결 여부 피드백
│   │   └── logs.tsx          # 내 장비 해결 DB
│   └── lib/api.ts            # 백엔드 API 클라이언트
├── backend/                  # FastAPI 진단 서버
│   ├── main.py               # /api/diagnose/step1, /api/diagnose/step2 엔드포인트
│   ├── parsers/
│   │   └── gcode_parser.py   # .3mf / .gcode 슬라이서 설정 추출기
│   └── requirements.txt
└── supabase/
    └── schema.sql            # diagnoses, feedback_logs, equipment_profiles 테이블
```

## 핵심 흐름
1. `POST /api/diagnose/step1`: 사진(base64) + 모드(`maker` | `field`) + 선택적 설정값을 받아 증상 태깅 + **역추적 질문 2개** 생성
2. `POST /api/diagnose/step2`: 1차 진단 ID + 사용자 답변(2개)을 받아 **확신도 순 원인 + 구체적 수정 수치/부품 처방 카드** 반환
3. `POST /api/feedback`: `solved: true | false` 저장 → 동일 장비/증상 정확도 개선 DB 축적
