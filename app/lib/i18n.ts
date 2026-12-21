import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Locale = "ko" | "en";

export const LOCALE_STORAGE_KEY = "snapfix_locale";

export type Vars = Record<string, string | number>;

const ko = {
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
} as const;

export type MessageKey = keyof typeof ko;

const en: Record<MessageKey, string> = {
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
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => detectDeviceLocale());

  useEffect(() => {
    let alive = true;
    loadStoredLocale().then((stored) => {
      if (alive && stored) setLocaleState(stored);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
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
    () => ({ locale, setLocale, toggleLocale, t }),
    [locale, setLocale, toggleLocale, t]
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
