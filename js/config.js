/*
 * 公司可自行修改的設定
 * ------------------------------------------------------------
 * 修改後請一併更新 sw.js 最上方的 VERSION（或執行 tools/bump-version.py），
 * 員工手機下次連網開啟時就會收到「有新版本」提示。
 */
window.SAFETY_CONFIG = {
  appName: '安全衛生工作守則',
  shortName: '安衛守則',

  /* 緊急頁上方的一鍵撥號按鈕（依序顯示）。
   * tone 可用：red（紅）、blue（藍）、green（綠）。number 只能有數字、+、-、#。 */
  emergencyContacts: [
    { label: '消防・救護', number: '119', tone: 'red', note: '火災、受傷、急救' },
    { label: '警察報案', number: '110', tone: 'blue', note: '車禍、搶劫、可疑物' },
    { label: '公司總機', number: '02-2959-9611', tone: 'green', note: '總公司' }
    /* 範例：取消下一行的註解並填入電話，即可為全體員工加入調度專線
    ,{ label: '值班調度', number: '0X-XXXX-XXXX', tone: 'green', note: '運輸事故先通報' } */
  ],

  /* 「我的」頁面中的其他聯絡管道（來源：守則第一章第十一節） */
  otherContacts: [
    { label: '職場暴力申訴專線', number: '0800-051-566' },
    { label: '申訴專用傳真', number: '02-2959-9411', fax: true },
    { label: '申訴電子信箱', email: 'hq@slc.com.tw' }
  ]
};
