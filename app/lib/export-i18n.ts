// Excel (.xlsx) export labels in ko/en and the 19 selected translation languages.
// Ported from landing/app.html EXPORT_I18N so mobile exports match the web.
export const EXPORT_I18N: Record<string, Record<string, string>> = {
        ko: {
          exportedAt: "내보낸 시각", noData: "기록 없음", colNo: "번호",
          sheetDiag: "진단 결과", sheetMatch: "사진 매칭", sheetChecklist: "체크리스트", sheetFlow: "설치 순서도", sheetLog: "작업 이력",
          titleDiag: "PartSnap — 고장 진단 결과", titleMatch: "PartSnap — 사진 부위 매칭 결과", titleChecklist: "PartSnap — 설치 체크리스트", titleFlow: "PartSnap — 설치 순서도", titleLog: "PartSnap — 작업 이력",
          colDateTime: "일시", colType: "구분", colManual: "매뉴얼명", colEquipment: "감지 부품/장비", colSymptom: "증상/메모", colPageOrCause: "매칭 페이지/원인", colActions: "조치사항", colCautions: "주의사항", colStatus: "상태",
          typeMatch: "매칭", typeDiagnosis: "진단", statusSolved: "해결", statusUnsolved: "미해결", statusCheck: "확인",
          colRank: "순위", colPage: "페이지", colSection: "섹션", colConfidence: "일치도(%)", colReason: "이유",
          detectedTitle: "사진에서 감지된 내용", detectedPart: "감지 부품", detectedLabels: "읽어낸 라벨", detectedSummary: "요약",
          colRootCause: "유력 원인", colActionLabel: "조치", colActionInstruction: "내용", colSafetyNote: "안전 주의사항", colDiagId: "진단 ID", colNote: "메모",
          colStage: "단계", colItem: "항목", colChecked: "체크 여부", done: "완료", notDone: "미완료", colCritical: "중요도(CRITICAL)", colSpec: "기준", colPageRef: "참고 페이지",
          colStep: "단계 번호", colStageTitle: "단계명", colSummary: "요약", colKeyCheck: "핵심 확인", colProgress: "진행률"
        },
        en: {
          exportedAt: "Exported at", noData: "No records", colNo: "No.",
          sheetDiag: "Diagnosis", sheetMatch: "Photo Match", sheetChecklist: "Checklist", sheetFlow: "Flowchart", sheetLog: "Work Log",
          titleDiag: "PartSnap — Diagnosis Report", titleMatch: "PartSnap — Photo Part Match", titleChecklist: "PartSnap — Installation Checklist", titleFlow: "PartSnap — Installation Flowchart", titleLog: "PartSnap — Work History",
          colDateTime: "Date & time", colType: "Type", colManual: "Manual", colEquipment: "Detected part / equipment", colSymptom: "Symptom / note", colPageOrCause: "Matched page / cause", colActions: "Actions", colCautions: "Cautions", colStatus: "Status",
          typeMatch: "Match", typeDiagnosis: "Diagnosis", statusSolved: "Solved", statusUnsolved: "Unsolved", statusCheck: "Check",
          colRank: "Rank", colPage: "Page", colSection: "Section", colConfidence: "Confidence (%)", colReason: "Reason",
          detectedTitle: "Detected from photo", detectedPart: "Detected part", detectedLabels: "Labels read", detectedSummary: "Summary",
          colRootCause: "Likely root cause", colActionLabel: "Action", colActionInstruction: "Instruction", colSafetyNote: "Safety note", colDiagId: "Diagnosis ID", colNote: "Note",
          colStage: "Stage", colItem: "Item", colChecked: "Checked", done: "Done", notDone: "Not done", colCritical: "Priority (CRITICAL)", colSpec: "Target", colPageRef: "Ref. page",
          colStep: "Step", colStageTitle: "Stage title", colSummary: "Summary", colKeyCheck: "Key check", colProgress: "Progress"
        },
        ja: {
          exportedAt: "書き出し日時", noData: "記録なし",
          sheetDiag: "診断結果", sheetMatch: "写真マッチ", sheetChecklist: "チェックリスト", sheetFlow: "設置フロー", sheetLog: "作業履歴",
          titleDiag: "PartSnap — 故障診断レポート", titleMatch: "PartSnap — 写真パーツマッチ結果", titleChecklist: "PartSnap — 設置チェックリスト", titleFlow: "PartSnap — 設置フローチャート", titleLog: "PartSnap — 作業履歴",
          colDateTime: "日時", colType: "区分", colManual: "マニュアル名", colEquipment: "検出パーツ / 機器", colSymptom: "症状 / メモ", colPageOrCause: "該当ページ / 原因", colActions: "対処内容", colCautions: "注意事項", colStatus: "状態",
          typeMatch: "マッチング", typeDiagnosis: "診断", statusSolved: "解決", statusUnsolved: "未解決", statusCheck: "確認",
          colRank: "順位", colPage: "ページ", colSection: "セクション", colConfidence: "一致度 (%)", colReason: "理由",
          detectedTitle: "写真から検出した内容", detectedPart: "検出パーツ", detectedLabels: "読み取ったラベル", detectedSummary: "概要",
          colRootCause: "有力な原因", colActionLabel: "対処", colActionInstruction: "内容", colSafetyNote: "安全上の注意", colDiagId: "診断ID", colNote: "メモ",
          colStage: "工程", colItem: "項目", colChecked: "チェック", done: "完了", notDone: "未完了", colCritical: "重要度 (CRITICAL)", colSpec: "基準", colPageRef: "参照ページ",
          colStep: "手順番号", colStageTitle: "工程名", colSummary: "概要", colKeyCheck: "重要確認", colProgress: "進捗率"
        },
        "zh-CN": {
          exportedAt: "导出时间", noData: "无记录",
          sheetDiag: "诊断结果", sheetMatch: "照片匹配", sheetChecklist: "检查清单", sheetFlow: "安装流程", sheetLog: "工作记录",
          titleDiag: "PartSnap — 故障诊断报告", titleMatch: "PartSnap — 照片部件匹配结果", titleChecklist: "PartSnap — 安装检查清单", titleFlow: "PartSnap — 安装流程图", titleLog: "PartSnap — 工作记录",
          colDateTime: "日期时间", colType: "类型", colManual: "手册名称", colEquipment: "检测部件/设备", colSymptom: "症状/备注", colPageOrCause: "匹配页面/原因", colActions: "处理措施", colCautions: "注意事项", colStatus: "状态",
          typeMatch: "匹配", typeDiagnosis: "诊断", statusSolved: "已解决", statusUnsolved: "未解决", statusCheck: "待确认",
          colRank: "排序", colPage: "页码", colSection: "章节", colConfidence: "匹配度 (%)", colReason: "原因",
          detectedTitle: "照片识别内容", detectedPart: "检测部件", detectedLabels: "识别标签", detectedSummary: "摘要",
          colRootCause: "可能原因", colActionLabel: "措施", colActionInstruction: "内容", colSafetyNote: "安全注意事项", colDiagId: "诊断ID", colNote: "备注",
          colStage: "阶段", colItem: "项目", colChecked: "是否完成", done: "已完成", notDone: "未完成", colCritical: "重要度 (CRITICAL)", colSpec: "标准", colPageRef: "参考页码",
          colStep: "步骤编号", colStageTitle: "阶段名称", colSummary: "摘要", colKeyCheck: "关键检查", colProgress: "进度"
        },
        "zh-TW": {
          exportedAt: "匯出時間", noData: "無紀錄",
          sheetDiag: "診斷結果", sheetMatch: "照片比對", sheetChecklist: "檢查清單", sheetFlow: "安裝流程", sheetLog: "工作紀錄",
          titleDiag: "PartSnap — 故障診斷報告", titleMatch: "PartSnap — 照片部位比對結果", titleChecklist: "PartSnap — 安裝檢查清單", titleFlow: "PartSnap — 安裝流程圖", titleLog: "PartSnap — 工作紀錄",
          colDateTime: "日期時間", colType: "類型", colManual: "手冊名稱", colEquipment: "偵測部件/設備", colSymptom: "症狀/備註", colPageOrCause: "比對頁面/原因", colActions: "處理措施", colCautions: "注意事項", colStatus: "狀態",
          typeMatch: "比對", typeDiagnosis: "診斷", statusSolved: "已解決", statusUnsolved: "未解決", statusCheck: "待確認",
          colRank: "順序", colPage: "頁碼", colSection: "章節", colConfidence: "符合度 (%)", colReason: "原因",
          detectedTitle: "照片辨識內容", detectedPart: "偵測部件", detectedLabels: "辨識標籤", detectedSummary: "摘要",
          colRootCause: "可能原因", colActionLabel: "措施", colActionInstruction: "內容", colSafetyNote: "安全注意事項", colDiagId: "診斷ID", colNote: "備註",
          colStage: "階段", colItem: "項目", colChecked: "是否完成", done: "已完成", notDone: "未完成", colCritical: "重要度 (CRITICAL)", colSpec: "標準", colPageRef: "參考頁碼",
          colStep: "步驟編號", colStageTitle: "階段名稱", colSummary: "摘要", colKeyCheck: "關鍵檢查", colProgress: "進度"
        },
        es: {
          exportedAt: "Exportado el", noData: "Sin registros",
          sheetDiag: "Diagnóstico", sheetMatch: "Coincidencia foto", sheetChecklist: "Lista de verificación", sheetFlow: "Flujo de instalación", sheetLog: "Historial",
          titleDiag: "PartSnap — Informe de diagnóstico", titleMatch: "PartSnap — Coincidencia de piezas por foto", titleChecklist: "PartSnap — Lista de verificación de instalación", titleFlow: "PartSnap — Diagrama de flujo de instalación", titleLog: "PartSnap — Historial de trabajo",
          colDateTime: "Fecha y hora", colType: "Tipo", colManual: "Manual", colEquipment: "Pieza / equipo detectado", colSymptom: "Síntoma / nota", colPageOrCause: "Página coincidente / causa", colActions: "Acciones", colCautions: "Precauciones", colStatus: "Estado",
          typeMatch: "Coincidencia", typeDiagnosis: "Diagnóstico", statusSolved: "Resuelto", statusUnsolved: "No resuelto", statusCheck: "Pendiente",
          colRank: "Orden", colPage: "Página", colSection: "Sección", colConfidence: "Coincidencia (%)", colReason: "Motivo",
          detectedTitle: "Detectado en la foto", detectedPart: "Pieza detectada", detectedLabels: "Etiquetas leídas", detectedSummary: "Resumen",
          colRootCause: "Causa probable", colActionLabel: "Acción", colActionInstruction: "Instrucción", colSafetyNote: "Nota de seguridad", colDiagId: "ID de diagnóstico", colNote: "Nota",
          colStage: "Etapa", colItem: "Elemento", colChecked: "Comprobado", done: "Hecho", notDone: "Pendiente", colCritical: "Prioridad (CRÍTICO)", colSpec: "Objetivo", colPageRef: "Página de ref.",
          colStep: "Paso", colStageTitle: "Nombre de etapa", colSummary: "Resumen", colKeyCheck: "Comprobación clave", colProgress: "Progreso"
        },
        de: {
          exportedAt: "Exportiert am", noData: "Keine Einträge",
          sheetDiag: "Diagnose", sheetMatch: "Foto-Abgleich", sheetChecklist: "Checkliste", sheetFlow: "Montageablauf", sheetLog: "Arbeitsverlauf",
          titleDiag: "PartSnap — Diagnosebericht", titleMatch: "PartSnap — Foto-Bauteilabgleich", titleChecklist: "PartSnap — Montage-Checkliste", titleFlow: "PartSnap — Montage-Ablaufplan", titleLog: "PartSnap — Arbeitsverlauf",
          colDateTime: "Datum & Uhrzeit", colType: "Art", colManual: "Handbuch", colEquipment: "Erkanntes Teil / Gerät", colSymptom: "Symptom / Notiz", colPageOrCause: "Treffer-Seite / Ursache", colActions: "Maßnahmen", colCautions: "Vorsichtshinweise", colStatus: "Status",
          typeMatch: "Abgleich", typeDiagnosis: "Diagnose", statusSolved: "Gelöst", statusUnsolved: "Ungelöst", statusCheck: "Prüfen",
          colRank: "Rang", colPage: "Seite", colSection: "Abschnitt", colConfidence: "Übereinstimmung (%)", colReason: "Grund",
          detectedTitle: "Aus dem Foto erkannt", detectedPart: "Erkanntes Teil", detectedLabels: "Gelesene Labels", detectedSummary: "Zusammenfassung",
          colRootCause: "Wahrscheinliche Ursache", colActionLabel: "Maßnahme", colActionInstruction: "Anweisung", colSafetyNote: "Sicherheitshinweis", colDiagId: "Diagnose-ID", colNote: "Notiz",
          colStage: "Schritt", colItem: "Punkt", colChecked: "Geprüft", done: "Erledigt", notDone: "Offen", colCritical: "Priorität (KRITISCH)", colSpec: "Zielwert", colPageRef: "Ref.-Seite",
          colStep: "Schritt-Nr.", colStageTitle: "Schrittname", colSummary: "Zusammenfassung", colKeyCheck: "Kernprüfung", colProgress: "Fortschritt"
        },
        fr: {
          exportedAt: "Exporté le", noData: "Aucun enregistrement",
          sheetDiag: "Diagnostic", sheetMatch: "Correspondance photo", sheetChecklist: "Liste de contrôle", sheetFlow: "Flux d'installation", sheetLog: "Historique",
          titleDiag: "PartSnap — Rapport de diagnostic", titleMatch: "PartSnap — Correspondance de pièce par photo", titleChecklist: "PartSnap — Liste de contrôle d'installation", titleFlow: "PartSnap — Organigramme d'installation", titleLog: "PartSnap — Historique des travaux",
          colDateTime: "Date et heure", colType: "Type", colManual: "Manuel", colEquipment: "Pièce / équipement détecté", colSymptom: "Symptôme / note", colPageOrCause: "Page correspondante / cause", colActions: "Actions", colCautions: "Précautions", colStatus: "Statut",
          typeMatch: "Correspondance", typeDiagnosis: "Diagnostic", statusSolved: "Résolu", statusUnsolved: "Non résolu", statusCheck: "À vérifier",
          colRank: "Rang", colPage: "Page", colSection: "Section", colConfidence: "Correspondance (%)", colReason: "Raison",
          detectedTitle: "Détecté sur la photo", detectedPart: "Pièce détectée", detectedLabels: "Étiquettes lues", detectedSummary: "Résumé",
          colRootCause: "Cause probable", colActionLabel: "Action", colActionInstruction: "Instruction", colSafetyNote: "Consigne de sécurité", colDiagId: "ID du diagnostic", colNote: "Note",
          colStage: "Étape", colItem: "Élément", colChecked: "Vérifié", done: "Terminé", notDone: "Non terminé", colCritical: "Priorité (CRITIQUE)", colSpec: "Cible", colPageRef: "Page de réf.",
          colStep: "N° d'étape", colStageTitle: "Nom de l'étape", colSummary: "Résumé", colKeyCheck: "Vérification clé", colProgress: "Progression"
        },
        pt: {
          exportedAt: "Exportado em", noData: "Sem registros",
          sheetDiag: "Diagnóstico", sheetMatch: "Correspondência foto", sheetChecklist: "Lista de verificação", sheetFlow: "Fluxo de instalação", sheetLog: "Histórico",
          titleDiag: "PartSnap — Relatório de diagnóstico", titleMatch: "PartSnap — Correspondência de peça por foto", titleChecklist: "PartSnap — Lista de verificação de instalação", titleFlow: "PartSnap — Fluxograma de instalação", titleLog: "PartSnap — Histórico de trabalho",
          colDateTime: "Data e hora", colType: "Tipo", colManual: "Manual", colEquipment: "Peça / equipamento detectado", colSymptom: "Sintoma / nota", colPageOrCause: "Página correspondente / causa", colActions: "Ações", colCautions: "Cuidados", colStatus: "Status",
          typeMatch: "Correspondência", typeDiagnosis: "Diagnóstico", statusSolved: "Resolvido", statusUnsolved: "Não resolvido", statusCheck: "Verificar",
          colRank: "Ordem", colPage: "Página", colSection: "Seção", colConfidence: "Correspondência (%)", colReason: "Motivo",
          detectedTitle: "Detectado na foto", detectedPart: "Peça detectada", detectedLabels: "Rótulos lidos", detectedSummary: "Resumo",
          colRootCause: "Causa provável", colActionLabel: "Ação", colActionInstruction: "Instrução", colSafetyNote: "Nota de segurança", colDiagId: "ID do diagnóstico", colNote: "Nota",
          colStage: "Etapa", colItem: "Item", colChecked: "Verificado", done: "Concluído", notDone: "Pendente", colCritical: "Prioridade (CRÍTICO)", colSpec: "Alvo", colPageRef: "Página ref.",
          colStep: "Nº da etapa", colStageTitle: "Nome da etapa", colSummary: "Resumo", colKeyCheck: "Verificação chave", colProgress: "Progresso"
        },
        it: {
          exportedAt: "Esportato il", noData: "Nessun dato",
          sheetDiag: "Diagnosi", sheetMatch: "Corrispondenza foto", sheetChecklist: "Checklist", sheetFlow: "Flusso di installazione", sheetLog: "Storico lavori",
          titleDiag: "PartSnap — Report diagnostico", titleMatch: "PartSnap — Corrispondenza componente da foto", titleChecklist: "PartSnap — Checklist di installazione", titleFlow: "PartSnap — Diagramma di flusso installazione", titleLog: "PartSnap — Storico lavori",
          colDateTime: "Data e ora", colType: "Tipo", colManual: "Manuale", colEquipment: "Componente / apparecchiatura rilevata", colSymptom: "Sintomo / nota", colPageOrCause: "Pagina corrispondente / causa", colActions: "Azioni", colCautions: "Avvertenze", colStatus: "Stato",
          typeMatch: "Corrispondenza", typeDiagnosis: "Diagnosi", statusSolved: "Risolto", statusUnsolved: "Non risolto", statusCheck: "Da verificare",
          colRank: "Posizione", colPage: "Pagina", colSection: "Sezione", colConfidence: "Corrispondenza (%)", colReason: "Motivo",
          detectedTitle: "Rilevato dalla foto", detectedPart: "Componente rilevato", detectedLabels: "Etichette lette", detectedSummary: "Riepilogo",
          colRootCause: "Causa probabile", colActionLabel: "Azione", colActionInstruction: "Istruzione", colSafetyNote: "Nota di sicurezza", colDiagId: "ID diagnosi", colNote: "Nota",
          colStage: "Fase", colItem: "Voce", colChecked: "Verificato", done: "Fatto", notDone: "Da fare", colCritical: "Priorità (CRITICO)", colSpec: "Obiettivo", colPageRef: "Pagina rif.",
          colStep: "N. fase", colStageTitle: "Nome fase", colSummary: "Riepilogo", colKeyCheck: "Controllo chiave", colProgress: "Avanzamento"
        },
        vi: {
          exportedAt: "Xuất lúc", noData: "Không có dữ liệu",
          sheetDiag: "Kết quả chẩn đoán", sheetMatch: "Khớp ảnh", sheetChecklist: "Danh sách kiểm tra", sheetFlow: "Quy trình lắp đặt", sheetLog: "Lịch sử công việc",
          titleDiag: "PartSnap — Báo cáo chẩn đoán", titleMatch: "PartSnap — Kết quả khớp bộ phận từ ảnh", titleChecklist: "PartSnap — Danh sách kiểm tra lắp đặt", titleFlow: "PartSnap — Lưu đồ lắp đặt", titleLog: "PartSnap — Lịch sử công việc",
          colDateTime: "Ngày giờ", colType: "Loại", colManual: "Tài liệu hướng dẫn", colEquipment: "Bộ phận / thiết bị phát hiện", colSymptom: "Triệu chứng / ghi chú", colPageOrCause: "Trang khớp / nguyên nhân", colActions: "Cách xử lý", colCautions: "Lưu ý", colStatus: "Trạng thái",
          typeMatch: "Khớp ảnh", typeDiagnosis: "Chẩn đoán", statusSolved: "Đã xử lý", statusUnsolved: "Chưa xử lý", statusCheck: "Cần kiểm tra",
          colRank: "Thứ hạng", colPage: "Trang", colSection: "Mục", colConfidence: "Độ khớp (%)", colReason: "Lý do",
          detectedTitle: "Nội dung nhận diện từ ảnh", detectedPart: "Bộ phận phát hiện", detectedLabels: "Nhãn đọc được", detectedSummary: "Tóm tắt",
          colRootCause: "Nguyên nhân khả năng", colActionLabel: "Hành động", colActionInstruction: "Nội dung", colSafetyNote: "Lưu ý an toàn", colDiagId: "Mã chẩn đoán", colNote: "Ghi chú",
          colStage: "Giai đoạn", colItem: "Hạng mục", colChecked: "Đã kiểm", done: "Hoàn thành", notDone: "Chưa xong", colCritical: "Ưu tiên (CRITICAL)", colSpec: "Tiêu chuẩn", colPageRef: "Trang tham chiếu",
          colStep: "Bước", colStageTitle: "Tên giai đoạn", colSummary: "Tóm tắt", colKeyCheck: "Kiểm tra chính", colProgress: "Tiến độ"
        },
        th: {
          exportedAt: "ส่งออกเมื่อ", noData: "ไม่มีข้อมูล",
          sheetDiag: "ผลการวินิจฉัย", sheetMatch: "จับคู่ภาพ", sheetChecklist: "รายการตรวจสอบ", sheetFlow: "ลำดับการติดตั้ง", sheetLog: "ประวัติงาน",
          titleDiag: "PartSnap — รายงานการวินิจฉัย", titleMatch: "PartSnap — ผลจับคู่ชิ้นส่วนจากภาพ", titleChecklist: "PartSnap — รายการตรวจสอบการติดตั้ง", titleFlow: "PartSnap — ผังขั้นตอนการติดตั้ง", titleLog: "PartSnap — ประวัติงาน",
          colDateTime: "วันที่และเวลา", colType: "ประเภท", colManual: "คู่มือ", colEquipment: "ชิ้นส่วน / อุปกรณ์ที่ตรวจพบ", colSymptom: "อาการ / หมายเหตุ", colPageOrCause: "หน้าที่ตรงกัน / สาเหตุ", colActions: "การแก้ไข", colCautions: "ข้อควรระวัง", colStatus: "สถานะ",
          typeMatch: "จับคู่", typeDiagnosis: "วินิจฉัย", statusSolved: "แก้ไขแล้ว", statusUnsolved: "ยังไม่แก้ไข", statusCheck: "รอตรวจสอบ",
          colRank: "อันดับ", colPage: "หน้า", colSection: "หมวด", colConfidence: "ความตรงกัน (%)", colReason: "เหตุผล",
          detectedTitle: "สิ่งที่ตรวจพบจากภาพ", detectedPart: "ชิ้นส่วนที่ตรวจพบ", detectedLabels: "ป้ายที่อ่านได้", detectedSummary: "สรุป",
          colRootCause: "สาเหตุที่เป็นไปได้", colActionLabel: "การแก้ไข", colActionInstruction: "รายละเอียด", colSafetyNote: "ข้อควรระวังด้านความปลอดภัย", colDiagId: "รหัสการวินิจฉัย", colNote: "หมายเหตุ",
          colStage: "ขั้นตอน", colItem: "รายการ", colChecked: "ตรวจแล้ว", done: "เสร็จแล้ว", notDone: "ยังไม่เสร็จ", colCritical: "ความสำคัญ (CRITICAL)", colSpec: "ค่าเป้าหมาย", colPageRef: "หน้าอ้างอิง",
          colStep: "ลำดับขั้น", colStageTitle: "ชื่อขั้นตอน", colSummary: "สรุป", colKeyCheck: "จุดตรวจสำคัญ", colProgress: "ความคืบหน้า"
        },
        id: {
          exportedAt: "Diekspor pada", noData: "Tidak ada data",
          sheetDiag: "Hasil diagnosis", sheetMatch: "Pencocokan foto", sheetChecklist: "Daftar periksa", sheetFlow: "Alur pemasangan", sheetLog: "Riwayat kerja",
          titleDiag: "PartSnap — Laporan diagnosis", titleMatch: "PartSnap — Hasil pencocokan bagian dari foto", titleChecklist: "PartSnap — Daftar periksa pemasangan", titleFlow: "PartSnap — Diagram alur pemasangan", titleLog: "PartSnap — Riwayat kerja",
          colDateTime: "Tanggal & waktu", colType: "Jenis", colManual: "Manual", colEquipment: "Bagian / peralatan terdeteksi", colSymptom: "Gejala / catatan", colPageOrCause: "Halaman cocok / penyebab", colActions: "Tindakan", colCautions: "Peringatan", colStatus: "Status",
          typeMatch: "Pencocokan", typeDiagnosis: "Diagnosis", statusSolved: "Teratasi", statusUnsolved: "Belum teratasi", statusCheck: "Perlu cek",
          colRank: "Peringkat", colPage: "Halaman", colSection: "Bagian", colConfidence: "Kecocokan (%)", colReason: "Alasan",
          detectedTitle: "Terdeteksi dari foto", detectedPart: "Bagian terdeteksi", detectedLabels: "Label terbaca", detectedSummary: "Ringkasan",
          colRootCause: "Kemungkinan penyebab", colActionLabel: "Tindakan", colActionInstruction: "Instruksi", colSafetyNote: "Catatan keselamatan", colDiagId: "ID diagnosis", colNote: "Catatan",
          colStage: "Tahap", colItem: "Item", colChecked: "Diperiksa", done: "Selesai", notDone: "Belum selesai", colCritical: "Prioritas (CRITICAL)", colSpec: "Target", colPageRef: "Halaman ref.",
          colStep: "Langkah", colStageTitle: "Nama tahap", colSummary: "Ringkasan", colKeyCheck: "Pemeriksaan utama", colProgress: "Kemajuan"
        },
        ar: {
          exportedAt: "تاريخ التصدير", noData: "لا توجد سجلات",
          sheetDiag: "نتيجة التشخيص", sheetMatch: "مطابقة الصورة", sheetChecklist: "قائمة التحقق", sheetFlow: "مراحل التركيب", sheetLog: "سجل العمل",
          titleDiag: "PartSnap — تقرير التشخيص", titleMatch: "PartSnap — نتيجة مطابقة الجزء من الصورة", titleChecklist: "PartSnap — قائمة تحقق التركيب", titleFlow: "PartSnap — مخطط مراحل التركيب", titleLog: "PartSnap — سجل العمل",
          colDateTime: "التاريخ والوقت", colType: "النوع", colManual: "الدليل", colEquipment: "الجزء / الجهاز المكتشف", colSymptom: "العَرَض / ملاحظة", colPageOrCause: "الصفحة المطابقة / السبب", colActions: "الإجراءات", colCautions: "تحذيرات", colStatus: "الحالة",
          typeMatch: "مطابقة", typeDiagnosis: "تشخيص", statusSolved: "تم الحل", statusUnsolved: "لم يُحل", statusCheck: "للمراجعة",
          colRank: "الترتيب", colPage: "الصفحة", colSection: "القسم", colConfidence: "نسبة التطابق (%)", colReason: "السبب",
          detectedTitle: "المكتشف من الصورة", detectedPart: "الجزء المكتشف", detectedLabels: "التسميات المقروءة", detectedSummary: "الملخص",
          colRootCause: "السبب المحتمل", colActionLabel: "الإجراء", colActionInstruction: "التفاصيل", colSafetyNote: "ملاحظة السلامة", colDiagId: "معرّف التشخيص", colNote: "ملاحظة",
          colStage: "المرحلة", colItem: "البند", colChecked: "تم الفحص", done: "مكتمل", notDone: "غير مكتمل", colCritical: "الأهمية (CRITICAL)", colSpec: "القيمة المستهدفة", colPageRef: "الصفحة المرجعية",
          colStep: "رقم الخطوة", colStageTitle: "اسم المرحلة", colSummary: "الملخص", colKeyCheck: "الفحص الأساسي", colProgress: "التقدم"
        },
        ru: {
          exportedAt: "Экспортировано", noData: "Нет записей",
          sheetDiag: "Диагностика", sheetMatch: "Сопоставление фото", sheetChecklist: "Чек-лист", sheetFlow: "Этапы монтажа", sheetLog: "Журнал работ",
          titleDiag: "PartSnap — Отчёт о диагностике", titleMatch: "PartSnap — Результат сопоставления детали по фото", titleChecklist: "PartSnap — Чек-лист монтажа", titleFlow: "PartSnap — Схема этапов монтажа", titleLog: "PartSnap — Журнал работ",
          colDateTime: "Дата и время", colType: "Тип", colManual: "Руководство", colEquipment: "Обнаруженная деталь / оборудование", colSymptom: "Симптом / заметка", colPageOrCause: "Совпавшая страница / причина", colActions: "Действия", colCautions: "Меры предосторожности", colStatus: "Статус",
          typeMatch: "Сопоставление", typeDiagnosis: "Диагностика", statusSolved: "Решено", statusUnsolved: "Не решено", statusCheck: "Проверить",
          colRank: "Ранг", colPage: "Страница", colSection: "Раздел", colConfidence: "Совпадение (%)", colReason: "Причина",
          detectedTitle: "Распознано на фото", detectedPart: "Обнаруженная деталь", detectedLabels: "Распознанные метки", detectedSummary: "Резюме",
          colRootCause: "Вероятная причина", colActionLabel: "Действие", colActionInstruction: "Инструкция", colSafetyNote: "Меры безопасности", colDiagId: "ID диагностики", colNote: "Заметка",
          colStage: "Этап", colItem: "Пункт", colChecked: "Проверено", done: "Готово", notDone: "Не выполнено", colCritical: "Важность (CRITICAL)", colSpec: "Норма", colPageRef: "Стр. для справки",
          colStep: "Шаг", colStageTitle: "Название этапа", colSummary: "Резюме", colKeyCheck: "Ключевая проверка", colProgress: "Прогресс"
        },
        hi: {
          exportedAt: "निर्यात समय", noData: "कोई रिकॉर्ड नहीं",
          sheetDiag: "निदान परिणाम", sheetMatch: "फ़ोटो मिलान", sheetChecklist: "जाँच सूची", sheetFlow: "इंस्टॉलेशन प्रवाह", sheetLog: "कार्य इतिहास",
          titleDiag: "PartSnap — खराबी निदान रिपोर्ट", titleMatch: "PartSnap — फ़ोटो से पुर्ज़ा मिलान परिणाम", titleChecklist: "PartSnap — इंस्टॉलेशन जाँच सूची", titleFlow: "PartSnap — इंस्टॉलेशन फ़्लोचार्ट", titleLog: "PartSnap — कार्य इतिहास",
          colDateTime: "दिनांक व समय", colType: "प्रकार", colManual: "मैनुअल", colEquipment: "पहचाना गया पुर्ज़ा / उपकरण", colSymptom: "लक्षण / नोट", colPageOrCause: "मिलान पृष्ठ / कारण", colActions: "कार्रवाई", colCautions: "सावधानियाँ", colStatus: "स्थिति",
          typeMatch: "मिलान", typeDiagnosis: "निदान", statusSolved: "हल हो गया", statusUnsolved: "हल नहीं हुआ", statusCheck: "जाँचें",
          colRank: "क्रम", colPage: "पृष्ठ", colSection: "अनुभाग", colConfidence: "मिलान (%)", colReason: "कारण",
          detectedTitle: "फ़ोटो से पहचानी गई सामग्री", detectedPart: "पहचाना गया पुर्ज़ा", detectedLabels: "पढ़े गए लेबल", detectedSummary: "सारांश",
          colRootCause: "संभावित कारण", colActionLabel: "कार्रवाई", colActionInstruction: "विवरण", colSafetyNote: "सुरक्षा सूचना", colDiagId: "निदान ID", colNote: "नोट",
          colStage: "चरण", colItem: "मद", colChecked: "जाँचा गया", done: "पूर्ण", notDone: "अपूर्ण", colCritical: "प्राथमिकता (CRITICAL)", colSpec: "लक्ष्य", colPageRef: "संदर्भ पृष्ठ",
          colStep: "चरण संख्या", colStageTitle: "चरण का नाम", colSummary: "सारांश", colKeyCheck: "मुख्य जाँच", colProgress: "प्रगति"
        },
        tr: {
          exportedAt: "Dışa aktarım", noData: "Kayıt yok",
          sheetDiag: "Tanı sonucu", sheetMatch: "Fotoğraf eşleşmesi", sheetChecklist: "Kontrol listesi", sheetFlow: "Kurulum akışı", sheetLog: "İş geçmişi",
          titleDiag: "PartSnap — Arıza tanı raporu", titleMatch: "PartSnap — Fotoğraftan parça eşleştirme sonucu", titleChecklist: "PartSnap — Kurulum kontrol listesi", titleFlow: "PartSnap — Kurulum akış şeması", titleLog: "PartSnap — İş geçmişi",
          colDateTime: "Tarih & saat", colType: "Tür", colManual: "Kılavuz", colEquipment: "Algılanan parça / ekipman", colSymptom: "Belirti / not", colPageOrCause: "Eşleşen sayfa / neden", colActions: "İşlemler", colCautions: "Uyarılar", colStatus: "Durum",
          typeMatch: "Eşleşme", typeDiagnosis: "Tanı", statusSolved: "Çözüldü", statusUnsolved: "Çözülmedi", statusCheck: "Kontrol et",
          colRank: "Sıra", colPage: "Sayfa", colSection: "Bölüm", colConfidence: "Eşleşme (%)", colReason: "Neden",
          detectedTitle: "Fotoğraftan algılananlar", detectedPart: "Algılanan parça", detectedLabels: "Okunan etiketler", detectedSummary: "Özet",
          colRootCause: "Olası neden", colActionLabel: "İşlem", colActionInstruction: "Açıklama", colSafetyNote: "Güvenlik notu", colDiagId: "Tanı kimliği", colNote: "Not",
          colStage: "Aşama", colItem: "Madde", colChecked: "Kontrol edildi", done: "Tamamlandı", notDone: "Tamamlanmadı", colCritical: "Önem (CRITICAL)", colSpec: "Hedef", colPageRef: "Ref. sayfa",
          colStep: "Adım", colStageTitle: "Aşama adı", colSummary: "Özet", colKeyCheck: "Ana kontrol", colProgress: "İlerleme"
        },
        pl: {
          exportedAt: "Wyeksportowano", noData: "Brak wpisów",
          sheetDiag: "Wynik diagnozy", sheetMatch: "Dopasowanie zdjęcia", sheetChecklist: "Lista kontrolna", sheetFlow: "Przebieg montażu", sheetLog: "Historia pracy",
          titleDiag: "PartSnap — Raport diagnostyczny", titleMatch: "PartSnap — Wynik dopasowania części ze zdjęcia", titleChecklist: "PartSnap — Lista kontrolna montażu", titleFlow: "PartSnap — Schemat przebiegu montażu", titleLog: "PartSnap — Historia pracy",
          colDateTime: "Data i godzina", colType: "Typ", colManual: "Instrukcja", colEquipment: "Wykryta część / urządzenie", colSymptom: "Objaw / notatka", colPageOrCause: "Pasująca strona / przyczyna", colActions: "Działania", colCautions: "Ostrzeżenia", colStatus: "Status",
          typeMatch: "Dopasowanie", typeDiagnosis: "Diagnoza", statusSolved: "Rozwiązane", statusUnsolved: "Nierozwiązane", statusCheck: "Do sprawdzenia",
          colRank: "Ranga", colPage: "Strona", colSection: "Sekcja", colConfidence: "Zgodność (%)", colReason: "Powód",
          detectedTitle: "Wykryto na zdjęciu", detectedPart: "Wykryta część", detectedLabels: "Odczytane etykiety", detectedSummary: "Podsumowanie",
          colRootCause: "Prawdopodobna przyczyna", colActionLabel: "Działanie", colActionInstruction: "Instrukcja", colSafetyNote: "Uwaga bezpieczeństwa", colDiagId: "ID diagnozy", colNote: "Notatka",
          colStage: "Etap", colItem: "Pozycja", colChecked: "Sprawdzone", done: "Gotowe", notDone: "Nieukończone", colCritical: "Priorytet (CRITICAL)", colSpec: "Wartość docelowa", colPageRef: "Str. odniesienia",
          colStep: "Nr kroku", colStageTitle: "Nazwa etapu", colSummary: "Podsumowanie", colKeyCheck: "Kluczowe sprawdzenie", colProgress: "Postęp"
        },
        nl: {
          exportedAt: "Geëxporteerd op", noData: "Geen gegevens",
          sheetDiag: "Diagnose", sheetMatch: "Foto-overeenkomst", sheetChecklist: "Checklist", sheetFlow: "Installatieproces", sheetLog: "Werkgeschiedenis",
          titleDiag: "PartSnap — Diagnoserapport", titleMatch: "PartSnap — Foto-onderdelenovereenkomst", titleChecklist: "PartSnap — Installatiechecklist", titleFlow: "PartSnap — Stroomdiagram installatie", titleLog: "PartSnap — Werkgeschiedenis",
          colDateTime: "Datum & tijd", colType: "Type", colManual: "Handleiding", colEquipment: "Gevonden onderdeel / apparaat", colSymptom: "Symptoom / notitie", colPageOrCause: "Overeenkomende pagina / oorzaak", colActions: "Acties", colCautions: "Let op", colStatus: "Status",
          typeMatch: "Overeenkomst", typeDiagnosis: "Diagnose", statusSolved: "Opgelost", statusUnsolved: "Niet opgelost", statusCheck: "Controleren",
          colRank: "Rang", colPage: "Pagina", colSection: "Sectie", colConfidence: "Overeenkomst (%)", colReason: "Reden",
          detectedTitle: "Gedetecteerd op foto", detectedPart: "Gevonden onderdeel", detectedLabels: "Gelezen labels", detectedSummary: "Samenvatting",
          colRootCause: "Waarschijnlijke oorzaak", colActionLabel: "Actie", colActionInstruction: "Instructie", colSafetyNote: "Veiligheidsnotitie", colDiagId: "Diagnose-ID", colNote: "Notitie",
          colStage: "Stap", colItem: "Item", colChecked: "Gecontroleerd", done: "Klaar", notDone: "Niet klaar", colCritical: "Prioriteit (CRITICAL)", colSpec: "Doelwaarde", colPageRef: "Ref. pagina",
          colStep: "Stapnr.", colStageTitle: "Stapnaam", colSummary: "Samenvatting", colKeyCheck: "Kerncontrole", colProgress: "Voortgang"
        }
      };

export function xlText(lang: string, key: string, vars?: Record<string, string | number>): string {
  const dict = EXPORT_I18N[lang] || {};
  const en = EXPORT_I18N.en || {};
  const ko = EXPORT_I18N.ko || {};
  let text = dict[key];
  if (text === undefined) text = en[key];
  if (text === undefined) text = ko[key];
  if (text === undefined) text = key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m
  );
}
