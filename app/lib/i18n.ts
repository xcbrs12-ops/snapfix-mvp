import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_TARGET_LANG, TARGET_LANG_STORAGE_KEY, canonicalTargetLang } from "./languages";

export type Locale = "ko" | "en";

export const LOCALE_STORAGE_KEY = "snapfix_locale";

export type Vars = Record<string, string | number>;

const ko = {
  "nav.home": "매뉴얼 보관함",
  "nav.diagnosis": "고장 진단",
  "nav.match": "사진 부위 매칭",
  "nav.checklist": "설치 체크리스트",
  "nav.worklogs": "작업 이력",
  "nav.followUp": "역추적 질문",
  "nav.prescription": "처방 카드",
  "nav.logs": "내 장비 해결 DB",

  "lang.switchToKo": "한국어로 전환",
  "lang.switchToEn": "영어로 전환",

  "common.goHome": "처음으로",
  "common.unknownEquipment": "장비 미상",

  "home.tagline": "현장·장비 AI 디버거",
  "home.intro":
    "산업 설비, 의료·MRI, 실험실 장비, CNC, HVAC, 3D 프린터까지 모든 장비를 하나의 흐름으로 진단합니다.",
  "home.equipmentLabel": "장비명",
  "home.equipmentPlaceholder": "예: Bambu Lab X1 Carbon, Siemens VIDA MRI",
  "home.modelLabel": "모델·스펙 (선택)",
  "home.modelPlaceholder": "예: 220V 12kW · rev 2.1 · 0.4mm 노즐",
  "home.symptomLabel": "증상",
  "home.symptomPlaceholder": "예: 레이어 어긋남, 노즐 막힘, 에러 코드 E-04, 이상 소음",
  "home.photoLabel": "고장·이상 부위 사진",
  "home.attachLabel": "매뉴얼·슬라이서 파일 (선택)",
  "home.attachBtn": "PDF 매뉴얼 또는 .gcode · .3mf 첨부",
  "home.attachHint":
    "PDF 서비스 매뉴얼은 30일 테스터 패스에서 진단 근거로 사용돼요. 슬라이서 파일은 누구나 첨부할 수 있어요.",
  "home.attachParsing": "파일 분석 중…",
  "home.attachRemove": "첨부 제거",
  "home.manualAttached": "매뉴얼 첨부됨 · {pages}페이지",
  "home.slicerAttached": "슬라이서 설정 첨부됨 · {name}",
  "home.attachFailed": "첨부 파일을 분석하지 못했습니다.",
  "home.attachUnsupported": "PDF, .gcode, .3mf 파일만 첨부할 수 있습니다.",
  "home.attachTesterRequired":
    "PDF 매뉴얼 첨부는 30일 테스터 패스가 활성화된 기기에서만 사용할 수 있습니다. 테스터 코드를 먼저 등록해 주세요.",
  "home.testerActive": "테스터 패스 · {days}일 남음",
  "home.testerCode": "테스터 코드 입력",
  "home.logsBtn": "내 장비 DB",
  "home.uploadAgain": "사진 다시 고르기",
  "home.upload": "고장·실패 사진 올리기",
  "home.startDiagnosis": "정밀 질문 2개 먼저 받기",
  "home.directDiagnosis": "바로 해결책 받기",
  "home.directHint": "질문 없이 사진 한 장으로 원인과 3단계 조치를 바로 받아요.",
  "home.directFailed": "진단에 실패했습니다. 다시 시도해 주세요.",
  "home.viewQuestions": "역추적 질문 다시 보기",
  "home.expiresOn": "{date} 만료",
  "home.noExpiry": "만료일 정보 없음",
  "home.testerRedeemFailed": "테스터 코드 등록에 실패했습니다.",
  "home.testerActivated": "{days}일 테스터 패스가 활성화되었습니다.",
  "home.step1Failed": "1차 진단에 실패했습니다. 다시 시도해 주세요.",
  "home.testerModalTitle": "30일 테스터 패스",
  "home.testerActiveTitle": "테스터 패스 활성 · {days}일 남음",
  "home.testerModalSub":
    "관리자에게 받은 SNAP-XXXX-XXXX 코드를 입력하면 30일 동안 테스터 한도로 진단을 사용할 수 있어요.",
  "home.registerNewCode": "새 코드 등록",
  "home.testerCodeLabel": "테스터 코드",
  "home.close": "닫기",
  "home.redeem": "코드 등록",

  "followUp.emptyTitle": "진단 정보가 없습니다",
  "followUp.emptySub": "첫 화면에서 사진을 올리고 AI 1차 진단을 먼저 실행해 주세요.",
  "followUp.badge": "AI 1차 진단",
  "followUp.sectionTitle": "역추적 질문 {n}개",
  "followUp.sectionSub": "가장 가능성 높은 원인을 좁히기 위해 두 가지만 확인할게요.",
  "followUp.optionYes": "예",
  "followUp.optionNo": "아니오",
  "followUp.submit": "답변 제출 · 처방 카드 받기",
  "followUp.failed": "2차 진단에 실패했습니다. 다시 시도해 주세요.",

  "rx.emptyTitle": "처방 정보가 없습니다",
  "rx.emptySub":
    "역추적 질문에 답하면 처방 카드가 만들어집니다. 처음부터 다시 진행해 주세요.",
  "rx.confidence": "확신도 {n}%",
  "rx.rootCauseLabel": "추정 원인",
  "rx.rootCauseUnknown": "원인을 특정하지 못했습니다.",
  "rx.actionsTitle": "바로 실행할 처방 {n}개",
  "rx.actionsSub": "위에서부터 순서대로 적용해 보세요.",
  "rx.safetyTitle": "안전 주의사항",
  "rx.feedbackTitle": "이 처방으로 해결됐나요?",
  "rx.feedbackSub": "결과를 남겨 주시면 같은 장비·증상의 다음 진단 정확도가 올라갑니다.",
  "rx.notePlaceholder": "추가 메모 (선택) — 예: 노즐 205℃로 낮추니 해결",
  "rx.solved": "해결됨",
  "rx.unsolved": "아직 안 됨",
  "rx.thanksSolvedTitle": "해결되어 다행이에요!",
  "rx.thanksTitle": "피드백 감사합니다",
  "rx.thanksSolvedSub": "이 결과는 같은 장비의 다음 진단에 반영됩니다.",
  "rx.thanksUnsolvedSub": "다른 처방이 필요하면 사진을 다시 올려 새로 진단해 보세요.",
  "rx.feedbackFailed": "피드백 전송에 실패했습니다. 다시 시도해 주세요.",
  "rx.startNew": "새 진단 시작",

  "logs.title": "내 장비 해결 DB",
  "logs.subtitle": "저장된 장비 프로필과 지난 진단·해결 기록을 한눈에 봅니다.",
  "logs.statEquipment": "저장된 장비",
  "logs.statDiagnoses": "진단 기록",
  "logs.statRate": "해결률",
  "logs.profilesTitle": "저장된 장비 프로필 {n}대",
  "logs.profilesSub": "진단할 때 확인된 장비가 자동으로 쌓입니다.",
  "logs.profilesEmpty":
    "아직 저장된 장비가 없습니다. 사진으로 진단하면 장비 프로필이 자동 저장됩니다.",
  "logs.profileMeta": "진단 {diagnoses}건 · 해결 {solved}건",
  "logs.lastUpdated": "최근 업데이트 {date}",
  "logs.recordsTitle": "진단 기록 {n}건",
  "logs.recordsSub": "카드를 누르면 처방 내용과 메모를 펼쳐 봅니다.",
  "logs.recordsEmpty": "아직 진단 기록이 없습니다. 첫 사진을 올려 진단을 시작해 보세요.",
  "logs.startNew": "새 진단 시작",
  "logs.statusSolved": "해결됨",
  "logs.statusUnsolved": "아직 안 됨",
  "logs.statusPending": "피드백 전",
  "logs.confidence": "확신도 {n}%",
  "logs.causePrefix": "원인: {cause}",
  "logs.rootCauseLabel": "추정 원인",
  "logs.rootCauseUnknown": "원인을 특정하지 못했습니다.",
  "logs.actionsLabel": "처방 {n}개",
  "logs.safetyPrefix": "주의: {note}",
  "logs.myNote": "내 메모",
  "logs.viewCard": "처방 카드 다시 보기",
  "logs.delete": "이 기록 삭제",

  "common.exported": "엑셀 저장됨: {name}",
  "common.exportFailed": "엑셀 내보내기에 실패했습니다.",
  "common.exportWorking": "엑셀 생성 중…",
  "common.none": "없음",

  "lib.tagline": "현장 설치 매뉴얼 · 사진 부위 매칭 · 번역",
  "lib.targetLang": "🌐 번역 언어",
  "lib.addBtn": "📄 PDF 매뉴얼 추가",
  "lib.adding": "PDF 분석 중…",
  "lib.addHint": "설치 매뉴얼·작업도 PDF(최대 10MB)를 한 번 올려두면 기기에 저장되고, 매번 다시 고르지 않아도 됩니다.",
  "lib.addFailed": "PDF를 불러오지 못했습니다.",
  "lib.unsupported": "PDF 파일만 추가할 수 있습니다.",
  "lib.saved": "{name} 저장됨 · {pages}페이지",
  "lib.emptyTitle": "저장된 매뉴얼이 없습니다",
  "lib.emptySub": "PDF 설치 매뉴얼을 추가하면 목록에서 눌러 선택하고, 바로 사진으로 부위를 찾을 수 있어요.",
  "lib.listTitle": "매뉴얼 보관함 ({n})",
  "lib.cardMeta": "{pages}페이지 · 텍스트 {textPages}페이지 · {chars}자",
  "lib.select": "눌러서 선택",
  "lib.selected": "선택됨",
  "lib.delete": "삭제",
  "lib.deleteConfirmTitle": "매뉴얼 삭제",
  "lib.deleteConfirmMsg": "「{name}」을(를) 보관함에서 삭제할까요?",
  "lib.noTextPages": "텍스트가 추출된 페이지가 없습니다. 스캔한 이미지 PDF는 매칭에 사용할 수 없습니다.",
  "lib.selectedTitle": "선택된 매뉴얼",
  "lib.cameraBtn": "📷 사진 촬영",
  "lib.albumBtn": "🖼 앨범에서 선택",
  "lib.checklistBtn": "📋 설치 순서도 · 체크리스트",
  "lib.diagnosisBtn": "🩺 고장 진단",
  "lib.worklogsBtn": "📝 작업 이력",
  "lib.matchingHint": "부품·배선·커넥터를 찍으면 매뉴얼에서 해당 페이지를 찾아 번역해 드립니다.",
  "lib.keywords": "키워드",

  "match.title": "사진 부위 매칭",
  "match.manualMissing": "선택된 매뉴얼이 없습니다. 매뉴얼 보관함에서 매뉴얼을 먼저 선택해 주세요.",
  "match.photoLabel": "부품·배선 사진",
  "match.photoHint": "찍는 즉시 매뉴얼에서 가장 관련 높은 페이지를 찾습니다.",
  "match.retryBtn": "🔍 이 사진으로 다시 매칭",
  "match.analyzingPhoto": "사진 분석 중… (부품·검색 키워드 추출)",
  "match.matching": "매뉴얼 페이지 매칭 중…",
  "match.noPages": "매칭에 사용할 텍스트 페이지가 없습니다.",
  "match.failed": "사진 매칭에 실패했습니다.",
  "match.rateLimit": "오늘 매칭 한도를 다 썼습니다. 잠시 후 다시 시도해 주세요.",
  "match.detectedTitle": "사진에서 감지된 부품",
  "match.rank": "매칭 {n}",
  "match.confidence": "일치도 {n}%",
  "match.cautionsTitle": "주의사항",
  "match.translatePage": "📄 p.{page} 원문 · 번역 보기",
  "match.originalText": "원문",
  "match.translatedText": "번역",
  "match.translating": "페이지 번역 중…",
  "match.translateFailed": "페이지 번역에 실패했습니다.",
  "match.noResult": "일치하는 페이지를 찾지 못했습니다. 다른 부위 사진으로 다시 시도해 보세요.",
  "match.cameraDenied": "카메라 권한이 없어 촬영할 수 없습니다. 앨범에서 사진을 선택하거나 설정에서 권한을 허용해 주세요.",
  "match.keyTerms": "핵심 용어",
  "match.exportBtn": "📊 엑셀(.xlsx) 내보내기",
  "match.checklistBtn": "📋 이 매뉴얼로 설치 체크리스트 만들기",
  "match.pagesConsidered": "검토한 페이지 {n}장",

  "checklist.title": "설치 순서도 · 체크리스트",
  "checklist.equipmentLabel": "장비명 (선택)",
  "checklist.equipmentPlaceholder": "예: Siemens VIDA Cooling",
  "checklist.buildBtn": "📋 설치 순서도 · 체크리스트 만들기",
  "checklist.building": "매뉴얼에서 설치 순서를 정리하는 중…",
  "checklist.buildFailed": "체크리스트 생성에 실패했습니다.",
  "checklist.flowTitle": "설치 순서도",
  "checklist.itemsTitle": "현장 체크리스트",
  "checklist.progress": "{done}/{total} 완료",
  "checklist.critical": "CRITICAL",
  "checklist.keyCheck": "핵심 확인",
  "checklist.stage": "단계",
  "checklist.spec": "기준",
  "checklist.pageRef": "p.{page}",
  "checklist.translating": "체크리스트 번역 중…",
  "checklist.translateFailed": "체크리스트를 선택한 언어로 번역하지 못했습니다.",
  "checklist.resetBtn": "체크 초기화",
  "checklist.defaultTitle": "설치 체크리스트",
  "checklist.langNotice": "표시 언어: {lang}",

  "worklogs.title": "작업 이력",
  "worklogs.subtitle": "사진 매칭·체크리스트·진단 기록이 자동으로 쌓입니다.",
  "worklogs.empty": "아직 작업 이력이 없습니다.",
  "worklogs.exportBtn": "📊 작업 이력 엑셀 저장 ({n}건)",
  "worklogs.clearBtn": "이력 초기화",
  "worklogs.clearConfirmTitle": "작업 이력 초기화",
  "worklogs.clearConfirmMsg": "저장된 작업 이력 {n}건을 모두 지울까요?",
  "worklogs.typeMatch": "매칭",
  "worklogs.typeChecklist": "체크리스트",
  "worklogs.typeDiagnosis": "진단",

  "diag.title": "고장 진단",
  "diag.homeBtn": "← 매뉴얼 보관함",
  "diag.fromManual": "보관함 매뉴얼 사용 중: {name}",
  "diag.exportBtn": "📊 진단 결과 엑셀(.xlsx) 내보내기",
} as const;

export type MessageKey = keyof typeof ko;

const en: Record<MessageKey, string> = {
  "nav.home": "Manual Library",
  "nav.diagnosis": "Fault Diagnosis",
  "nav.match": "Photo Part Match",
  "nav.checklist": "Install Checklist",
  "nav.worklogs": "Work Log",
  "nav.followUp": "Follow-up Questions",
  "nav.prescription": "Prescription Card",
  "nav.logs": "My Fix DB",

  "lang.switchToKo": "Switch to Korean",
  "lang.switchToEn": "Switch to English",

  "common.goHome": "Go Home",
  "common.unknownEquipment": "Unknown equipment",

  "home.tagline": "Equipment & Field Service AI Debugger",
  "home.intro":
    "Diagnose industrial, medical/MRI, lab, CNC, HVAC, and 3D printing equipment in one unified flow.",
  "home.equipmentLabel": "Equipment Name",
  "home.equipmentPlaceholder": "e.g. Bambu Lab X1 Carbon, Siemens VIDA MRI",
  "home.modelLabel": "Model / Spec (optional)",
  "home.modelPlaceholder": "e.g. 220V 12kW · rev 2.1 · 0.4mm nozzle",
  "home.symptomLabel": "Symptom",
  "home.symptomPlaceholder": "e.g. layer shift, nozzle clog, error E-04, unusual noise",
  "home.photoLabel": "Fault Photo",
  "home.attachLabel": "Manual or Slicer File (optional)",
  "home.attachBtn": "Attach PDF manual or .gcode · .3mf",
  "home.attachHint":
    "A PDF service manual is used as grounded reference with a 30-day tester pass. Slicer files can be attached by anyone.",
  "home.attachParsing": "Parsing file…",
  "home.attachRemove": "Remove attachment",
  "home.manualAttached": "Manual attached · {pages} pages",
  "home.slicerAttached": "Slicer settings attached · {name}",
  "home.attachFailed": "Could not parse the attached file.",
  "home.attachUnsupported": "Only PDF, .gcode, and .3mf files can be attached.",
  "home.attachTesterRequired":
    "Attaching a PDF manual requires an active 30-day tester pass on this device. Please redeem a tester code first.",
  "home.testerActive": "Tester Pass · {days}d left",
  "home.testerCode": "Enter Tester Code",
  "home.logsBtn": "My Fix DB",
  "home.uploadAgain": "Change Photo",
  "home.upload": "Upload a Failure Photo",
  "home.startDiagnosis": "Get 2 Follow-up Questions First",
  "home.directDiagnosis": "Get the Fix Now",
  "home.directHint": "No questions — get the cause and 3 action steps straight from one photo.",
  "home.directFailed": "Diagnosis failed. Please try again.",
  "home.viewQuestions": "Review Follow-up Questions",
  "home.expiresOn": "Expires {date}",
  "home.noExpiry": "No expiry date",
  "home.testerRedeemFailed": "Failed to redeem tester code.",
  "home.testerActivated": "{days}-day tester pass is now active.",
  "home.step1Failed": "First-step diagnosis failed. Please try again.",
  "home.testerModalTitle": "30-Day Tester Pass",
  "home.testerActiveTitle": "Tester Pass active · {days}d left",
  "home.testerModalSub":
    "Enter a SNAP-XXXX-XXXX code from your admin to use the tester diagnosis limit for 30 days.",
  "home.registerNewCode": "Register New Code",
  "home.testerCodeLabel": "Tester Code",
  "home.close": "Close",
  "home.redeem": "Redeem Code",

  "followUp.emptyTitle": "No Diagnosis Data",
  "followUp.emptySub": "Upload a photo and run the first AI diagnosis on the home screen.",
  "followUp.badge": "AI Diagnosis",
  "followUp.sectionTitle": "Follow-up Questions ({n})",
  "followUp.sectionSub": "Just two quick checks to narrow down the most likely cause.",
  "followUp.optionYes": "Yes",
  "followUp.optionNo": "No",
  "followUp.submit": "Submit Answers · Get Prescription",
  "followUp.failed": "Second-step diagnosis failed. Please try again.",

  "rx.emptyTitle": "No Prescription Data",
  "rx.emptySub":
    "Answer the follow-up questions to generate a prescription card. Please start again from the beginning.",
  "rx.confidence": "Confidence {n}%",
  "rx.rootCauseLabel": "Likely Root Cause",
  "rx.rootCauseUnknown": "Could not pinpoint the cause.",
  "rx.actionsTitle": "Action Steps ({n})",
  "rx.actionsSub": "Apply them in order from the top.",
  "rx.safetyTitle": "Safety Note",
  "rx.feedbackTitle": "Did this fix the problem?",
  "rx.feedbackSub": "Your feedback improves the next diagnosis for the same equipment and symptom.",
  "rx.notePlaceholder": "Extra notes (optional) — e.g. Lowered the nozzle to 205℃ and it worked",
  "rx.solved": "Fixed",
  "rx.unsolved": "Not Yet",
  "rx.thanksSolvedTitle": "Glad it's fixed!",
  "rx.thanksTitle": "Thanks for the Feedback",
  "rx.thanksSolvedSub": "This result will improve future diagnoses for this equipment.",
  "rx.thanksUnsolvedSub": "If you need a different fix, upload a new photo and run another diagnosis.",
  "rx.feedbackFailed": "Failed to send feedback. Please try again.",
  "rx.startNew": "Start New Diagnosis",

  "logs.title": "My Fix DB",
  "logs.subtitle": "See saved equipment profiles and past diagnosis and fix records at a glance.",
  "logs.statEquipment": "Saved Equipment",
  "logs.statDiagnoses": "Diagnoses",
  "logs.statRate": "Fix Rate",
  "logs.profilesTitle": "Saved Equipment Profiles ({n})",
  "logs.profilesSub": "Equipment detected during diagnosis is added automatically.",
  "logs.profilesEmpty":
    "No saved equipment yet. Diagnosing from a photo saves an equipment profile automatically.",
  "logs.profileMeta": "{diagnoses} diagnoses · {solved} fixed",
  "logs.lastUpdated": "Last updated {date}",
  "logs.recordsTitle": "Diagnosis Records ({n})",
  "logs.recordsSub": "Tap a card to expand the prescription and notes.",
  "logs.recordsEmpty": "No diagnosis records yet. Upload your first photo to start a diagnosis.",
  "logs.startNew": "Start New Diagnosis",
  "logs.statusSolved": "Solved",
  "logs.statusUnsolved": "Not Yet",
  "logs.statusPending": "Awaiting Feedback",
  "logs.confidence": "Confidence {n}%",
  "logs.causePrefix": "Cause: {cause}",
  "logs.rootCauseLabel": "Likely Root Cause",
  "logs.rootCauseUnknown": "Could not pinpoint the cause.",
  "logs.actionsLabel": "Actions ({n})",
  "logs.safetyPrefix": "Caution: {note}",
  "logs.myNote": "My Notes",
  "logs.viewCard": "View Prescription Card",
  "logs.delete": "Delete This Record",

  "common.exported": "Excel saved: {name}",
  "common.exportFailed": "Excel export failed.",
  "common.exportWorking": "Creating Excel…",
  "common.none": "None",

  "lib.tagline": "Field Install Manuals · Photo Part Match · Translate",
  "lib.targetLang": "🌐 Translate to",
  "lib.addBtn": "📄 Add PDF Manual",
  "lib.adding": "Parsing PDF…",
  "lib.addHint": "Add a PDF install manual or work sheet (up to 10 MB) once — it stays on this device, ready whenever you need it.",
  "lib.addFailed": "Could not read the PDF.",
  "lib.unsupported": "Only PDF files can be added.",
  "lib.saved": "Saved {name} · {pages} pages",
  "lib.emptyTitle": "No manuals saved yet",
  "lib.emptySub": "Add a PDF install manual, tap it in the list, then take a photo to find the exact part page.",
  "lib.listTitle": "Manual Library ({n})",
  "lib.cardMeta": "{pages} pages · {textPages} with text · {chars} chars",
  "lib.select": "Tap to select",
  "lib.selected": "Selected",
  "lib.delete": "Delete",
  "lib.deleteConfirmTitle": "Delete manual",
  "lib.deleteConfirmMsg": "Remove “{name}” from the library?",
  "lib.noTextPages": "No text pages were extracted. Scanned image PDFs cannot be matched.",
  "lib.selectedTitle": "Selected Manual",
  "lib.cameraBtn": "📷 Take Photo",
  "lib.albumBtn": "🖼 Pick from Album",
  "lib.checklistBtn": "📋 Install Flowchart · Checklist",
  "lib.diagnosisBtn": "🩺 Fault Diagnosis",
  "lib.worklogsBtn": "📝 Work Log",
  "lib.matchingHint": "Photograph a part, wire or connector and PartSnap finds and translates that manual page.",
  "lib.keywords": "Keywords",

  "match.title": "Photo Part Match",
  "match.manualMissing": "No manual selected. Pick a manual in the Manual Library first.",
  "match.photoLabel": "Part / wiring photo",
  "match.photoHint": "As soon as you shoot it, the most relevant manual pages are found.",
  "match.retryBtn": "🔍 Match this photo again",
  "match.analyzingPhoto": "Analyzing photo… (part + search keywords)",
  "match.matching": "Matching manual pages…",
  "match.noPages": "No text pages available for matching.",
  "match.failed": "Photo matching failed.",
  "match.rateLimit": "Today's matching limit is used up. Please try again later.",
  "match.detectedTitle": "Detected in the photo",
  "match.rank": "Match {n}",
  "match.confidence": "{n}% match",
  "match.cautionsTitle": "Cautions",
  "match.translatePage": "📄 p.{page} Text · Translation",
  "match.originalText": "Original",
  "match.translatedText": "Translation",
  "match.translating": "Translating page…",
  "match.translateFailed": "Page translation failed.",
  "match.noResult": "No matching page found. Try another photo of the part.",
  "match.cameraDenied": "Camera permission is not granted. Pick a photo from the album or allow camera access in settings.",
  "match.keyTerms": "Key terms",
  "match.exportBtn": "📊 Export Excel (.xlsx)",
  "match.checklistBtn": "📋 Build installation checklist from this manual",
  "match.pagesConsidered": "{n} pages reviewed",

  "checklist.title": "Installation Flowchart & Checklist",
  "checklist.equipmentLabel": "Equipment (optional)",
  "checklist.equipmentPlaceholder": "e.g. Siemens VIDA Cooling",
  "checklist.buildBtn": "📋 Build Flowchart · Checklist",
  "checklist.building": "Building the install sequence from the manual…",
  "checklist.buildFailed": "Could not build the checklist.",
  "checklist.flowTitle": "Installation Flowchart",
  "checklist.itemsTitle": "Field Checklist",
  "checklist.progress": "{done}/{total} done",
  "checklist.critical": "CRITICAL",
  "checklist.keyCheck": "Key check",
  "checklist.stage": "Stage",
  "checklist.spec": "Target",
  "checklist.pageRef": "p.{page}",
  "checklist.translating": "Translating checklist…",
  "checklist.translateFailed": "Could not translate the checklist into the selected language.",
  "checklist.resetBtn": "Reset checks",
  "checklist.defaultTitle": "Installation Checklist",
  "checklist.langNotice": "Language: {lang}",

  "worklogs.title": "Work Log",
  "worklogs.subtitle": "Photo matches, checklists and diagnoses are recorded automatically.",
  "worklogs.empty": "No work log entries yet.",
  "worklogs.exportBtn": "📊 Export Work Log Excel ({n})",
  "worklogs.clearBtn": "Clear History",
  "worklogs.clearConfirmTitle": "Clear work history",
  "worklogs.clearConfirmMsg": "Delete all {n} saved work log entries?",
  "worklogs.typeMatch": "Match",
  "worklogs.typeChecklist": "Checklist",
  "worklogs.typeDiagnosis": "Diagnosis",

  "diag.title": "Fault Diagnosis",
  "diag.homeBtn": "← Manual Library",
  "diag.fromManual": "Using library manual: {name}",
  "diag.exportBtn": "📊 Export Diagnosis Excel (.xlsx)",
};

export const dictionaries: Record<Locale, Record<MessageKey, string>> = {
  ko,
  en,
};

function formatMessage(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  );
}

export function translate(locale: Locale, key: MessageKey, vars?: Vars): string {
  const dict = dictionaries[locale] || ko;
  return formatMessage(dict[key] ?? ko[key] ?? key, vars);
}

export function detectDeviceLocale(): Locale {
  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale || "";
    if (intlLocale) return intlLocale.toLowerCase().startsWith("ko") ? "ko" : "en";
  } catch (e) {
    // Ignore Intl failures and fall back below.
  }
  return "en";
}

export async function loadStoredLocale(): Promise<Locale | null> {
  try {
    const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === "ko" || stored === "en") return stored;
  } catch (e) {
    // Ignore storage read failures.
  }
  return null;
}

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: (key: MessageKey, vars?: Vars) => string;
  /** PartSnap translation target language (19 languages, persisted as partsnap_target_lang). */
  targetLang: string;
  setTargetLang: (code: string) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

async function loadStoredTargetLang(): Promise<string | null> {
  try {
    const stored = await AsyncStorage.getItem(TARGET_LANG_STORAGE_KEY);
    if (stored) return canonicalTargetLang(stored);
  } catch (e) {
    // Ignore storage read failures.
  }
  return null;
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => detectDeviceLocale());
  const [targetLang, setTargetLangState] = useState<string>(() =>
    detectDeviceLocale() === "ko" ? DEFAULT_TARGET_LANG : "en"
  );

  useEffect(() => {
    let alive = true;
    loadStoredLocale().then((stored) => {
      if (alive && stored) setLocaleState(stored);
    });
    loadStoredTargetLang().then((stored) => {
      if (alive && stored) setTargetLangState(stored);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
  }, []);

  const setTargetLang = useCallback((code: string) => {
    const canonical = canonicalTargetLang(code) || DEFAULT_TARGET_LANG;
    setTargetLangState(canonical);
    AsyncStorage.setItem(TARGET_LANG_STORAGE_KEY, canonical).catch(() => {});
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === "ko" ? "en" : "ko";
      AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Vars) => translate(locale, key, vars),
    [locale]
  );

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale, toggleLocale, t, targetLang, setTargetLang }),
    [locale, setLocale, toggleLocale, t, targetLang, setTargetLang]
  );

  return React.createElement(LocaleContext.Provider, { value }, children);
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return ctx;
}
