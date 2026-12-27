import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export type LegalDocType = 'privacy' | 'antifraud' | 'terms';

interface LegalDocumentModalProps {
  activeDoc: LegalDocType;
  onChangeDoc: (doc: LegalDocType) => void;
  onClose: () => void;
}

const DOC_META: Record<
  LegalDocType,
  { tabLabel: string; title: string; subtitle: string; docCode: string }
> = {
  privacy: {
    tabLabel: '隱私權政策',
    title: '隱私權保護政策',
    subtitle: '個人資料蒐集、處理、利用與保護聲明',
    docCode: 'DOC-PP-2026-V1',
  },
  antifraud: {
    tabLabel: '防詐騙宣導',
    title: '防詐騙宣導與安全面交守則',
    subtitle: '無金流媒合防護機制、常見詐騙拆解與面交標準程序',
    docCode: 'DOC-AF-2026-V1',
  },
  terms: {
    tabLabel: '平台通用服務條款',
    title: '平台通用服務條款',
    subtitle: '使用者權利義務、刊登規範、違禁品限制與免責聲明',
    docCode: 'DOC-TOS-2026-V1',
  },
};

export const LegalDocumentModal: React.FC<LegalDocumentModalProps> = ({
  activeDoc,
  onChangeDoc,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeDoc]);

  const currentMeta = DOC_META[activeDoc];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white text-black border border-neutral-900 w-full max-w-3xl max-h-[90dvh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Navigation Bar (Monochrome Black & White) */}
        <div className="px-4 sm:px-6 py-3 border-b border-neutral-300 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
            {(['privacy', 'antifraud', 'terms'] as LegalDocType[]).map(
              (docKey) => {
                const isActive = activeDoc === docKey;
                return (
                  <button
                    key={docKey}
                    type="button"
                    onClick={() => onChangeDoc(docKey)}
                    className={`px-3 py-1.5 text-xs font-bold border transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-neutral-700 border-neutral-300 hover:border-black hover:text-black'
                    }`}
                  >
                    {DOC_META[docKey].tabLabel}
                  </button>
                );
              }
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-600 hover:text-black border border-transparent hover:border-neutral-300 transition-colors"
            aria-label="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable White-Paper Document Body */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-5 sm:px-10 py-7 sm:py-9 bg-white text-neutral-900 space-y-6 text-[13px] sm:text-sm leading-relaxed"
        >
          {/* Formal Document Header */}
          <header className="border-b-2 border-black pb-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-600">
              <span>拾物者（The Picker）獨立營運平台正式規範文件</span>
              <span>文件編號：{currentMeta.docCode}</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-black tracking-tight">
              {currentMeta.title}
            </h2>
            <p className="text-xs text-neutral-700">{currentMeta.subtitle}</p>
            <div className="pt-2 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-neutral-600 border-t border-neutral-200">
              <span>營運品牌：拾物者</span>
              <span>適用範圍：拾物所各校園生活圈交換站點（含大慶拾物所）</span>
              <span>生效日期：2026 年 12 月 22 日</span>
            </div>
            <p className="text-[11px] font-semibold text-black pt-1">
              ※ 獨立營運聲明：本平台由「拾物者」品牌獨立建置與營運，非任何大學校方建置、授權或背書之官方網站。
            </p>
          </header>

          {/* ================= 1. 隱私權保護政策 ================= */}
          {activeDoc === 'privacy' && (
            <div className="space-y-6">
              <p className="text-neutral-800">
                「拾物者」（以下簡稱「本平台」）高度重視每一位使用者的隱私權與個人資料保護，並遵循中華民國《個人資料保護法》及 Google API 服務使用者資料政策（Google API Services User Data Policy）之規範。當您登入、瀏覽或使用本平台所提供之二手物品媒合、漂書分享、求購及站內私訊等服務時，即表示您已詳閱並同意本政策之各項內容。
              </p>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第一條、蒐集之個人資料類別與來源
                </h3>
                <p>
                  本平台依實際提供功能之最小必要原則，蒐集以下類別之資料（法定代號參考：C001 辨識個人者、C011 個人描述、C051 學校紀錄、C093 財務交易以外之物品交換紀錄）：
                </p>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">Google 單一登入驗證資訊：</strong>
                    透過 Google OAuth 驗證取得您帳號之電子郵件信箱（Email）與帳號基本名稱。本平台不會要求存取、讀取或修改您的 Google 雲端硬碟檔案、Gmail 郵件內容、通訊錄或行事曆。
                  </li>
                  <li>
                    <strong className="text-black">基本身分與個人檔案設定：</strong>
                    首次登入時由您主動選擇並填寫之身分別（在校學生或校外人士）、就讀系所與年級（學生身分別適用）、公開顯示暱稱與面交地點偏好。
                  </li>
                  <li>
                    <strong className="text-black">商品刊登、求購與互動資料：</strong>
                    包括您主動上傳之二手商品文字描述、價格、新舊程度、有效期限註記、教科書科目／版次／ISBN 條碼資訊、商品照片（單筆最多 8 張）、求購專區貼文、公開問與答（Q&amp;A）留言及收藏追蹤清單。
                  </li>
                  <li>
                    <strong className="text-black">站內私訊與細節圖片：</strong>
                    您與交易對象於站內即時私訊視窗中傳送之文字對話紀錄及補傳之商品細節照片。
                  </li>
                  <li>
                    <strong className="text-black">關鍵字訂閱與通知紀錄：</strong>
                    您於「個人中心」主動設定之訂閱關鍵字及系統據此寄發之通知信箱紀錄。
                  </li>
                  <li>
                    <strong className="text-black">信用積分與爭議檢舉紀錄：</strong>
                    會員互給之 1 至 5 分信用積分、評語、評價圖片、誠信徽章狀態，以及檢舉案件內容與惡意評論／守時爭議通報紀錄。
                  </li>
                  <li>
                    <strong className="text-black">不蒐集金融支付資料：</strong>
                    本平台採「純資訊媒合・無金流」架構，絕不蒐集或儲存您的信用卡號、銀行帳號、網路銀行密碼或身分證字號。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第二條、個人資料之蒐集目的與利用方式
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">帳號識別與單一身分控管：</strong>
                    確保每一 Google 帳號對應單一平台身分，維護交易誠信並防範惡意免洗帳號與重複違規行為。
                  </li>
                  <li>
                    <strong className="text-black">二手循環媒合與交易溝通：</strong>
                    提供商品展示、分類篩選、求購媒合、公開問答、站內私訊、商品狀態切換（上架中／已售出／已下架）及歷史互評顯示。
                  </li>
                  <li>
                    <strong className="text-black">主動訂閱通知服務：</strong>
                    當新上架商品符合您設定之「關鍵字訂閱」或有賣家回應您的「求購需求」時，產生對應通知紀錄並發送至您的註冊信箱。
                  </li>
                  <li>
                    <strong className="text-black">安全防護、防詐偵測與違規查處：</strong>
                    系統針對站內私訊執行自動化外部連結與高風險詐騙字眼比對提醒，並供管理員審核檢舉案件、強制下架違規商品或對違規帳號執行警告／停權處分。
                  </li>
                  <li>
                    <strong className="text-black">去識別化減廢減碳成效統計（ESG 永續核算）：</strong>
                    本平台管理系統得就「已成交二手物品之去識別化商品資訊（僅包含商品名稱、商品描述、商品照片、所屬站點與成交日期，絕不包含買賣雙方姓名、信箱或任何私訊內容）」，結合靜態生命週期排放係數（LCA）及影像／文字材質重量拆解工具，彙總估算整體廢棄物減量、減碳量與虛擬水節省效益，作為公益永續成果報告使用。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第三條、資訊公開範圍與隱私邊界
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">公開顯示於站內頁面之資訊：</strong>
                    顯示暱稱、身分別／系所年級標籤、誠信徽章、信用積分與歷史評語、公開問與答留言、刊登中與已售出商品清單、求購貼文及帳號警告狀態（若曾遭處分）。
                  </li>
                  <li>
                    <strong className="text-black">非公開資訊：</strong>
                    站內私訊內容僅供該筆對話之買賣雙方檢視；檢舉人資訊與違規調查細節僅供平台管理人員審核處理。
                  </li>
                  <li>
                    <strong className="text-black">上傳圖片之隱私提醒：</strong>
                    您上傳之商品照片與私訊細節圖將儲存於雲端圖片空間以供快速顯示；請務必避免於照片中拍到身分證件、學生證條碼、銀行帳戶、門牌號碼或他人肖像。
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第四條、第三方基礎設施服務與資料共享原則
                </h3>
                <p>
                  本平台絕不販售、出租或無故提供您的個人資料予任何廣告商或無關第三方。僅於維持網站運作之必要範圍內，委由下列具國際資安合規標準之雲端基礎設施服務商處理或託管：
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">Google LLC（Google OAuth）：</strong>
                    提供帳號單一登入身分驗證。
                  </li>
                  <li>
                    <strong className="text-black">Supabase Inc.（雲端資料庫、驗證與圖片儲存空間）：</strong>
                    提供資料庫即時同步、驗證狀態管理與圖片檔案儲存服務。
                  </li>
                  <li>
                    <strong className="text-black">Vercel Inc.（網站託管與無伺服器運算）：</strong>
                    提供網站前端部署與安全傳輸服務。
                  </li>
                  <li>
                    <strong className="text-black">法定配合義務：</strong>
                    除上述情形外，僅於中華民國法令明文規定、法院裁判或司法警察機關依法定程序正式函調（例如偵辦詐欺或刑事案件）時，始配合提供必要資料。
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第五條、資料保存期間、安全維護與本機儲存技術
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">保存期間：</strong>
                    於您帳號存續期間及達成前述蒐集目的之必要期間內保存；若涉及交易爭議、檢舉紀錄或依法應保存事項，將保存至處理完結或法定期間屆滿為止。
                  </li>
                  <li>
                    <strong className="text-black">安全維護：</strong>
                    全站採用 HTTPS/TLS 加密傳輸與資料庫存取權限控管，防止資料遭未經授權之存取、竄改或外洩。
                  </li>
                  <li>
                    <strong className="text-black">瀏覽器本機儲存（LocalStorage）：</strong>
                    本平台使用瀏覽器本機儲存空間記憶您的登入工作階段與介面操作偏好，不植入第三方跨站追蹤廣告 Cookie；您可隨時於瀏覽器設定中清除本機資料。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第六條、您依《個人資料保護法》第 3 條得行使之權利
                </h3>
                <p>就本平台保有之您的個人資料，您得隨時行使下列權利：</p>
                <ul className="list-disc pl-5 space-y-1 text-neutral-800">
                  <li>查詢或請求閱覽、請求製給複製本。</li>
                  <li>請求補充或更正（您亦可隨時直接於站內「個人中心 → 個人設定」修改顯示暱稱與系所資訊）。</li>
                  <li>請求停止蒐集、處理或利用，及請求刪除帳號與相關個人資料（惟已完成交易之去識別化統計及依法應留存之違規紀錄不在此限）。</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第七條、未成年人保護與政策修訂
                </h3>
                <p className="text-neutral-800">
                  未滿 18 歲之使用者應於法定代理人閱讀、瞭解並同意本政策內容後，始得註冊使用本平台。本平台得因應法令修正或功能調整隨時修訂本政策，修訂後將公告於本頁面並自公告日起生效。
                </p>
              </section>
            </div>
          )}

          {/* ================= 2. 防詐騙宣導與安全面交守則 ================= */}
          {activeDoc === 'antifraud' && (
            <div className="space-y-6">
              <p className="text-neutral-800">
                本平台（由「拾物者」獨立營運）採「<strong className="text-black">純資訊媒合、無線上金流、校園生活圈當面交貨</strong>」之運作模式。為保障每一位買賣雙方之人身與財產安全，特制定本防詐騙宣導與面交守則，請於每次私訊洽談與面交前務必逐項核對。
              </p>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第一條、本平台「三不原則」防詐核心聲明
                </h3>
                <div className="border border-neutral-900 p-4 space-y-2 bg-neutral-50">
                  <ol className="list-decimal pl-5 space-y-1.5 text-neutral-900">
                    <li>
                      <strong className="text-black">不提供任何金流代收或線上刷卡：</strong>
                      本平台無內建支付系統、不代收款項、不提供第三方託管或宅急便貨到付款服務。
                    </li>
                    <li>
                      <strong className="text-black">不會要求簽署外部金流協議或實名認證：</strong>
                      凡宣稱「系統顯示賣家未簽署金流協議／未開通賣貨便實名認證／帳戶遭凍結需掃 QR Code 找客服解凍」者，百分之百為詐騙話術。
                    </li>
                    <li>
                      <strong className="text-black">不要求操作 ATM、網銀或購買點數卡：</strong>
                      平台管理人員絕不會透過私訊、LINE 或電話要求您進行匯款驗證或購買任何遊戲點數卡。
                    </li>
                  </ol>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第二條、校園二手交易五大高發詐騙手法警示
                </h3>
                <ol className="list-decimal pl-5 space-y-2 text-neutral-800">
                  <li>
                    <strong className="text-black">假冒物流平台「實名認證／金流凍結」釣魚連結：</strong>
                    詐騙集團假扮買家聲稱「已透過賣貨便、好賣＋或黑貓下單」，並傳送偽造截圖與假客服連結，誘導賣家輸入銀行帳號、信用卡號或操作網銀轉帳。
                  </li>
                  <li>
                    <strong className="text-black">誘導脫離站內私訊並要求預付訂金：</strong>
                    以「很多人在問、先匯款或買點數卡才幫你保留」、「改加 LINE 比較方便」為由，要求脫離平台私訊並提前轉帳，收款後立即封鎖消失。
                  </li>
                  <li>
                    <strong className="text-black">異常低價高單價 3C、聽診器與票券詐騙：</strong>
                    以遠低於市場行情兜售平板、筆電、耳機、臨床聽診器或熱門演唱會門票，並以「人在外縣市不方便面交，只能先匯款寄出」推託，實為假貨、空箱或無貨詐騙。
                  </li>
                  <li>
                    <strong className="text-black">黃牛加價轉售與假代購陷阱：</strong>
                    違法加價轉售藝文或演唱會票券，或收取代購費後不出貨。請注意任何高於票面原價之票券均違反平台規範與相關法令。
                  </li>
                  <li>
                    <strong className="text-black">假借面交現場臨時惡意殺價或掉包：</strong>
                    約定面交後於現場以各種理由大幅壓低已議定價格，或交付與商品照片不符之瑕疵品、盜版影印書籍。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第三條、本平台內建安全防護機制
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">私訊外部連結與高風險字眼自動攔截提醒：</strong>
                    系統於站內私訊自動偵測外部網址（如 http/https、常見網域）及高風險字眼（如點數卡、賣貨便、實名認證、帳戶凍結、托運單、金流驗證、加賴等），立即顯示安全攔截警告，請切勿點擊任何可疑連結。
                  </li>
                  <li>
                    <strong className="text-black">私訊頂部鎖定商品資訊對照：</strong>
                    站內私訊視窗頂部固定呈現該筆相談商品之圖片、名稱與售價，避免雙方對價格或品項產生誤認。
                  </li>
                  <li>
                    <strong className="text-black">賣家信用檔案與守時警告標示：</strong>
                    交易前請點擊對方個人頁面查閱信用積分、過往評語與成交紀錄，並留意系統是否標示「警告中／曾有未守時紀錄」。
                  </li>
                  <li>
                    <strong className="text-black">全站一鍵檢舉與即時強制下架：</strong>
                    商品詳情頁、站內私訊視窗及互評視窗均設有檢舉入口，接獲通報後管理員可即時強制下架違規商品並將惡意帳號停權。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第四條、安全面交標準作業程序（SOP）
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">選擇公開、明亮且具監視器之面交地點：</strong>
                    一律建議於日間人潮較多之校園周邊公開場域面交（例如教學大樓一樓大廳、郵局前廣場、圖書館門口、學餐出入口或捷運站出口），切勿單獨進入私人租屋處、宿舍房間內部、地下室或偏僻巷弄。
                  </li>
                  <li>
                    <strong className="text-black">高單價或夜間面交務必結伴同行：</strong>
                    交易平板、筆電、家電或夜間面交時，建議請同學陪同前往，並事前告知親友面交時間與地點。
                  </li>
                  <li>
                    <strong className="text-black">當場逐項驗貨後再交付現金：</strong>
                    <ul className="list-disc pl-5 mt-1 space-y-1">
                      <li>
                        <strong>3C 與小家電：</strong>現場開機測試螢幕觸控、充電接口、連網、按鍵與配件功能，並確認已登出原持有者之 Apple ID / Google 帳號且無鎖機情形。
                      </li>
                      <li>
                        <strong>教科書與書籍：</strong>當場核對書名、版次、出版年份、是否為正版印刷，以及書頁破損與筆記畫記程度是否與描述一致。
                      </li>
                      <li>
                        <strong>具效期之日用耗材與票券：</strong>現場核對外包裝有效期限是否與標示相符且未逾期；票券類應確認場次、座位與使用限制。
                      </li>
                    </ul>
                  </li>
                  <li>
                    <strong className="text-black">全程留存站內私訊紀錄：</strong>
                    議價結果、面交時間地點與商品現況確認請一律保留於站內私訊對話，以便發生爭議時作為檢舉與舉證依據。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第五條、遇疑似詐騙或交易糾紛之緊急處置
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>立即中斷對話並停止任何匯款、掃碼或點數卡購買動作。</li>
                  <li>完整截圖保存對方帳號資訊、商品頁面與站內私訊對話紀錄。</li>
                  <li>點擊站內「一鍵檢舉」通報平台管理後台，協助凍結該違規帳號以免他人受害。</li>
                  <li>
                    若已產生財物損失或高度疑似詐騙，請立即撥打{' '}
                    <strong className="text-black">
                      內政部警政署 165 反詐騙諮詢專線
                    </strong>{' '}
                    或 <strong className="text-black">110 報案專線</strong>{' '}
                    尋求警方協助。
                  </li>
                </ol>
              </section>
            </div>
          )}

          {/* ================= 3. 平台通用服務條款 ================= */}
          {activeDoc === 'terms' && (
            <div className="space-y-6">
              <p className="text-neutral-800">
                歡迎使用由「拾物者」品牌獨立營運之校園生活圈二手物品交換平台（以下簡稱「本平台」）。為維護所有使用者之權益與良好循環交易秩序，請您於註冊及使用本平台前，詳細閱讀以下通用服務條款。當您完成登入或開始使用本平台任一功能時，即視為您已充分審閱、瞭解並同意遵守本條款及《隱私權保護政策》、《防詐騙宣導與安全面交守則》之全部約定。
              </p>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第一條、平台性質與獨立營運聲明
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    本平台係由「拾物者」品牌獨立建置、維護與營運之二手物品循環媒合平台，致力於推動校園生活圈減廢與資源再利用。
                  </li>
                  <li>
                    本平台站點所標示之地名、校園生活圈或推薦面交地點，僅係客觀描述服務地理範圍與交易便利性；本平台與各該大學校方並無隸屬、授權、合作營運或官方背書關係。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第二條、帳號註冊、單一身分與管理義務
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    本平台採用 Google 帳號單一登入驗證，每一 Google 帳號僅能對應並使用單一平台身分，不得註冊多重帳號規避停權、惡意洗評或干擾平台運作。
                  </li>
                  <li>
                    首次登入時，使用者須依自身真實情形選擇身分別（在校學生須如實填寫系所與年級；非在校學生請選擇校外人士），並設定公開顯示暱稱。
                  </li>
                  <li>
                    使用者應妥善保管自身 Google 帳號安全，不得出借、轉讓、出租或提供第三人使用；透過該帳號所為之一切刊登、留言、私訊與評價行為，均由該帳號註冊本人負完全責任。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第三條、無金流媒合定位與交易免責條款
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    本平台僅提供二手物品資訊刊登、分類瀏覽、求購專區、公開問與答、站內私訊、關鍵字訂閱通知及信用互評等資訊媒合工具，並不作為任何交易之買方、賣方或代理人。
                  </li>
                  <li>
                    本平台<strong className="text-black">完全不經手、不代收亦不擔保任何金流價金與物流運送</strong>。商品買賣或贈與契約係直接成立於買賣雙方之間，舉凡品質瑕疵、真偽查驗、價格議定、交付方式、退換貨協商或衍生糾紛，均由交易雙方自行協商解決並承擔法律責任，本平台不負瑕疵擔保或損害賠償之責。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第四條、嚴格禁止販售項目與商品刊登規範
                </h3>
                <p className="font-semibold text-black">
                  一、本平台嚴格禁止刊登、販售或贈與下列違禁與高風險物品（一經發現或檢舉查實，無須預告即強制下架並處分帳號）：
                </p>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">禁止販售食品與彩妝保養品：</strong>
                    基於食品安全、衛生保存條件難以查驗及皮膚過敏風險，本平台全面禁止刊登販售任何食品、飲品、團購拆售零食、保健食品、彩妝品及保養品。
                  </li>
                  <li>
                    <strong className="text-black">藥品與受管制醫療器材：</strong>
                    處方藥、成藥、指示藥、隱形眼鏡（含日拋／月拋／彩拋）、隱形眼鏡保養液、體溫計及其他依《藥事法》、《醫療器材管理法》不得於網路無照販售之物品。
                  </li>
                  <li>
                    <strong className="text-black">菸酒與法令管制物品：</strong>
                    紙菸、電子煙、加熱菸及相關載具菸彈、各類酒精飲料、管制刀械、爆裂物、毒品及其他中華民國法令禁止流通之物品。
                  </li>
                  <li>
                    <strong className="text-black">侵權商品與盜版影印書籍：</strong>
                    未經授權之整本影印教科書、盜版掃描 PDF 電子檔、仿冒商標假貨及侵害他人著作權、專利權或商標權之物品。
                  </li>
                  <li>
                    <strong className="text-black">黃牛加價票券：</strong>
                    任何高於票面原價加價轉售或收取高額代購費之演唱會、藝文展覽、電影、運動賽事或交通票券。
                  </li>
                  <li>
                    <strong className="text-black">違規商業廣告與詐欺內容：</strong>
                    非個人閒置二手物品之營利批發推銷、多層次傳銷、博弈、徵才廣告，或夾帶不明外部連結進行釣魚導流之貼文。
                  </li>
                </ol>

                <p className="font-semibold text-black pt-2">
                  二、商品刊登真實義務與有效期限標示規定：
                </p>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">如物品有有效期限請務必註明：</strong>
                    除上述禁止販售品項外，凡屬具保存期限或使用期限之生活耗材、清潔用品、文具膠帶、活動票券或禮券等，賣家刊登時均應於欄位或描述中如實註明有效期限，並禁止刊登已逾期失效之物品。
                  </li>
                  <li>
                    <strong className="text-black">資訊如實揭露：</strong>
                    賣家應如實填寫商品名稱、預售價、原價（選填）、是否接受議價、新舊程度、數量、面交地點偏好及教科書科目／版次／ISBN（若有）；上傳圖片（最多 8 張）須清楚反映物品實際現況與瑕疵處，嚴禁盜用他人圖片或刊登誤導資訊。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第五條、交易狀態管理、守時誠信與雙方互評規範
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    <strong className="text-black">狀態即時維護：</strong>
                    賣家應依實際進度即時更新商品狀態（「上架中」→ 完成交貨後切換為「已售出」→ 取消出售則切換為「已下架」）。
                  </li>
                  <li>
                    <strong className="text-black">守時履約義務：</strong>
                    買賣雙方於站內私訊約定面交時間與地點後應誠信赴約；如遇突發狀況無法準時抵達，應儘早透過私訊通知對方改期或取消。無故爽約（放鳥）、臨時惡意大幅殺價或物品實況與描述重大不符者，對方得提出爭議檢舉。
                  </li>
                  <li>
                    <strong className="text-black">客觀信用積分評價規範：</strong>
                    登入會員可針對其他帳號給予 1 至 5 分信用積分並撰寫文字評語（每個帳號對同一帳號限評一次）。評價內容應客觀具體，嚴禁公然侮辱、誹謗、揭露對方真實個資或惡意洗負評；遭檢舉查證屬實者，管理員得移除評論並對帳號處分。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第六條、求購專區、免費漂書與公益物資規範
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    買家於「求購專區」發布徵求二手書或物品需求時，應設定合理之截止日期，並於順利徵得後主動標記為「已徵得」，避免造成後續回應者困擾。
                  </li>
                  <li>
                    凡標示為免費贈與（$0）、社團漂書或公益物資分享之品項，領取者應本於資源共享與自用精神珍惜使用，嚴禁免費領取後隨即於本站或他站高價轉售牟利。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第七條、違規檢舉審核與帳號處分機制
                </h3>
                <p>
                  使用者如發現違反本條款之商品、留言或私訊行為，得隨時透過站內「一鍵檢舉」功能通報管理後台。經管理人員查證屬實，本平台得視情節輕重不經事先通知逕行採取以下一種或數種處置，且無須負任何賠償責任：
                </p>
                <ol className="list-decimal pl-5 space-y-1 text-neutral-800">
                  <li>強制下架違規商品，或移除不當公開留言、求購貼文及惡意評價。</li>
                  <li>將違規帳號狀態設為「警告中」，並於個人檔案及商品詳情處顯示警示紀錄。</li>
                  <li>對於情節重大、涉及詐騙、販售違禁品或屢犯不改者，將帳號設為「已停權」，終止全部或部分平台使用權限。</li>
                  <li>如涉犯詐欺、侵權、藥事法或其他刑事不法行為，本平台將依法保留紀錄並全力配合司法檢警機關調查。</li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第八條、智慧財產權歸屬與必要授權
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    本平台之介面設計、程式架構、商標標誌、文字排版及統計計算模型之智慧財產權均歸「拾物者」或其合法權利人所有，未經書面同意不得擅自重製、爬蟲擷取或作為商業利用。
                  </li>
                  <li>
                    使用者上傳之商品照片與文字，其著作權仍歸原創作者所有；惟您於刊登期間無償授權本平台得於站內展示、備份、推廣循環理念，並就去識別化之商品資訊進行減廢減碳（ESG）統計分析。您須擔保所上傳內容無侵害任何第三人之智慧財產權或肖像權。
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第九條、服務變更、暫停與免責聲明
                </h3>
                <p className="text-neutral-800">
                  本平台將盡合理商業努力維持系統正常運作，惟遇系統例行維護、功能升級、電信網路中斷、雲端服務商異常、天災或其他不可抗力因素致服務暫時中斷、資料延遲或遺失時，本平台不負任何損害賠償責任；並保留隨時調整、暫停或終止全部或部分免費服務內容之權利。
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-serif text-base font-bold text-black border-b border-neutral-300 pb-1">
                  第十條、條款修訂、準據法與管轄法院
                </h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-800">
                  <li>
                    本平台保留隨時修訂本條款之權利，修訂後內容將公告於本平台頁面，自公告日起生效；若您於修訂後繼續使用本平台，即視為同意接受修訂後之條款。
                  </li>
                  <li>
                    本條款之解釋與適用，悉依中華民國法律為準據法。凡因使用本平台所生之一切爭議，雙方同意先本於誠信原則協商解決；如協商不成而涉訟時，除法律另有專屬管轄規定外，合意以臺灣臺中地方法院為第一審管轄法院。
                  </li>
                </ol>
              </section>
            </div>
          )}

          {/* Formal Document Footer */}
          <footer className="pt-4 border-t border-neutral-300 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600">
            <span>營運單位：拾物者（The Picker）｜獨立營運非各大學官方網站</span>
            <span className="font-mono">最後更新：2026-12-22</span>
          </footer>
        </div>

        {/* Bottom Action Strip */}
        <div className="px-5 sm:px-8 py-3 border-t border-neutral-300 bg-neutral-50 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-neutral-600 hidden sm:inline">
            可於上方頁籤切換查閱《隱私權政策》、《防詐騙宣導》與《平台通用服務條款》
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-5 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-bold transition-colors"
          >
            我已詳閱並關閉
          </button>
        </div>
      </div>
    </div>
  );
};

