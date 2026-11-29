/**
 * Digital KhataBook - Smart Digital Bahi Khata
 * Fully Responsive, Passcode Protected, Instant WhatsApp Sharing & PWA Ready
 */

// ==========================================
// 1. DATA STATE & DEFAULT VALUES
// ==========================================

const DEFAULT_SETTINGS = {
  shopName: "Mera Karobar",
  shopPhone: "9876543210",
  shopAddress: "Main Market",
  upiId: "shop@upi",
  pin: "1234",
  requirePinOnEntry: true,
  lang: "hi", // 'hi' or 'en'
  defaultPartyInterestRate: 1.0, // 1% per month
  defaultBankOdRate: 13.0 // 13% per year
};

// Initial sample parties if empty
const SAMPLE_PARTIES = [
  { id: "p_1", name: "Ramesh Sharma", phone: "9876543210", type: "customer", interestRate: 1.0, createdAt: new Date().toISOString() },
  { id: "p_2", name: "Dear Husband", phone: "9811223344", type: "customer", interestRate: 3.0, createdAt: new Date().toISOString() },
  { id: "p_3", name: "Sunil General Store", phone: "9988776655", type: "supplier", interestRate: 1.5, createdAt: new Date().toISOString() }
];

const SAMPLE_TRANSACTIONS = [
  { id: "t_1", partyId: "p_1", type: "gave", amount: 10000, remark: "Karobar udhaar", date: "2026-10-10", mode: "Bank OD", createdAt: new Date().toISOString() },
  { id: "t_2", partyId: "p_1", type: "got", amount: 2000, remark: "GPay se jama", date: "2026-11-10", mode: "UPI / Online", createdAt: new Date().toISOString() },
  { id: "t_3", partyId: "p_2", type: "gave", amount: 100, remark: "Udhaar payment", date: "2026-10-10", mode: "Bank OD", createdAt: new Date().toISOString() },
  { id: "t_4", partyId: "p_3", type: "got", amount: 4200, remark: "Wholesale stock delivery", date: "2026-10-15", mode: "Udhaar", createdAt: new Date().toISOString() }
];

let state = {
  settings: JSON.parse(localStorage.getItem('kb_settings')) || DEFAULT_SETTINGS,
  parties: JSON.parse(localStorage.getItem('kb_parties')) || SAMPLE_PARTIES,
  transactions: JSON.parse(localStorage.getItem('kb_transactions')) || SAMPLE_TRANSACTIONS,
  cashbook: JSON.parse(localStorage.getItem('kb_cashbook')) || [],
  currentPartyId: null,
  activeTab: 'parties', // 'parties', 'suppliers', 'byaj', 'cashbook', 'reports', 'settings'
  currentFilter: 'all', // 'all', 'get', 'give', 'settled'
  partyTypeSelection: 'customer',
  pinBuffer: '',
  pinCallback: null,
  activeSlipTx: null,
  byajCalculationDate: new Date().toISOString().split('T')[0],
  byajActivePartyId: null,
  byajPartyRateOverride: null,
  byajOdRateOverride: null
};

// ==========================================
// FIREBASE CONFIGURATION & CLOUD DATABASE
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyBM8JW4zyrnUTDhKa3FGF6sVyurTNc6dRY",
  authDomain: "byajkhata-815bc.firebaseapp.com",
  projectId: "byajkhata-815bc",
  storageBucket: "byajkhata-815bc.firebasestorage.app",
  messagingSenderId: "9847910691",
  appId: "1:9847910691:web:7ad33287b8360efb435c96"
};

let firebaseDb = null;
let cloudSyncActive = false;
let isInitialCloudLoad = true;

function initFirebase() {
  try {
    if (typeof firebase !== 'undefined') {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      firebaseDb = firebase.firestore();
      setupRealtimeCloudListener();
      updateCloudStatus(true, "Cloud Connected & Live");
    } else {
      console.warn("Firebase SDK not loaded, working in Local Storage mode");
      updateCloudStatus(false, "Offline / Local Mode");
    }
  } catch (err) {
    console.error("Firebase init error:", err);
    updateCloudStatus(false, "Local Mode (" + err.message + ")");
  }
}

function setupRealtimeCloudListener() {
  if (!firebaseDb) return;

  firebaseDb.collection("byajkhata_data").doc("main_store")
    .onSnapshot((doc) => {
      if (doc && doc.exists) {
        const data = doc.data();
        let hasChanges = false;

        if (data.parties && Array.isArray(data.parties)) {
          if (JSON.stringify(state.parties) !== JSON.stringify(data.parties)) {
            state.parties = data.parties;
            hasChanges = true;
          }
        }
        if (data.transactions && Array.isArray(data.transactions)) {
          if (JSON.stringify(state.transactions) !== JSON.stringify(data.transactions)) {
            state.transactions = data.transactions;
            hasChanges = true;
          }
        }
        if (data.cashbook && Array.isArray(data.cashbook)) {
          if (JSON.stringify(state.cashbook) !== JSON.stringify(data.cashbook)) {
            state.cashbook = data.cashbook;
            hasChanges = true;
          }
        }
        if (data.settings && typeof data.settings === 'object') {
          state.settings = { ...state.settings, ...data.settings };
          hasChanges = true;
        }

        if (hasChanges || isInitialCloudLoad) {
          isInitialCloudLoad = false;
          // Cache to localStorage
          localStorage.setItem('kb_parties', JSON.stringify(state.parties));
          localStorage.setItem('kb_transactions', JSON.stringify(state.transactions));
          localStorage.setItem('kb_cashbook', JSON.stringify(state.cashbook));
          localStorage.setItem('kb_settings', JSON.stringify(state.settings));

          renderApp();
          if (state.activeTab === 'byaj') {
            renderByajView();
          }
        }

        cloudSyncActive = true;
        updateCloudStatus(true, "Cloud Connected & Synced");
      } else {
        // Document does not exist yet on Firebase, push current state
        syncStateToFirebase();
      }
    }, (error) => {
      console.warn("Firestore listener error (check rules if in test mode):", error);
      cloudSyncActive = false;
      updateCloudStatus(false, "Local Mode (Firestore Rules pending)");
    });
}

function syncStateToFirebase() {
  if (!firebaseDb) return;

  updateCloudStatus(true, "Syncing to Cloud...", true);

  const payload = {
    parties: state.parties,
    transactions: state.transactions,
    cashbook: state.cashbook,
    settings: state.settings,
    updatedAt: new Date().toISOString()
  };

  firebaseDb.collection("byajkhata_data").doc("main_store").set(payload, { merge: true })
    .then(() => {
      cloudSyncActive = true;
      updateCloudStatus(true, "Cloud Connected & Synced");
    })
    .catch((err) => {
      console.warn("Firebase sync error:", err);
      updateCloudStatus(false, "Local Mode (Check Firestore Rules)");
    });
}

function updateCloudStatus(isOnline, statusMessage, isSyncing = false) {
  const statusBadge = document.getElementById('firebase-cloud-status');
  const statusText = document.getElementById('cloud-status-text');
  const settingBadge = document.getElementById('setting-cloud-badge');
  const settingText = document.getElementById('setting-cloud-status-text');

  if (statusText) {
    statusText.textContent = isSyncing ? "Syncing..." : (isOnline ? "Cloud Sync" : "Local Mode");
  }

  if (statusBadge) {
    if (isSyncing) {
      statusBadge.className = "cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold";
    } else if (isOnline) {
      statusBadge.className = "cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold";
    } else {
      statusBadge.className = "cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 text-xs font-semibold";
    }
  }

  if (settingBadge) {
    settingBadge.textContent = isOnline ? "Active" : "Local Mode";
    settingBadge.className = isOnline 
      ? "px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-slate-950 uppercase"
      : "px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-500 text-white uppercase";
  }

  if (settingText) {
    settingText.textContent = statusMessage;
    settingText.className = isOnline ? "font-bold text-emerald-400" : "font-bold text-slate-400";
  }
}

function manualSyncToCloud() {
  showToast("Syncing with Firebase Cloud...");
  syncStateToFirebase();
}

// Save to LocalStorage and Firebase
function persistState() {
  localStorage.setItem('kb_settings', JSON.stringify(state.settings));
  localStorage.setItem('kb_parties', JSON.stringify(state.parties));
  localStorage.setItem('kb_transactions', JSON.stringify(state.transactions));
  localStorage.setItem('kb_cashbook', JSON.stringify(state.cashbook));

  // Sync to Cloud
  syncStateToFirebase();
}

// ==========================================
// 2. MULTI-LANGUAGE TRANSLATION DICTIONARY
// ==========================================
const i18n = {
  hi: {
    parties: "Parties (Grahak)",
    suppliers: "Suppliers (Dealer)",
    cashbook: "Daily Cashbook",
    reports: "Reports & Hisab",
    settings: "Security & Settings",
    quickSummary: "Karobar Sthiti",
    toCollect: "Lene Hain:",
    toPay: "Dene Hain:",
    pinActive: "PIN Surakshit",
    addCustomer: "Naya Grahak",
    addCustomerBtn: "+ Naya Grahak Jodein",
    youWillGet: "Aapko Lene Hain",
    youWillGive: "Aapko Dene Hain",
    selectPartyHeading: "Kisi Grahak Ko Chunein",
    selectPartyDesc: "Baayein taraf se kisi grahak par click karein unka pura hisab dekhne, naya transaction likhne ya slip share karne ke liye.",
    netBalance: "Net Balance (Pura Hisab):",
    youGaveBtn: "AAPNE DIYE ₹",
    youGotBtn: "AAPKO MILE ₹",
    dailyCashbookTitle: "Daily Cashbook (Rojnamcha)",
    cashbookSubtitle: "Dukaan ka dainik nagad aana-jaana (Cash In & Out) track karein",
    addCashEntry: "+ Cash Entry",
    todayCashIn: "Aaj Ka Total Cash IN",
    todayCashOut: "Aaj Ka Total Cash OUT",
    netCashBalance: "Net Cash in Hand",
    reportsTitle: "Vyapar Reports & Analysis",
    reportsSubtitle: "Aapke karobar ka pura chittha aur hisab-kitab",
    totalCustomers: "Kul Grahak",
    totalUdhaarMarket: "Market Mein Udhaar",
    totalDealersUdhaar: "Dealers Ko Dena",
    totalTransactions: "Kul Entries",
    downloadStatementTitle: "Download Master Statements",
    backupTitle: "Khata Data Backup & Restore",
    backupDesc: "Apna hisab kabhi na khoyen. 1-Click backup download karein.",
    exportBackupBtn: "Backup Download (JSON)",
    restoreBackupBtn: "Purana Backup Load Karein",
    settingsTitle: "Security, Passcode & Business Settings",
    settingsSubtitle: "Khata security, UPI payment setup aur vyapar profile",
    passcodeSecurityTitle: "Passcode / PIN Security",
    passcodeSecurityDesc: "Har entry save, edit ya delete karne se pehle 4-digit PIN maange",
    currentPinStatus: "Current PIN:",
    changePinBtn: "PIN Badlein",
    upiSettingsTitle: "Apna UPI ID Setup Karein",
    upiSettingsDesc: "Grahak ke liye automatic payment QR code generate karne ke liye",
    businessProfileTitle: "Business Profile (Dukaan Ki Jankari)",
    businessProfileDesc: "Ye jankari WhatsApp slip aur PDF bill par dikhegi",
    shopNameLabel: "Dukaan / Business Ka Naam",
    shopPhoneLabel: "Phone Number",
    shopAddressLabel: "Pata / Address (Optional)",
    addPartyModalTitle: "Naya Grahak Jodein",
    addPartyModalDesc: "Grahak ya dealer ka naam aur phone likhein",
    nameLabel: "Pura Naam *",
    phoneLabel: "Mobile / WhatsApp Number",
    openingBalLabel: "Opening Balance (Purana Baaki Hisab)",
    saveCustomerBtn: "Grahak Save Karein",
    amountLabel: "Rashi (Amount) *",
    remarkLabel: "Vivaran / Item Name (Optional)",
    dateLabel: "Tareekh (Date)",
    paymentModeLabel: "Payment Madhyam",
    notifyWhatsAppDesc: "Save karne ke baad WhatsApp slip share karein",
    enterPinHeading: "Khata Passcode Darj Karein",
    shareSlipTitle: "Digital Parchi (Receipt Slip)",
    shareOnWhatsApp: "WhatsApp Par Bhejein",
    scanAndPayTitle: "Scan & Pay (UPI)",
    changePinTitle: "Naya Passcode (PIN) Banayein",
    changePinDesc: "Apna 4-digit secret PIN set karein"
  },
  en: {
    parties: "Customers (Parties)",
    suppliers: "Suppliers (Dealers)",
    cashbook: "Daily Cashbook",
    reports: "Reports & Ledger",
    settings: "Security & Settings",
    quickSummary: "Business Overview",
    toCollect: "To Collect:",
    toPay: "To Pay:",
    pinActive: "PIN Protected",
    addCustomer: "New Customer",
    addCustomerBtn: "+ Add New Customer",
    youWillGet: "You Will Get",
    youWillGive: "You Will Give",
    selectPartyHeading: "Select a Party",
    selectPartyDesc: "Select a customer or supplier from the list to view statement, add debit/credit entries, or share receipt slips.",
    netBalance: "Net Balance:",
    youGaveBtn: "YOU GAVE ₹",
    youGotBtn: "YOU GOT ₹",
    dailyCashbookTitle: "Daily Cashbook",
    cashbookSubtitle: "Track daily shop cash in-flow and out-flow effortlessly",
    addCashEntry: "+ Cash Entry",
    todayCashIn: "Today's Cash IN",
    todayCashOut: "Today's Cash OUT",
    netCashBalance: "Net Cash in Hand",
    reportsTitle: "Business Reports & Analysis",
    reportsSubtitle: "Complete ledger summary and business financial reports",
    totalCustomers: "Total Parties",
    totalUdhaarMarket: "Market Outstanding",
    totalDealersUdhaar: "Payable to Dealers",
    totalTransactions: "Total Transactions",
    downloadStatementTitle: "Download Statements",
    backupTitle: "Data Backup & Restore",
    backupDesc: "Never lose your ledger. Download instant JSON backup.",
    exportBackupBtn: "Download Backup (JSON)",
    restoreBackupBtn: "Restore Backup File",
    settingsTitle: "Security, Passcode & Profile Settings",
    settingsSubtitle: "Configure security PIN, UPI ID and shop details",
    passcodeSecurityTitle: "Passcode / PIN Security",
    passcodeSecurityDesc: "Prompt for 4-digit PIN before saving, editing, or deleting entries",
    currentPinStatus: "Current PIN:",
    changePinBtn: "Change PIN",
    upiSettingsTitle: "Configure UPI Payment ID",
    upiSettingsDesc: "Enables instant scan & pay QR code generation for customers",
    businessProfileTitle: "Business Profile Details",
    businessProfileDesc: "Displayed on WhatsApp receipts and statement slips",
    shopNameLabel: "Shop / Business Name",
    shopPhoneLabel: "Phone Number",
    shopAddressLabel: "Address (Optional)",
    addPartyModalTitle: "Add New Party",
    addPartyModalDesc: "Enter customer or supplier details",
    nameLabel: "Full Name *",
    phoneLabel: "Mobile / WhatsApp Number",
    openingBalLabel: "Opening Balance",
    saveCustomerBtn: "Save Party",
    amountLabel: "Amount (₹) *",
    remarkLabel: "Remarks / Item Details (Optional)",
    dateLabel: "Transaction Date",
    paymentModeLabel: "Payment Mode",
    notifyWhatsAppDesc: "Share WhatsApp slip right after saving",
    enterPinHeading: "Enter Security PIN",
    shareSlipTitle: "Digital Receipt Slip",
    shareOnWhatsApp: "Share on WhatsApp",
    scanAndPayTitle: "Scan & Pay (UPI)",
    changePinTitle: "Change Security PIN",
    changePinDesc: "Set your 4-digit secret passcode"
  }
};

function applyTranslations() {
  const lang = state.settings.lang || 'hi';
  const dict = i18n[lang];

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) {
      el.textContent = dict[key];
    }
  });

  const langBtnText = document.getElementById('lang-btn-text');
  if (langBtnText) langBtnText.textContent = lang === 'hi' ? 'English' : 'हिंदी';

  const mobLangBtn = document.getElementById('mobile-lang-btn');
  if (mobLangBtn) mobLangBtn.textContent = lang === 'hi' ? 'EN' : 'हिंदी';
}

function toggleLanguage() {
  state.settings.lang = state.settings.lang === 'hi' ? 'en' : 'hi';
  persistState();
  applyTranslations();
  renderApp();
}

// ==========================================
// 3. PASSCODE / PIN VERIFICATION SYSTEM
// ==========================================

/**
 * Executes actionCallback only after successful 4-digit PIN verification.
 * If requirePinOnEntry is false, runs immediately.
 */
function requestPinVerification(actionCallback, promptMessage) {
  if (!state.settings.requirePinOnEntry) {
    actionCallback();
    return;
  }

  state.pinCallback = actionCallback;
  state.pinBuffer = '';
  updatePinDots();

  const promptDesc = document.getElementById('pin-prompt-desc');
  if (promptDesc && promptMessage) {
    promptDesc.textContent = promptMessage;
  } else if (promptDesc) {
    promptDesc.textContent = state.settings.lang === 'hi' 
      ? 'Is entry ko save ya badalne ke liye 4-digit PIN daalein'
      : 'Enter your 4-digit PIN to authorize this entry';
  }

  const errEl = document.getElementById('pin-error-text');
  if (errEl) errEl.textContent = '';

  openModal('modal-passcode');

  // Focus hidden input for physical keyboard users
  setTimeout(() => {
    const hiddenInp = document.getElementById('pin-hidden-input');
    if (hiddenInp) {
      hiddenInp.value = '';
      hiddenInp.focus();
    }
  }, 100);
}

function handlePinKey(digit) {
  if (state.pinBuffer.length >= 4) return;
  state.pinBuffer += digit;
  updatePinDots();

  if (state.pinBuffer.length === 4) {
    verifyEnteredPin();
  }
}

function backspacePinKey() {
  if (state.pinBuffer.length > 0) {
    state.pinBuffer = state.pinBuffer.slice(0, -1);
    updatePinDots();
  }
}

function clearPinKey() {
  state.pinBuffer = '';
  updatePinDots();
}

function updatePinDots() {
  const dots = document.querySelectorAll('.pin-dot');
  dots.forEach((dot, idx) => {
    if (idx < state.pinBuffer.length) {
      dot.classList.add('filled');
    } else {
      dot.classList.remove('filled');
    }
  });
}

function verifyEnteredPin() {
  const targetPin = state.settings.pin || "1234";
  const errEl = document.getElementById('pin-error-text');
  const modalBox = document.querySelector('#modal-passcode .bg-white');

  if (state.pinBuffer === targetPin) {
    // Correct PIN!
    playSuccessSound();
    closeModal('modal-passcode');
    const cb = state.pinCallback;
    state.pinCallback = null;
    state.pinBuffer = '';
    if (typeof cb === 'function') {
      setTimeout(() => cb(), 120);
    }
  } else {
    // Incorrect PIN!
    if (modalBox) {
      modalBox.classList.add('shake');
      setTimeout(() => modalBox.classList.remove('shake'), 400);
    }
    if (errEl) {
      errEl.textContent = state.settings.lang === 'hi' ? 'Galat PIN! Dobara koshish karein.' : 'Incorrect PIN! Try again.';
    }
    setTimeout(() => {
      state.pinBuffer = '';
      updatePinDots();
    }, 450);
  }
}

function cancelPasscodePrompt() {
  closeModal('modal-passcode');
  state.pinCallback = null;
  state.pinBuffer = '';
}

// Support hardware keyboard for PIN modal
window.addEventListener('keydown', (e) => {
  const passcodeModal = document.getElementById('modal-passcode');
  if (passcodeModal && !passcodeModal.classList.contains('hidden')) {
    if (e.key >= '0' && e.key <= '9') {
      handlePinKey(e.key);
    } else if (e.key === 'Backspace') {
      backspacePinKey();
    } else if (e.key === 'Escape') {
      cancelPasscodePrompt();
    }
  }
});

function togglePinRequirement() {
  const checkbox = document.getElementById('setting-pin-required');
  if (checkbox) {
    state.settings.requirePinOnEntry = checkbox.checked;
    persistState();
    updateSecurityIndicators();
  }
}

function updateSecurityIndicators() {
  const pinDisplay = document.getElementById('setting-pin-display');
  if (pinDisplay) {
    pinDisplay.textContent = `•••• (${state.settings.pin})`;
  }

  const quickLockBtn = document.getElementById('btn-quick-lock');
  if (quickLockBtn) {
    if (state.settings.requirePinOnEntry) {
      quickLockBtn.className = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-medium";
    } else {
      quickLockBtn.className = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 text-xs font-medium";
    }
  }
}

function lockAppNow() {
  requestPinVerification(() => {
    showToast(state.settings.lang === 'hi' ? "Khata Unlock Ho Gaya!" : "Ledger Unlocked!");
  }, state.settings.lang === 'hi' ? "Khata kholne ke liye PIN darj karein" : "Enter PIN to unlock Khata");
}

function openChangePinModal() {
  document.getElementById('input-old-pin').value = '';
  document.getElementById('input-new-pin').value = '';
  document.getElementById('input-confirm-pin').value = '';
  document.getElementById('change-pin-error').textContent = '';
  openModal('modal-change-pin');
}

function handleSaveNewPin() {
  const oldPin = document.getElementById('input-old-pin').value.trim();
  const newPin = document.getElementById('input-new-pin').value.trim();
  const confirmPin = document.getElementById('input-confirm-pin').value.trim();
  const errEl = document.getElementById('change-pin-error');

  if (oldPin !== state.settings.pin) {
    errEl.textContent = state.settings.lang === 'hi' ? 'Purana PIN galat hai!' : 'Old PIN is incorrect!';
    return;
  }
  if (!/^\d{4}$/.test(newPin)) {
    errEl.textContent = state.settings.lang === 'hi' ? 'PIN 4 anko ka hona chahiye (Numbers only)!' : 'PIN must be 4 digits!';
    return;
  }
  if (newPin !== confirmPin) {
    errEl.textContent = state.settings.lang === 'hi' ? 'Dono PIN match nahi kar rahe!' : 'New PINs do not match!';
    return;
  }

  state.settings.pin = newPin;
  persistState();
  closeModal('modal-change-pin');
  updateSecurityIndicators();
  showToast(state.settings.lang === 'hi' ? 'PIN safaltapoorvak badal gaya!' : 'PIN updated successfully!');
}

// ==========================================
// 4. PARTY & TRANSACTION LEDGER LOGIC
// ==========================================

function getPartyBalance(partyId) {
  const txs = state.transactions.filter(t => t.partyId === partyId);
  let balance = 0; // Positive = You will get (Customer owes you), Negative = You will give (You owe customer/supplier)
  txs.forEach(t => {
    const amt = parseFloat(t.amount) || 0;
    if (t.type === 'gave') {
      balance += amt; // You gave money/goods on credit -> Customer has to give back
    } else if (t.type === 'got') {
      balance -= amt; // Customer paid money / Supplier gave stock
    }
  });
  return balance;
}

function calculateOverallStats() {
  let totalToGet = 0;
  let totalToPay = 0;
  let countGet = 0;
  let countGive = 0;

  state.parties.forEach(p => {
    const bal = getPartyBalance(p.id);
    if (bal > 0) {
      totalToGet += bal;
      countGet++;
    } else if (bal < 0) {
      totalToPay += Math.abs(bal);
      countGive++;
    }
  });

  return { totalToGet, totalToPay, countGet, countGive };
}

function renderHeroArbitrageCard() {
  let totalPartyInterestAll = 0;
  let totalBankOdCostAll = 0;

  state.parties.forEach(p => {
    const bal = getPartyBalance(p.id);
    if (bal > 0) {
      const byajCalc = calculateByajAndOdDetailed(p.id);
      totalPartyInterestAll += byajCalc.totalPartyInterest || 0;
      totalBankOdCostAll += byajCalc.totalBankCost || 0;
    }
  });

  const netArbitrageAll = totalPartyInterestAll - totalBankOdCostAll;
  const isProfit = netArbitrageAll >= 0;

  const partyIntEl = document.getElementById('hero-party-interest');
  const bankCostEl = document.getElementById('hero-bank-cost');
  const netProfitEl = document.getElementById('hero-net-profit');
  const badgeEl = document.getElementById('hero-arbitrage-badge');
  const profitBox = document.getElementById('hero-profit-box');

  if (partyIntEl) partyIntEl.textContent = `₹${totalPartyInterestAll.toLocaleString('en-IN', { maximumFractionDigits: 1 })}`;
  if (bankCostEl) bankCostEl.textContent = `₹${totalBankOdCostAll.toLocaleString('en-IN', { maximumFractionDigits: 1 })}`;
  if (netProfitEl) netProfitEl.textContent = `${isProfit ? '+' : ''} ₹${netArbitrageAll.toLocaleString('en-IN', { maximumFractionDigits: 1 })}`;

  if (badgeEl) {
    if (isProfit) {
      badgeEl.textContent = "मुनाफ़े में हैं";
      badgeEl.className = "px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-500 text-slate-950 uppercase";
    } else {
      badgeEl.textContent = "नुकसान चेतावनी";
      badgeEl.className = "px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-500 text-white uppercase";
    }
  }

  if (profitBox) {
    profitBox.className = isProfit
      ? "bg-emerald-950/80 rounded-lg p-1.5 border border-emerald-500/30"
      : "bg-rose-950/80 rounded-lg p-1.5 border border-rose-500/30";
  }
}

function renderOverviewCards() {
  const stats = calculateOverallStats();

  const getEl = document.getElementById('summary-total-get');
  const giveEl = document.getElementById('summary-total-give');
  const countGetEl = document.getElementById('count-collect-parties');
  const countGiveEl = document.getElementById('count-give-parties');

  if (getEl) getEl.textContent = `₹${stats.totalToGet.toLocaleString('en-IN')}`;
  if (giveEl) giveEl.textContent = `₹${stats.totalToPay.toLocaleString('en-IN')}`;
  
  if (countGetEl) countGetEl.textContent = `${stats.countGet} ${state.settings.lang === 'hi' ? 'grahak se' : 'parties'}`;
  if (countGiveEl) countGiveEl.textContent = `${stats.countGive} ${state.settings.lang === 'hi' ? 'grahak ko' : 'parties'}`;

  // Update sidebar mini stats
  const sideGet = document.getElementById('side-to-collect');
  const sidePay = document.getElementById('side-to-pay');
  if (sideGet) sideGet.textContent = `₹${stats.totalToGet.toLocaleString('en-IN')}`;
  if (sidePay) sidePay.textContent = `₹${stats.totalToPay.toLocaleString('en-IN')}`;

  // Update Hero Bank OD Arbitrage Card
  renderHeroArbitrageCard();
}

function renderPartiesList() {
  const container = document.getElementById('parties-list-scroll');
  if (!container) return;

  const searchQuery = (document.getElementById('party-search-input')?.value || '').toLowerCase().trim();
  const clearBtn = document.getElementById('search-clear-btn');
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', searchQuery.length === 0);
  }

  // Filter by active tab (customers vs suppliers)
  let list = state.parties.filter(p => {
    if (state.activeTab === 'suppliers') {
      return p.type === 'supplier';
    } else {
      // Default to customer list in parties view
      return p.type === 'customer' || !p.type;
    }
  });

  // Filter by search text
  if (searchQuery) {
    list = list.filter(p => p.name.toLowerCase().includes(searchQuery) || (p.phone && p.phone.includes(searchQuery)));
  }

  // Filter by chips: 'all', 'get', 'byaj', 'give', 'settled'
  if (state.currentFilter === 'get') {
    list = list.filter(p => getPartyBalance(p.id) > 0);
  } else if (state.currentFilter === 'byaj') {
    list = list.filter(p => getPartyBalance(p.id) > 0);
  } else if (state.currentFilter === 'give') {
    list = list.filter(p => getPartyBalance(p.id) < 0);
  } else if (state.currentFilter === 'settled') {
    list = list.filter(p => getPartyBalance(p.id) === 0);
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div class="py-12 px-4 text-center">
        <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
          <i data-lucide="users" class="w-6 h-6"></i>
        </div>
        <p class="text-sm font-semibold text-slate-600">${state.settings.lang === 'hi' ? 'Koi grahak nahi mila' : 'No parties found'}</p>
        <p class="text-xs text-slate-400 mt-0.5">${state.settings.lang === 'hi' ? 'Upar naya grahak jodein button dabayein' : 'Click Add New Customer button above'}</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  let html = '';
  list.forEach(party => {
    const balance = getPartyBalance(party.id);
    const isSelected = state.currentPartyId === party.id;
    const initials = party.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'P';

    let byajBadgeLine = '';
    if (balance > 0) {
      const byajInfo = calculateByajAndOdDetailed(party.id);
      if (byajInfo && byajInfo.totalPartyInterest > 0) {
        byajBadgeLine = `
          <div class="mt-1 flex items-center gap-1.5 flex-wrap">
            <span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
              ब्याज: +₹${byajInfo.totalPartyInterest.toFixed(0)} (@${byajInfo.partyMonthlyRate}%)
            </span>
            <span class="text-[9px] font-bold px-1.5 py-0.2 rounded ${byajInfo.netArbitrage >= 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
              ${byajInfo.netArbitrage >= 0 ? 'मुनाफ़ा' : 'घाटा'}: ${byajInfo.netArbitrage >= 0 ? '+' : ''}₹${byajInfo.netArbitrage.toFixed(0)}
            </span>
          </div>
        `;
      }
    }

    let balBadge = '';
    if (balance > 0) {
      balBadge = `
        <div class="text-right">
          <div class="text-xs font-bold text-emerald-600">₹${balance.toLocaleString('en-IN')}</div>
          <span class="text-[10px] text-emerald-600/80 font-medium">${state.settings.lang === 'hi' ? 'Lene Hain' : 'To Receive'}</span>
        </div>
      `;
    } else if (balance < 0) {
      balBadge = `
        <div class="text-right">
          <div class="text-xs font-bold text-rose-600">₹${Math.abs(balance).toLocaleString('en-IN')}</div>
          <span class="text-[10px] text-rose-600/80 font-medium">${state.settings.lang === 'hi' ? 'Dene Hain' : 'To Pay'}</span>
        </div>
      `;
    } else {
      balBadge = `
        <div class="text-right">
          <div class="text-xs font-bold text-slate-400">₹0</div>
          <span class="text-[10px] text-slate-400 font-medium">${state.settings.lang === 'hi' ? 'Hisab Barabar' : 'Settled'}</span>
        </div>
      `;
    }

    html += `
      <div onclick="selectParty('${party.id}')" class="p-3.5 hover:bg-teal-50/40 cursor-pointer transition-colors flex items-center justify-between ${isSelected ? 'bg-teal-50 border-l-4 border-teal-600' : ''}">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-sm shrink-0 border border-slate-200">
            ${initials}
          </div>
          <div class="truncate">
            <h4 class="font-bold text-sm text-slate-800 leading-tight truncate">${party.name}</h4>
            <p class="text-xs text-slate-400 truncate mt-0.5">${party.phone ? `+91 ${party.phone}` : 'Phone nahi hai'}</p>
            ${byajBadgeLine}
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${balBadge}
          <button onclick="event.stopPropagation(); openPartyByajDetail('${party.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors" title="ब्याज व OD हिसाब">
            <i data-lucide="calculator" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
  lucide.createIcons();
  lucide.createIcons();
}

function selectParty(partyId) {
  state.currentPartyId = partyId;
  renderPartiesList();
  renderSelectedPartyView();

  // On mobile screens, switch visibility from list to detail view
  if (window.innerWidth < 768) {
    const listPane = document.getElementById('parties-list-pane');
    const detailPane = document.getElementById('party-detail-pane');
    if (listPane) listPane.classList.add('hidden');
    if (detailPane) {
      detailPane.classList.remove('hidden');
      detailPane.classList.add('flex');
    }
  }
}

function closePartyDetailMobile() {
  const listPane = document.getElementById('parties-list-pane');
  const detailPane = document.getElementById('party-detail-pane');
  if (listPane) listPane.classList.remove('hidden');
  if (detailPane) {
    detailPane.classList.add('hidden');
    detailPane.classList.remove('flex');
  }
}

function renderSelectedPartyView() {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  const noPartyView = document.getElementById('no-party-selected');
  const selectedView = document.getElementById('party-selected-view');

  if (!party) {
    if (noPartyView) noPartyView.classList.remove('hidden');
    if (selectedView) selectedView.classList.add('hidden');
    return;
  }

  if (noPartyView) noPartyView.classList.add('hidden');
  if (selectedView) selectedView.classList.remove('hidden');

  // Populate Header
  const initials = party.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'P';
  document.getElementById('detail-avatar').textContent = initials;
  document.getElementById('detail-party-name').textContent = party.name;
  document.getElementById('detail-party-phone').textContent = party.phone ? `+91 ${party.phone}` : 'No phone';
  document.getElementById('detail-party-type').textContent = party.type === 'supplier' ? 'Supplier / Dealer' : 'Grahak / Customer';

  // Balance Banner
  const bal = getPartyBalance(party.id);
  const balLabel = document.getElementById('detail-balance-label');
  const balAmount = document.getElementById('detail-balance-amount');

  if (bal > 0) {
    balLabel.textContent = state.settings.lang === 'hi' ? 'Aapko Lene Hain:' : 'You Will Get:';
    balAmount.textContent = `₹${bal.toLocaleString('en-IN')}`;
    balAmount.className = "text-base font-black text-emerald-600";
  } else if (bal < 0) {
    balLabel.textContent = state.settings.lang === 'hi' ? 'Aapko Dene Hain:' : 'You Will Give:';
    balAmount.textContent = `₹${Math.abs(bal).toLocaleString('en-IN')}`;
    balAmount.className = "text-base font-black text-rose-600";
  } else {
    balLabel.textContent = state.settings.lang === 'hi' ? 'Hisab Barabar:' : 'Settled Balance:';
    balAmount.textContent = `₹0`;
    balAmount.className = "text-base font-black text-slate-500";
  }

  // Rate tag on detail view
  const rateTag = document.getElementById('detail-party-rate-tag');
  if (rateTag) {
    rateTag.textContent = `${party.interestRate ?? 1.0}% प्रतिमाह (सैकड़ा)`;
  }

  // Render active sub-tab (timeline or inline byaj)
  if (state.partyDetailSubTab === 'byaj') {
    setPartyDetailSubTab('byaj');
  } else {
    setPartyDetailSubTab('timeline');
  }
}

function setPartyDetailSubTab(subtab) {
  state.partyDetailSubTab = subtab;
  const timelineEl = document.getElementById('transactions-timeline');
  const inlineByajEl = document.getElementById('party-inline-byaj-view');
  const btnTimeline = document.getElementById('subtab-btn-timeline');
  const btnByaj = document.getElementById('subtab-btn-byaj');

  if (subtab === 'byaj') {
    if (timelineEl) timelineEl.classList.add('hidden');
    if (inlineByajEl) {
      inlineByajEl.classList.remove('hidden');
      renderPartyInlineByaj(state.currentPartyId);
    }
    if (btnByaj) {
      btnByaj.className = "px-3 py-1.5 rounded-lg bg-indigo-900 text-white font-bold transition-all flex items-center gap-1.5 shadow-xs";
    }
    if (btnTimeline) {
      btnTimeline.className = "px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-bold transition-all flex items-center gap-1.5";
    }
  } else {
    if (inlineByajEl) inlineByajEl.classList.add('hidden');
    if (timelineEl) timelineEl.classList.remove('hidden');
    if (btnTimeline) {
      btnTimeline.className = "px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold transition-all flex items-center gap-1.5 shadow-xs";
    }
    if (btnByaj) {
      btnByaj.className = "px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-700 font-bold transition-all flex items-center gap-1.5";
    }
    renderPartyTransactions(state.currentPartyId);
  }
}

function renderPartyInlineByaj(partyId) {
  const container = document.getElementById('party-inline-byaj-view');
  if (!container) return;

  const result = calculateByajAndOdDetailed(partyId, state.byajCalculationDate, state.byajPartyRateOverride, state.byajOdRateOverride);
  const targetDateFmt = new Date(result.targetDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const isProfit = result.netArbitrage >= 0;

  let timelineCardsHtml = '';
  if (result.periods.length === 0) {
    timelineCardsHtml = `
      <div class="bg-white rounded-2xl p-6 border border-slate-200 text-center text-slate-400 text-xs">
        <i data-lucide="calculator" class="w-8 h-8 mx-auto text-slate-300 mb-2"></i>
        <p class="font-bold text-slate-700">इस पार्टी के लिए अभी कोई ब्याज एंट्री नहीं है</p>
        <p class="mt-0.5 text-slate-400">नीचे 'आपने दिए' बटन से एंट्री जोड़ें</p>
      </div>
    `;
  } else {
    result.periods.forEach(p => {
      timelineCardsHtml += `
        <div class="byaj-period-card">
          <!-- Period Header (Salmon Box from Screenshot) -->
          <div class="byaj-period-header">
            <span>${p.startDateFormatted}</span>
            <span>${p.txIndex}. ${p.isGave ? 'आपने दिए' : 'आपको मिले'} ₹ ${p.amount.toLocaleString('en-IN')}</span>
          </div>

          <!-- Inner White Card with Step-by-Step Breakdown (Screenshot Style) -->
          <div class="byaj-period-inner space-y-2">
            <div class="font-bold text-slate-800 text-sm">₹ ${p.amount.toLocaleString('en-IN')} ${p.isGave ? 'मूलधन राशि' : 'जमा / वसूली'}</div>
            <div class="text-xs text-slate-500 font-medium">₹ ${p.periodPartyInterest.toFixed(2)} ब्याज की रकम</div>
            <div class="text-[11px] text-slate-400 italic">Note: Additional interest is not applied on received interest.</div>

            <!-- समय का हिसाब -->
            <div class="pt-2 border-t border-slate-100">
              <div class="font-black text-xs text-slate-700 mb-1">समय का हिसाब</div>
              <div class="text-xs text-indigo-700 font-semibold">${p.startDateFormatted} - ${p.nextDateFormatted}</div>
              ${p.duration.months > 0 ? `
                <div class="text-xs text-slate-600">
                  ${p.startDateFormatted} - ${p.nextDateFormatted} = <strong>${p.duration.months} month</strong>
                </div>
                <div class="text-xs text-slate-600">
                  + ${p.duration.days} days
                </div>
              ` : ''}
              <div class="text-xs font-bold text-slate-800 mt-1">
                कुल: ${p.duration.formattedPeriod}
              </div>
              <div class="text-xs font-mono text-slate-700 bg-slate-50 p-1.5 rounded-lg border border-slate-200 mt-1">
                समय = ${p.duration.months} + (${p.duration.days}/30) = <strong>${p.duration.timeInMonths.toFixed(2)} months</strong>
              </div>
              <div class="text-xs font-mono font-bold text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200 mt-1">
                मूलधन पर ब्याज = ${p.activePrincipal.toFixed(2)} × ${(result.partyMonthlyRate / 100).toFixed(4)} × ${p.duration.timeInMonths.toFixed(2)} = <strong>₹ ${p.periodPartyInterest.toFixed(2)}</strong>
              </div>
            </div>

            <!-- Subtotals (Screenshot Style) -->
            <div class="pt-2 border-t border-slate-100 space-y-0.5 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-500">मूलधन राशि</span>
                <span class="font-bold text-slate-800">= ₹ ${p.activePrincipal.toFixed(2)}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">कुल ब्याज</span>
                <span class="font-bold text-emerald-700">= ₹ ${p.periodPartyInterest.toFixed(2)}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">कुल रकम</span>
                <span class="font-bold text-slate-800">= ₹ ${p.activePrincipal.toFixed(2)}</span>
              </div>
              <div class="flex justify-between font-black text-slate-900 pt-1 border-t border-dashed border-slate-200">
                <span>कुल मिलाकर</span>
                <span class="text-indigo-900">= ₹ ${(p.activePrincipal + p.periodPartyInterest).toFixed(2)}</span>
              </div>
              <div class="text-[11px] text-slate-500 pt-1">
                + ₹ ${p.activePrincipal.toFixed(2)} मूलधन बैलेंस पर<br>
                + ₹ ${p.periodPartyInterest.toFixed(2)} ब्याज की रकम पर
              </div>
            </div>

            <!-- Bank OD Cost Comparison for this segment -->
            <div class="pt-2 border-t border-dashed border-slate-200 flex flex-wrap items-center justify-between gap-1 text-[11px] bg-slate-50 p-2 rounded-xl">
              <div class="text-slate-600">
                🏦 Bank OD लागत (${result.bankYearlyOdRate}% वार्षिक): <strong class="text-rose-600">₹ ${p.periodBankCost.toFixed(2)}</strong> (${p.duration.totalDays} दिन)
              </div>
              <div class="font-bold ${p.periodNetMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'}">
                📊 शुद्ध लाभ: ${p.periodNetMargin >= 0 ? '+' : ''} ₹ ${p.periodNetMargin.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      `;
    });
  }

  container.innerHTML = `
    <!-- ब्याज का फॉर्मूला CARD (Matches Screenshot) -->
    <div class="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 shadow-xs space-y-3">
      <div class="text-xs font-bold text-blue-900 flex items-center justify-between">
        <span class="flex items-center gap-1.5">
          <i data-lucide="calculator" class="w-4 h-4 text-blue-600"></i>
          <span>ब्याज का फॉर्मूला</span>
        </span>
        <span class="text-[11px] text-slate-500">तारीख: <strong>${targetDateFmt}</strong></span>
      </div>

      <!-- Peach / Salmon Box from Screenshot -->
      <div class="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 class="font-black text-sm text-amber-950">${result.party.name}</h4>
          <div class="text-xs font-bold text-amber-900 mt-0.5">
            ब्याज दर: <span class="font-black text-amber-800">${result.partyMonthlyRate}% per Month</span>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <button onclick="setByajPartyRate(1.0)" class="px-2 py-0.5 rounded text-xs font-bold ${result.partyMonthlyRate === 1.0 ? 'bg-amber-900 text-white' : 'bg-white text-amber-900 border border-amber-300'}">1%</button>
          <button onclick="setByajPartyRate(1.5)" class="px-2 py-0.5 rounded text-xs font-bold ${result.partyMonthlyRate === 1.5 ? 'bg-amber-900 text-white' : 'bg-white text-amber-900 border border-amber-300'}">1.5%</button>
          <button onclick="setByajPartyRate(2.0)" class="px-2 py-0.5 rounded text-xs font-bold ${result.partyMonthlyRate === 2.0 ? 'bg-amber-900 text-white' : 'bg-white text-amber-900 border border-amber-300'}">2%</button>
          <button onclick="setByajPartyRate(3.0)" class="px-2 py-0.5 rounded text-xs font-bold ${result.partyMonthlyRate === 3.0 ? 'bg-amber-900 text-white' : 'bg-white text-amber-900 border border-amber-300'}">3%</button>
          <button onclick="promptCustomPartyRate()" class="px-2 py-0.5 rounded text-xs font-bold bg-amber-200 text-amber-900">Custom</button>
        </div>
      </div>

      <!-- Blue Math Formula Box (Screenshot) -->
      <div class="bg-blue-100/70 border border-blue-200/90 rounded-xl p-2.5 text-xs text-blue-900 space-y-0.5 font-medium">
        <div>ब्याज की रकम = मूलधन राशि × (<span class="font-bold text-blue-950">ब्याज दर / 100</span>) × समय</div>
        <div>कुल रकम = मूलधन राशि + ब्याज की रकम</div>
      </div>
    </div>

    <!-- ⚡ BANK OD VS PARTY COMPARISON MINI CARD -->
    <div class="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-4 text-white shadow-md border border-indigo-800/50">
      <div class="flex items-center justify-between mb-2 pb-1.5 border-b border-indigo-800/40">
        <h4 class="font-bold text-xs text-white flex items-center gap-1.5">
          <span>⚡ Bank OD vs Party ब्याज तुलना (किधर जा रहे हैं हम?)</span>
          <span class="px-2 py-0.2 rounded-full text-[9px] font-black ${isProfit ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500 text-white'} uppercase">
            ${isProfit ? 'मुनाफ़े में हैं' : 'नुकसान चेतावनी'}
          </span>
        </h4>
      </div>
      <div class="grid grid-cols-3 gap-2 text-center text-xs">
        <div class="bg-white/5 rounded-xl p-2">
          <span class="text-[10px] text-slate-400 block">पार्टी से ब्याज</span>
          <span class="font-black text-emerald-400 text-sm">₹${result.totalPartyInterest.toFixed(2)}</span>
        </div>
        <div class="bg-white/5 rounded-xl p-2">
          <span class="text-[10px] text-slate-400 block">Bank 13% OD</span>
          <span class="font-black text-rose-400 text-sm">₹${result.totalBankCost.toFixed(2)}</span>
        </div>
        <div class="${isProfit ? 'bg-emerald-950/80 border border-emerald-500/40' : 'bg-rose-950/80 border border-rose-500/40'} rounded-xl p-2">
          <span class="text-[10px] ${isProfit ? 'text-emerald-300' : 'text-rose-300'} block">शुद्ध मुनाफ़ा</span>
          <span class="font-black ${isProfit ? 'text-emerald-300' : 'text-rose-300'} text-sm">${isProfit ? '+' : ''} ₹${result.netArbitrage.toFixed(2)}</span>
        </div>
      </div>
    </div>

    <!-- Timeline Cards -->
    <div class="space-y-3">
      ${timelineCardsHtml}
    </div>

    <!-- BLUE SUMMARY CARD (Exact Screenshot Match) -->
    <div class="bg-gradient-to-br from-indigo-950 via-blue-900 to-indigo-900 text-white rounded-2xl p-5 shadow-xl space-y-3 border border-blue-800/60">
      <div>
        <div class="text-xs text-blue-300 font-medium">मूलधन का हिसाब (${targetDateFmt}) = + ${result.netPrincipal.toFixed(1)}</div>
        <div class="text-xs font-semibold text-blue-200 mt-1">कुल बाकी मूलधन</div>
        <div class="text-2xl font-black text-white mt-0.5">+ ₹ ${result.netPrincipal.toLocaleString('en-IN')}</div>
      </div>

      <div class="pt-2 border-t border-blue-800/50">
        <div class="text-xs text-blue-300 font-medium">ब्याज का हिसाब (${targetDateFmt})</div>
        <div class="text-xs font-semibold text-blue-200 mt-1">बाकी ब्याज</div>
        <div class="text-2xl font-black text-emerald-300 mt-0.5">+ ₹ ${result.totalPartyInterest.toFixed(2)}</div>
      </div>

      <div class="pt-2 border-t border-blue-800/80">
        <div class="text-xs text-blue-300 font-medium">कुल बाकी रकम</div>
        <div class="text-xs text-blue-200 font-bold mt-0.5">बाकी लेना</div>
        <div class="text-3xl font-black text-white tracking-tight mt-1">₹ ${result.grandTotalDue.toFixed(2)}</div>
      </div>
    </div>

    <!-- Quick Action Share & Print -->
    <div class="flex items-center gap-2">
      <button onclick="shareByajWhatsApp()" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow">
        <i data-lucide="message-circle" class="w-4 h-4"></i>
        <span>WhatsApp पर ब्याज पर्ची भेजें</span>
      </button>
      <button onclick="window.print()" class="px-4 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5">
        <i data-lucide="printer" class="w-4 h-4"></i>
        <span>Print</span>
      </button>
    </div>
  `;

  lucide.createIcons();
}

function renderPartyTransactions(partyId) {
  const container = document.getElementById('transactions-timeline');
  if (!container) return;

  const txs = state.transactions
    .filter(t => t.partyId === partyId)
    .sort((a, b) => new Date(b.date + ' ' + (b.createdAt || '')) - new Date(a.date + ' ' + (a.createdAt || '')));

  if (txs.length === 0) {
    container.innerHTML = `
      <div class="h-64 flex flex-col items-center justify-center text-center p-6">
        <div class="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mb-2">
          <i data-lucide="receipt" class="w-6 h-6"></i>
        </div>
        <p class="text-sm font-bold text-slate-700">${state.settings.lang === 'hi' ? 'Abhi tak koi entry nahi hai' : 'No transactions yet'}</p>
        <p class="text-xs text-slate-400 mt-1">${state.settings.lang === 'hi' ? 'Neeche diye gaye laal ya hare button se pehli entry jodein' : 'Use the Gave or Got buttons below to record the first transaction'}</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  let html = '';
  txs.forEach(tx => {
    const isGave = tx.type === 'gave';
    const formattedDate = new Date(tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    html += `
      <div class="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 ${isGave ? 'bg-rose-600' : 'bg-emerald-600'}">
            <i data-lucide="${isGave ? 'arrow-up-right' : 'arrow-down-left'}" class="w-4 h-4"></i>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-xs uppercase px-1.5 py-0.5 rounded ${isGave ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}">
                ${isGave ? (state.settings.lang === 'hi' ? 'Aapne Diye' : 'You Gave') : (state.settings.lang === 'hi' ? 'Aapko Mile' : 'You Got')}
              </span>
              <span class="text-xs text-slate-400">${formattedDate}</span>
              ${tx.mode ? `<span class="text-[10px] text-slate-400 bg-slate-100 px-1 rounded">${tx.mode}</span>` : ''}
            </div>
            <p class="text-xs text-slate-700 font-medium mt-1">${tx.remark || (isGave ? 'Udhaar Saman' : 'Rashi Prapt')}</p>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="text-right">
            <span class="text-base font-black ${isGave ? 'text-rose-600' : 'text-emerald-600'}">
              ₹${parseFloat(tx.amount).toLocaleString('en-IN')}
            </span>
          </div>

          <!-- Quick Action: Share Slip -->
          <button onclick="openSlipModal('${tx.id}')" class="p-2 rounded-xl text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition-colors" title="Parchi / Slip Share Karein">
            <i data-lucide="share-2" class="w-4 h-4"></i>
          </button>

          <!-- Delete Transaction (Protected by PIN) -->
          <button onclick="confirmDeleteTransaction('${tx.id}')" class="p-2 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors" title="Delete Entry">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
  lucide.createIcons();
}

// ==========================================
// 5. TRANSACTION MODAL & PIN GUARDED SAVING
// ==========================================

function openTransactionModal(type) {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  if (!party) {
    showToast(state.settings.lang === 'hi' ? "Kripya pehle kisi grahak ko chunein!" : "Please select a party first!");
    return;
  }

  document.getElementById('tx-type').value = type;
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-remark').value = '';
  document.getElementById('tx-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('tx-modal-party-name').textContent = `${party.name} (${party.phone || ''})`;

  const modalTitle = document.getElementById('tx-modal-title');
  const iconBox = document.getElementById('tx-modal-icon-box');
  const icon = document.getElementById('tx-modal-icon');
  const submitBtn = document.getElementById('tx-submit-btn');

  const partyRateInp = document.getElementById('tx-party-rate');
  const bankOdRateInp = document.getElementById('tx-bank-od-rate');
  const isBankOdCheck = document.getElementById('tx-is-bank-od');
  const byajSection = document.getElementById('tx-byaj-section');

  if (partyRateInp) partyRateInp.value = party.interestRate ?? 1.0;
  if (bankOdRateInp) bankOdRateInp.value = state.settings.defaultBankOdRate ?? 13.0;
  if (isBankOdCheck) isBankOdCheck.checked = true;
  if (byajSection) byajSection.classList.toggle('hidden', type !== 'gave');

  if (type === 'gave') {
    modalTitle.textContent = state.settings.lang === 'hi' ? "Aapne Diye (You Gave)" : "You Gave (Debit)";
    iconBox.className = "w-10 h-10 rounded-2xl flex items-center justify-center text-white bg-rose-600";
    icon.setAttribute('data-lucide', 'arrow-up-right');
    submitBtn.className = "w-full py-3.5 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95 bg-rose-600 hover:bg-rose-700 shadow-rose-600/30";
  } else {
    modalTitle.textContent = state.settings.lang === 'hi' ? "Aapko Mile (You Got)" : "You Got (Credit)";
    iconBox.className = "w-10 h-10 rounded-2xl flex items-center justify-center text-white bg-emerald-600";
    icon.setAttribute('data-lucide', 'arrow-down-left');
    submitBtn.className = "w-full py-3.5 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95 bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30";
  }

  lucide.createIcons();
  openModal('modal-transaction');

  setTimeout(() => {
    document.getElementById('tx-amount').focus();
  }, 100);
}

function handleTransactionSubmit(e) {
  e.preventDefault();

  const amount = parseFloat(document.getElementById('tx-amount').value);
  if (!amount || amount <= 0) {
    showToast(state.settings.lang === 'hi' ? "Valid rashi (amount) bharein!" : "Enter valid amount!");
    return;
  }

  const type = document.getElementById('tx-type').value;
  const remark = document.getElementById('tx-remark').value.trim();
  const date = document.getElementById('tx-date').value || new Date().toISOString().split('T')[0];
  const mode = document.getElementById('tx-mode').value;
  const notifyWhatsApp = document.getElementById('tx-notify-whatsapp').checked;

  const isBankOd = document.getElementById('tx-is-bank-od') ? document.getElementById('tx-is-bank-od').checked : true;
  const partyRate = parseFloat(document.getElementById('tx-party-rate')?.value) || 1.0;
  const bankOdRate = parseFloat(document.getElementById('tx-bank-od-rate')?.value) || 13.0;

  const currentParty = state.parties.find(p => p.id === state.currentPartyId);
  if (currentParty && type === 'gave' && partyRate) {
    currentParty.interestRate = partyRate;
  }

  const newTx = {
    id: 't_' + Date.now(),
    partyId: state.currentPartyId,
    type,
    amount,
    remark,
    date,
    mode: isBankOd ? 'Bank OD' : mode,
    isBankOd,
    partyRate,
    bankOdRate,
    createdAt: new Date().toISOString()
  };

  // PASSCODE PROTECTION: Check PIN before saving
  requestPinVerification(() => {
    state.transactions.push(newTx);
    persistState();
    closeModal('modal-transaction');
    renderOverviewCards();
    renderPartiesList();
    renderSelectedPartyView();

    // Trigger celebration confetti
    triggerCelebration();

    showToast(state.settings.lang === 'hi' ? "Entry safaltapoorvak save ho gayi!" : "Transaction saved successfully!");

    // If user checked notify WhatsApp, open slip modal automatically!
    if (notifyWhatsApp) {
      setTimeout(() => {
        openSlipModal(newTx.id);
      }, 400);
    }
  }, state.settings.lang === 'hi' ? `₹${amount} ki entry confirm karne ke liye PIN daalein` : `Enter PIN to authorize ₹${amount} transaction`);
}

function confirmDeleteTransaction(txId) {
  requestPinVerification(() => {
    state.transactions = state.transactions.filter(t => t.id !== txId);
    persistState();
    renderOverviewCards();
    renderPartiesList();
    renderSelectedPartyView();
    showToast(state.settings.lang === 'hi' ? "Entry delete ho gayi!" : "Transaction deleted!");
  }, state.settings.lang === 'hi' ? "Entry delete karne ke liye PIN daalein" : "Enter PIN to delete transaction");
}

// ==========================================
// 6. WHATSAPP & DIGITAL RECEIPT SLIP SHARING
// ==========================================

function openSlipModal(txId) {
  const tx = state.transactions.find(t => t.id === txId);
  if (!tx) return;
  state.activeSlipTx = tx;

  const party = state.parties.find(p => p.id === tx.partyId);
  const netBal = getPartyBalance(party.id);

  document.getElementById('slip-shop-name').textContent = state.settings.shopName || "Mera Karobar";
  document.getElementById('slip-shop-phone').textContent = `Phone: +91 ${state.settings.shopPhone || '9876543210'}`;
  document.getElementById('slip-party-name').textContent = party.name;
  document.getElementById('slip-date').textContent = new Date(tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  document.getElementById('slip-remark').textContent = tx.remark || "N/A";
  document.getElementById('slip-amount').textContent = `₹${parseFloat(tx.amount).toLocaleString('en-IN')}`;

  const typeBadge = document.getElementById('slip-type-badge');
  const amountEl = document.getElementById('slip-amount');
  if (tx.type === 'gave') {
    typeBadge.textContent = state.settings.lang === 'hi' ? "Aapne Diye (Given)" : "You Gave";
    typeBadge.className = "px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700";
    amountEl.className = "text-2xl font-black text-rose-600";
  } else {
    typeBadge.textContent = state.settings.lang === 'hi' ? "Aapko Mile (Got)" : "You Got";
    typeBadge.className = "px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700";
    amountEl.className = "text-2xl font-black text-emerald-600";
  }

  const netBalEl = document.getElementById('slip-net-balance');
  if (netBal > 0) {
    netBalEl.textContent = `₹${netBal.toLocaleString('en-IN')} (Lene Hain)`;
    netBalEl.className = "text-emerald-700 font-bold";
  } else if (netBal < 0) {
    netBalEl.textContent = `₹${Math.abs(netBal).toLocaleString('en-IN')} (Dene Hain)`;
    netBalEl.className = "text-rose-700 font-bold";
  } else {
    netBalEl.textContent = `₹0 (Chukta)`;
    netBalEl.className = "text-slate-600 font-bold";
  }

  openModal('modal-share-slip');
}

function shareSlipToWhatsApp() {
  if (!state.activeSlipTx) return;
  const tx = state.activeSlipTx;
  const party = state.parties.find(p => p.id === tx.partyId);
  const netBal = getPartyBalance(party.id);

  let message = "";
  if (state.settings.lang === 'hi') {
    message = `Namaste ${party.name} ji,\n\n` +
      `*${state.settings.shopName}* ki taraf se aapke khate mein entry hui hai:\n` +
      `📅 Tareekh: ${tx.date}\n` +
      `💰 Rashi: ₹${parseFloat(tx.amount).toLocaleString('en-IN')} (${tx.type === 'gave' ? 'Aapne Diye' : 'Aapko Mile'})\n` +
      (tx.remark ? `📝 Vivaran: ${tx.remark}\n` : '') +
      `---------------------------\n` +
      `*Kul Baaki (Net Balance): ₹${Math.abs(netBal).toLocaleString('en-IN')} ${netBal > 0 ? '(Lene Hain)' : '(Dene Hain)'}*\n\n` +
      `Aap UPI se bhi payment bhej sakte hain: ${state.settings.upiId || ''}\n` +
      `Dhanyawad!\n_${state.settings.shopName}_`;
  } else {
    message = `Hello ${party.name},\n\n` +
      `New transaction recorded with *${state.settings.shopName}*:\n` +
      `📅 Date: ${tx.date}\n` +
      `💰 Amount: ₹${parseFloat(tx.amount).toLocaleString('en-IN')} (${tx.type === 'gave' ? 'You Received' : 'You Paid'})\n` +
      (tx.remark ? `📝 Note: ${tx.remark}\n` : '') +
      `---------------------------\n` +
      `*Net Balance: ₹${Math.abs(netBal).toLocaleString('en-IN')} ${netBal > 0 ? 'Due' : 'Advance'}*\n\n` +
      `UPI ID for payment: ${state.settings.upiId || ''}\n` +
      `Thank you!\n_${state.settings.shopName}_`;
  }

  const phone = party.phone ? party.phone.replace(/\D/g, '') : '';
  const url = phone.length >= 10
    ? `https://api.whatsapp.com/send?phone=91${phone}&text=${encodeURIComponent(message)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

  window.open(url, '_blank');
}

function nativeShareSlip() {
  if (!state.activeSlipTx) return;
  const tx = state.activeSlipTx;
  const party = state.parties.find(p => p.id === tx.partyId);
  const netBal = getPartyBalance(party.id);

  const shareText = `Digital Khata Slip: ${state.settings.shopName} - ${party.name}: Entry ₹${tx.amount} (${tx.type}). Total Balance: ₹${netBal}.`;

  if (navigator.share) {
    navigator.share({
      title: `${state.settings.shopName} Hisab Slip`,
      text: shareText
    }).catch(() => {});
  } else {
    navigator.clipboard.writeText(shareText);
    showToast("Slip text copied to clipboard!");
  }
}

function downloadSlipImage() {
  const slipElement = document.getElementById('digital-receipt-slip');
  if (!slipElement || typeof html2canvas === 'undefined') {
    showToast("Downloading slip...");
    return;
  }

  html2canvas(slipElement, { scale: 2 }).then(canvas => {
    const link = document.createElement('a');
    link.download = `Khata_Slip_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(state.settings.lang === 'hi' ? "Slip image download ho gayi!" : "Slip downloaded as image!");
  });
}

function sendPartyWhatsAppReminder() {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  if (!party) return;
  const balance = getPartyBalance(party.id);

  if (balance <= 0) {
    showToast(state.settings.lang === 'hi' ? "Is grahak par koi baaki udhaar nahi hai!" : "This customer has zero balance!");
    return;
  }

  const message = `Namaste ${party.name} ji,\n\n` +
    `*${state.settings.shopName}* ki taraf se humble payment reminder:\n` +
    `Aapke khate mein kul *₹${balance.toLocaleString('en-IN')}* baaki hain.\n` +
    `Kripya shighra bhugtan karein.\n\n` +
    `Aap is UPI ID par direct bhej sakte hain:\n👉 *${state.settings.upiId || 'shop@upi'}*\n\n` +
    `Dhanyawad,\n${state.settings.shopName}\nPhone: ${state.settings.shopPhone}`;

  const phone = party.phone ? party.phone.replace(/\D/g, '') : '';
  const url = phone.length >= 10
    ? `https://api.whatsapp.com/send?phone=91${phone}&text=${encodeURIComponent(message)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

  window.open(url, '_blank');
}

// ==========================================
// 7. DYNAMIC UPI QR CODE PAYMENT
// ==========================================

function showPartyUpiQrModal() {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  if (!party) return;
  const balance = getPartyBalance(party.id);
  const upiId = state.settings.upiId || "shop@upi";

  document.getElementById('qr-pay-party-info').textContent = `${party.name} (${party.phone || ''})`;
  const amountToCollect = balance > 0 ? balance : 100;
  document.getElementById('qr-pay-amount').textContent = `₹${amountToCollect.toLocaleString('en-IN')}`;

  const qrContainer = document.getElementById('qrcode-container');
  qrContainer.innerHTML = '';

  // Generate UPI string: upi://pay?pa=UPI_ID&pn=NAME&am=AMOUNT&cu=INR&tn=NOTE
  const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(state.settings.shopName)}&am=${amountToCollect}&cu=INR&tn=Khata%20Payment`;

  if (typeof QRCode !== 'undefined') {
    new QRCode(qrContainer, {
      text: upiUrl,
      width: 170,
      height: 170,
      colorDark: "#0f172a",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });
  }

  openModal('modal-upi-qr');
}

function shareQrPaymentLinkWhatsApp() {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  if (!party) return;
  const balance = getPartyBalance(party.id);
  const amt = balance > 0 ? balance : 100;
  const upiId = state.settings.upiId || "shop@upi";

  const msg = `Namaste ${party.name} ji,\n` +
    `Aapke *₹${amt}* baki hain *${state.settings.shopName}* par.\n` +
    `Direct kisi bhi app (GPay/PhonePe/Paytm) se UPI payment karne ke liye click karein:\n` +
    `👉 upi://pay?pa=${upiId}&pn=${encodeURIComponent(state.settings.shopName)}&am=${amt}&cu=INR\n` +
    `UPI ID: *${upiId}*\nDhanyawad!`;

  const phone = party.phone ? party.phone.replace(/\D/g, '') : '';
  const url = `https://api.whatsapp.com/send?phone=91${phone}&text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

// ==========================================
// 8. ADD & EDIT PARTY MODAL
// ==========================================

function openAddPartyModal() {
  document.getElementById('party-form').reset();
  selectPartyType('customer');
  openModal('modal-add-party');
  setTimeout(() => document.getElementById('party-name').focus(), 100);
}

function selectPartyType(type) {
  state.partyTypeSelection = type;
  const custBtn = document.getElementById('type-opt-customer');
  const suppBtn = document.getElementById('type-opt-supplier');

  if (type === 'customer') {
    custBtn.className = "flex-1 py-2 rounded-lg bg-white shadow-xs text-teal-700 transition-all font-bold";
    suppBtn.className = "flex-1 py-2 rounded-lg text-slate-500 hover:text-slate-800 transition-all font-medium";
  } else {
    suppBtn.className = "flex-1 py-2 rounded-lg bg-white shadow-xs text-teal-700 transition-all font-bold";
    custBtn.className = "flex-1 py-2 rounded-lg text-slate-500 hover:text-slate-800 transition-all font-medium";
  }
}

function handlePartySubmit(e) {
  e.preventDefault();
  const name = document.getElementById('party-name').value.trim();
  const phone = document.getElementById('party-phone').value.trim();
  const openingBal = parseFloat(document.getElementById('party-opening-balance').value) || 0;
  const openingType = document.getElementById('party-opening-type').value;

  if (!name) return;

  const partyId = 'p_' + Date.now();
  const newParty = {
    id: partyId,
    name,
    phone,
    type: state.partyTypeSelection || 'customer',
    createdAt: new Date().toISOString()
  };

  state.parties.unshift(newParty);

  // If opening balance entered, add initial transaction
  if (openingBal > 0) {
    state.transactions.push({
      id: 't_' + Date.now(),
      partyId,
      type: openingType === 'get' ? 'gave' : 'got',
      amount: openingBal,
      remark: 'Opening Balance (Purana Baaki)',
      date: new Date().toISOString().split('T')[0],
      mode: 'Opening',
      createdAt: new Date().toISOString()
    });
  }

  persistState();
  closeModal('modal-add-party');
  renderOverviewCards();
  renderPartiesList();
  selectParty(partyId);
  showToast(state.settings.lang === 'hi' ? "Naya grahak jud gaya!" : "Party added successfully!");
}

function openPartySettingsModal() {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  if (!party) return;

  if (confirm(state.settings.lang === 'hi' ? `${party.name} ko delete karna chahte hain? Sabhi transactions hat jayenge!` : `Delete party ${party.name} and all related transactions?`)) {
    requestPinVerification(() => {
      state.parties = state.parties.filter(p => p.id !== party.id);
      state.transactions = state.transactions.filter(t => t.partyId !== party.id);
      state.currentPartyId = null;
      persistState();
      renderOverviewCards();
      renderPartiesList();
      renderSelectedPartyView();
      closePartyDetailMobile();
      showToast(state.settings.lang === 'hi' ? "Party delete ho gayi!" : "Party deleted!");
    }, "Party delete karne ke liye PIN daalein");
  }
}

// ==========================================
// 9. SPEECH RECOGNITION (VOICE INPUT)
// ==========================================

function startVoiceRecognition(targetInputId) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast(state.settings.lang === 'hi' ? "Aapke browser mein voice input support nahi hai" : "Voice input not supported in browser");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = state.settings.lang === 'hi' ? 'hi-IN' : 'en-US';
  recognition.interimResults = false;

  showToast(state.settings.lang === 'hi' ? "Boliye... (Listening)" : "Listening...");

  recognition.onresult = (event) => {
    let transcript = event.results[0][0].transcript;
    const targetInput = document.getElementById(targetInputId);
    if (!targetInput) return;

    if (targetInputId === 'tx-amount') {
      // Extract numbers from speech if any
      const numbers = transcript.match(/\d+/g);
      if (numbers) {
        targetInput.value = numbers.join('');
      } else {
        targetInput.value = transcript;
      }
    } else {
      targetInput.value = transcript;
    }
  };

  recognition.onerror = () => {
    showToast("Voice input failed or cancelled");
  };

  recognition.start();
}

// ==========================================
// 10. DAILY CASHBOOK (ROJNAMCHA)
// ==========================================

function renderCashbook() {
  const filterDate = document.getElementById('cashbook-date-filter').value || new Date().toISOString().split('T')[0];
  const listEl = document.getElementById('cashbook-entries-list');
  if (!listEl) return;

  const entries = state.cashbook.filter(c => c.date === filterDate);

  let cashIn = 0;
  let cashOut = 0;

  entries.forEach(e => {
    const amt = parseFloat(e.amount) || 0;
    if (e.type === 'in') cashIn += amt;
    else cashOut += amt;
  });

  document.getElementById('cash-total-in').textContent = `₹${cashIn.toLocaleString('en-IN')}`;
  document.getElementById('cash-total-out').textContent = `₹${cashOut.toLocaleString('en-IN')}`;
  document.getElementById('cash-net-balance').textContent = `₹${(cashIn - cashOut).toLocaleString('en-IN')}`;

  if (entries.length === 0) {
    listEl.innerHTML = `
      <div class="py-12 text-center text-slate-400 text-xs">
        ${state.settings.lang === 'hi' ? 'Is din koi cash entry nahi hui.' : 'No cash entries for this date.'}
      </div>
    `;
    return;
  }

  let html = '';
  entries.forEach(e => {
    const isIn = e.type === 'in';
    html += `
      <div class="p-3.5 flex items-center justify-between text-xs hover:bg-slate-50">
        <div>
          <span class="font-bold text-slate-800">${e.remark || (isIn ? 'Cash In' : 'Kharch')}</span>
          <p class="text-[11px] text-slate-400">${e.time || ''}</p>
        </div>
        <div class="flex items-center gap-8 pr-4">
          <span class="w-16 text-right font-bold ${isIn ? 'text-emerald-600' : 'text-slate-300'}">
            ${isIn ? `₹${parseFloat(e.amount).toLocaleString('en-IN')}` : '-'}
          </span>
          <span class="w-16 text-right font-bold ${!isIn ? 'text-rose-600' : 'text-slate-300'}">
            ${!isIn ? `₹${parseFloat(e.amount).toLocaleString('en-IN')}` : '-'}
          </span>
        </div>
      </div>
    `;
  });

  listEl.innerHTML = html;
}

function openCashbookEntryModal() {
  const type = prompt(state.settings.lang === 'hi' ? "Cash Entry Type: 'in' ya 'out' likhein" : "Type 'in' or 'out'");
  if (type !== 'in' && type !== 'out') return;

  const amtStr = prompt(state.settings.lang === 'hi' ? "Rashi (Amount):" : "Amount:");
  const amount = parseFloat(amtStr);
  if (!amount || amount <= 0) return;

  const remark = prompt(state.settings.lang === 'hi' ? "Vivaran (Remarks):" : "Remarks:") || (type === 'in' ? 'Sales' : 'Expense');
  const date = document.getElementById('cashbook-date-filter').value || new Date().toISOString().split('T')[0];

  state.cashbook.unshift({
    id: 'cb_' + Date.now(),
    type,
    amount,
    remark,
    date,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });

  persistState();
  renderCashbook();
  showToast(state.settings.lang === 'hi' ? "Cashbook entry save ho gayi!" : "Cashbook entry saved!");
}

// ==========================================
// 11. REPORTS & EXPORTS
// ==========================================

function renderReports() {
  const stats = calculateOverallStats();
  document.getElementById('rep-total-customers').textContent = state.parties.length;
  document.getElementById('rep-market-udhaar').textContent = `₹${stats.totalToGet.toLocaleString('en-IN')}`;
  document.getElementById('rep-dealer-udhaar').textContent = `₹${stats.totalToPay.toLocaleString('en-IN')}`;
  document.getElementById('rep-total-entries').textContent = state.transactions.length;
}

function downloadAllLedgerCSV() {
  let csv = "Party Name,Phone,Type,Transaction Date,Entry Type,Amount,Remark,Payment Mode\n";

  state.transactions.forEach(t => {
    const p = state.parties.find(party => party.id === t.partyId) || { name: 'Unknown', phone: '', type: '' };
    csv += `"${p.name}","${p.phone || ''}","${p.type}","${t.date}","${t.type}","${t.amount}","${(t.remark || '').replace(/"/g, '""')}","${t.mode || ''}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KhataBook_Report_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
}

function printPartyStatement() {
  const party = state.parties.find(p => p.id === state.currentPartyId);
  if (!party) return;
  window.print();
}

function printFullLedgerSummary() {
  window.print();
}

// Backup JSON
function exportBackupJSON() {
  const backupData = {
    version: "2.0",
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    parties: state.parties,
    transactions: state.transactions,
    cashbook: state.cashbook
  };

  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KhataBook_Backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  showToast(state.settings.lang === 'hi' ? "Backup file download ho gayi!" : "Backup downloaded!");
}

function importBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.parties && data.transactions) {
        state.parties = data.parties;
        state.transactions = data.transactions;
        if (data.settings) state.settings = { ...state.settings, ...data.settings };
        if (data.cashbook) state.cashbook = data.cashbook;

        persistState();
        renderApp();
        showToast(state.settings.lang === 'hi' ? "Backup safalta se restore ho gaya!" : "Backup restored successfully!");
      } else {
        alert("Invalid backup file format!");
      }
    } catch (err) {
      alert("Error reading file: " + err.message);
    }
  };
  reader.readAsText(file);
}

function confirmResetAllData() {
  if (confirm(state.settings.lang === 'hi' ? "Kya aap sach mein pura data delete karna chahte hain? Ye wapas nahi aayega!" : "Reset all data? This cannot be undone!")) {
    requestPinVerification(() => {
      localStorage.clear();
      state.parties = [];
      state.transactions = [];
      state.cashbook = [];
      state.currentPartyId = null;
      renderApp();
      showToast("All data reset!");
    }, "Data reset karne ke liye PIN daalein");
  }
}

// ==========================================
// 12. SETTINGS & PROFILE MANAGEMENT
// ==========================================

function populateSettingsForm() {
  document.getElementById('setting-shop-name').value = state.settings.shopName || '';
  document.getElementById('setting-shop-phone').value = state.settings.shopPhone || '';
  document.getElementById('setting-shop-address').value = state.settings.shopAddress || '';
  document.getElementById('setting-upi-id').value = state.settings.upiId || '';
  document.getElementById('setting-pin-required').checked = state.settings.requirePinOnEntry !== false;

  const defaultByajInp = document.getElementById('setting-default-byaj-rate');
  const defaultOdInp = document.getElementById('setting-default-od-rate');
  if (defaultByajInp) defaultByajInp.value = state.settings.defaultPartyInterestRate ?? 1.0;
  if (defaultOdInp) defaultOdInp.value = state.settings.defaultBankOdRate ?? 13.0;

  updateSecurityIndicators();
}

function saveByajDefaultSettings() {
  const byajRate = parseFloat(document.getElementById('setting-default-byaj-rate').value) || 1.0;
  const odRate = parseFloat(document.getElementById('setting-default-od-rate').value) || 13.0;

  state.settings.defaultPartyInterestRate = byajRate;
  state.settings.defaultBankOdRate = odRate;

  persistState();
  showToast(state.settings.lang === 'hi' ? "Default ब्याज दर व Bank OD दर save हो गई!" : "Default Byaj & Bank OD rates saved!");
}

function saveBusinessSettings() {
  state.settings.shopName = document.getElementById('setting-shop-name').value.trim() || 'Mera Karobar';
  state.settings.shopPhone = document.getElementById('setting-shop-phone').value.trim();
  state.settings.shopAddress = document.getElementById('setting-shop-address').value.trim();

  persistState();
  updateHeaderProfile();
  showToast(state.settings.lang === 'hi' ? "Vyapar profile update ho gayi!" : "Business profile saved!");
}

function saveUpiIdSetting() {
  state.settings.upiId = document.getElementById('setting-upi-id').value.trim();
  persistState();
  showToast(state.settings.lang === 'hi' ? "UPI ID save ho gaya!" : "UPI ID saved!");
}

function openBusinessEditModal() {
  const newName = prompt(state.settings.lang === 'hi' ? "Apni dukaan ya business ka naam likhein:" : "Enter your Shop / Business Name:", state.settings.shopName);
  if (newName && newName.trim()) {
    state.settings.shopName = newName.trim();
    persistState();
    updateHeaderProfile();
  }
}

function updateHeaderProfile() {
  const shopName = state.settings.shopName || "Mera Karobar";
  const headerName = document.getElementById('header-business-name');
  const desktopName = document.getElementById('desktop-shop-name');
  const sidePhone = document.getElementById('side-owner-phone');

  if (headerName) headerName.textContent = shopName;
  if (desktopName) desktopName.textContent = shopName;
  if (sidePhone) sidePhone.textContent = state.settings.shopPhone || '9876543210';
}

// ==========================================
// 13. UI TABS & NAVIGATION
// ==========================================

function switchTab(tabName) {
  state.activeTab = tabName;

  // View containers
  const viewParties = document.getElementById('view-parties');
  const viewCashbook = document.getElementById('view-cashbook');
  const viewReports = document.getElementById('view-reports');
  const viewSettings = document.getElementById('view-settings');
  const viewByaj = document.getElementById('view-byaj');

  if (viewParties) viewParties.classList.toggle('hidden', tabName !== 'parties' && tabName !== 'suppliers');
  if (viewCashbook) viewCashbook.classList.toggle('hidden', tabName !== 'cashbook');
  if (viewReports) viewReports.classList.toggle('hidden', tabName !== 'reports');
  if (viewSettings) viewSettings.classList.toggle('hidden', tabName !== 'settings');
  if (viewByaj) viewByaj.classList.toggle('hidden', tabName !== 'byaj');

  // Desktop sidebar nav
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const activeNav = document.getElementById(`nav-${tabName}`);
  if (activeNav) activeNav.classList.add('active');

  // Mobile bottom nav
  document.querySelectorAll('.mob-nav-item').forEach(el => {
    el.classList.remove('active', 'text-teal-600');
    el.classList.add('text-slate-400');
  });
  const activeMobNav = document.getElementById(`mob-nav-${tabName}`);
  if (activeMobNav) {
    activeMobNav.classList.add('active', 'text-teal-600');
    activeMobNav.classList.remove('text-slate-400');
  }

  // Action based on tab
  if (tabName === 'parties' || tabName === 'suppliers') {
    renderPartiesList();
  } else if (tabName === 'byaj') {
    renderByajView();
  } else if (tabName === 'cashbook') {
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('cashbook-date-filter');
    if (dateInput && !dateInput.value) dateInput.value = today;
    renderCashbook();
  } else if (tabName === 'reports') {
    renderReports();
  } else if (tabName === 'settings') {
    populateSettingsForm();
  }
}

function setFilter(filter) {
  state.currentFilter = filter;
  document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
  const btn = document.getElementById(`filter-${filter}`);
  if (btn) btn.classList.add('active');
  renderPartiesList();
}

function clearSearch() {
  const searchInput = document.getElementById('party-search-input');
  if (searchInput) searchInput.value = '';
  renderPartiesList();
}

// ==========================================
// 14. MODAL & TOAST HELPERS
// ==========================================

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('hidden');
    lucide.createIcons();
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add('hidden');
  }
}

function showToast(msg) {
  const existing = document.getElementById('kb-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'kb-toast';
  toast.className = 'fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/95 backdrop-blur-sm text-white px-5 py-2.5 rounded-2xl text-xs md:text-sm font-semibold shadow-2xl z-70 border border-slate-700 animate-in flex items-center gap-2';
  toast.innerHTML = `<i data-lucide="info" class="w-4 h-4 text-teal-400"></i> <span>${msg}</span>`;
  document.body.appendChild(toast);
  lucide.createIcons();

  setTimeout(() => {
    toast.remove();
  }, 2500);
}

function playSuccessSound() {
  const audio = document.getElementById('audio-success');
  if (audio) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
}

function triggerCelebration() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 }
    });
  }
}

// ==========================================
// 16. BYAJ KHATA & BANK OD COMPARISON ENGINE
// ==========================================

function calculatePeriodDuration(startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);

  if (end <= start) {
    return { months: 0, days: 0, totalDays: 0, timeInMonths: 0, formattedPeriod: "0 days" };
  }

  // Exact calendar difference in days
  const totalDays = Math.round((end - start) / (1000 * 60 * 60 * 24));

  // Calendar month calculation matching the user's screenshot
  let d1 = start.getDate();
  let m1 = start.getMonth();
  let y1 = start.getFullYear();

  let d2 = end.getDate();
  let m2 = end.getMonth();
  let y2 = end.getFullYear();

  let months = (y2 - y1) * 12 + (m2 - m1);
  let days = d2 - d1;

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(y2, m2, 0).getDate();
    days += prevMonthLastDay;
  }

  if (months < 0) {
    months = 0;
    days = totalDays;
  }

  // Exact 30-day month conversion as shown in screenshot: timeInMonths = months + (days / 30)
  const timeInMonths = parseFloat((months + (days / 30)).toFixed(4));

  return {
    months,
    days,
    totalDays,
    timeInMonths,
    formattedPeriod: months > 0
      ? (days > 0 ? `${months} month ${days} days` : `${months} month`)
      : `${days} days`
  };
}

function calculateByajAndOdDetailed(partyId, targetDateStr, customPartyRate, customOdRate) {
  const party = state.parties.find(p => p.id === partyId) || state.parties[0];
  if (!party) {
    return {
      party: { name: 'Grahak' },
      partyMonthlyRate: 1.0,
      bankYearlyOdRate: 13.0,
      targetDate: targetDateStr || new Date().toISOString().split('T')[0],
      periods: [],
      totalGave: 0,
      totalGot: 0,
      netPrincipal: 0,
      totalPartyInterest: 0,
      totalBankCost: 0,
      netArbitrage: 0,
      grandTotalDue: 0
    };
  }

  const partyMonthlyRate = customPartyRate !== null && customPartyRate !== undefined
    ? parseFloat(customPartyRate)
    : (party.interestRate ?? state.settings.defaultPartyInterestRate ?? 1.0);

  const bankYearlyOdRate = customOdRate !== null && customOdRate !== undefined
    ? parseFloat(customOdRate)
    : (state.settings.defaultBankOdRate ?? 13.0);

  const targetDate = targetDateStr || state.byajCalculationDate || new Date().toISOString().split('T')[0];

  // Get transactions for party up to targetDate, sorted by date ascending
  const txs = state.transactions
    .filter(t => t.partyId === party.id && t.date <= targetDate)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  let periods = [];
  let currentPrincipal = 0;
  let totalPartyInterestAccrued = 0;
  let totalBankCostAccrued = 0;
  let totalGave = 0;
  let totalGot = 0;

  if (txs.length === 0) {
    return {
      party,
      partyMonthlyRate,
      bankYearlyOdRate,
      targetDate,
      periods: [],
      totalGave: 0,
      totalGot: 0,
      netPrincipal: 0,
      totalPartyInterest: 0,
      totalBankCost: 0,
      netArbitrage: 0,
      grandTotalDue: 0
    };
  }

  // Iterate through transactions and calculate step-by-step periods
  for (let i = 0; i < txs.length; i++) {
    const tx = txs[i];
    const txAmt = parseFloat(tx.amount) || 0;
    const isGave = tx.type === 'gave';

    if (isGave) {
      totalGave += txAmt;
    } else {
      totalGot += txAmt;
    }

    // Determine the end of this interest-bearing segment:
    // next transaction's date or the targetDate
    const nextDate = (i + 1 < txs.length) ? txs[i + 1].date : targetDate;

    if (isGave) {
      currentPrincipal += txAmt;
    } else {
      // Amount collected from party: reduces principal
      currentPrincipal = Math.max(0, currentPrincipal - txAmt);
    }

    const duration = calculatePeriodDuration(tx.date, nextDate);

    // Interest on the active principal for this period
    let periodPartyInterest = 0;
    let periodBankCost = 0;

    if (currentPrincipal > 0 && duration.totalDays > 0) {
      // Party monthly simple interest: Principal * (Rate/100) * TimeInMonths
      periodPartyInterest = currentPrincipal * (partyMonthlyRate / 100) * duration.timeInMonths;
      // Bank OD yearly simple interest: Principal * (Rate/100) * (totalDays / 365)
      periodBankCost = currentPrincipal * (bankYearlyOdRate / 100) * (duration.totalDays / 365);
    }

    totalPartyInterestAccrued += periodPartyInterest;
    totalBankCostAccrued += periodBankCost;

    const startDateFormatted = new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const nextDateFormatted = new Date(nextDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    periods.push({
      txIndex: i + 1,
      tx,
      isGave,
      amount: txAmt,
      startDate: tx.date,
      nextDate: nextDate,
      startDateFormatted,
      nextDateFormatted,
      activePrincipal: currentPrincipal,
      duration,
      periodPartyInterest,
      periodBankCost,
      periodNetMargin: periodPartyInterest - periodBankCost,
      accumulatedInterestSoFar: totalPartyInterestAccrued,
      accumulatedTotalDue: currentPrincipal + totalPartyInterestAccrued
    });
  }

  const netPrincipal = currentPrincipal;
  const netArbitrage = totalPartyInterestAccrued - totalBankCostAccrued;
  const grandTotalDue = netPrincipal + totalPartyInterestAccrued;

  return {
    party,
    partyMonthlyRate,
    bankYearlyOdRate,
    targetDate,
    periods,
    totalGave,
    totalGot,
    netPrincipal,
    totalPartyInterest: totalPartyInterestAccrued,
    totalBankCost: totalBankCostAccrued,
    netArbitrage,
    grandTotalDue
  };
}

function renderByajView() {
  const container = document.getElementById('view-byaj');
  if (!container) return;

  // Populate party dropdown
  const partySelect = document.getElementById('byaj-party-select');
  if (partySelect) {
    let optionsHtml = '';
    state.parties.forEach(p => {
      optionsHtml += `<option value="${p.id}" ${p.id === (state.byajActivePartyId || state.currentPartyId) ? 'selected' : ''}>${p.name} (${p.phone || 'No phone'})</option>`;
    });
    partySelect.innerHTML = optionsHtml;
  }

  const activePartyId = partySelect?.value || state.byajActivePartyId || state.currentPartyId || (state.parties[0] && state.parties[0].id);
  state.byajActivePartyId = activePartyId;

  // Date picker value
  const dateInput = document.getElementById('byaj-calc-date');
  if (dateInput) {
    if (!state.byajCalculationDate) {
      state.byajCalculationDate = new Date().toISOString().split('T')[0];
    }
    dateInput.value = state.byajCalculationDate;
  }

  // Calculate detailed Byaj & Bank OD
  const result = calculateByajAndOdDetailed(activePartyId, state.byajCalculationDate, state.byajPartyRateOverride, state.byajOdRateOverride);

  // Update Party Name & Rate Header
  const partyNameEl = document.getElementById('byaj-card-party-name');
  const rateDisplayEl = document.getElementById('byaj-card-rate-display');
  const odDisplayEl = document.getElementById('byaj-card-od-display');

  if (partyNameEl) partyNameEl.textContent = result.party.name;
  if (rateDisplayEl) rateDisplayEl.textContent = `${result.partyMonthlyRate}% per Month`;
  if (odDisplayEl) odDisplayEl.textContent = `${result.bankYearlyOdRate}% वार्षिक (Yearly)`;

  // Highlight active rate button
  document.querySelectorAll('.byaj-rate-btn').forEach(btn => {
    const btnRate = parseFloat(btn.textContent);
    btn.classList.toggle('active', btnRate === result.partyMonthlyRate);
  });

  // Update ⚡ Bank OD vs Party Comparison Card
  const compPartyIntEl = document.getElementById('od-comp-party-interest');
  const compBankCostEl = document.getElementById('od-comp-bank-cost');
  const compMarginEl = document.getElementById('od-comp-net-margin');
  const compMarginBox = document.getElementById('od-comp-margin-box');
  const marginBadge = document.getElementById('od-margin-badge');
  const analysisText = document.getElementById('od-analysis-text');

  if (compPartyIntEl) compPartyIntEl.textContent = `₹${result.totalPartyInterest.toFixed(2)}`;
  if (compBankCostEl) compBankCostEl.textContent = `₹${result.totalBankCost.toFixed(2)}`;

  const isProfit = result.netArbitrage >= 0;
  if (compMarginEl) compMarginEl.textContent = `${isProfit ? '+' : ''} ₹${result.netArbitrage.toFixed(2)}`;

  if (marginBadge) {
    if (isProfit) {
      marginBadge.textContent = "मुनाफ़े में हैं (Net Profit)";
      marginBadge.className = "px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-slate-950 uppercase tracking-wide";
    } else {
      marginBadge.textContent = "नुकसान में हैं (Loss Warning)";
      marginBadge.className = "px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white uppercase tracking-wide";
    }
  }

  if (compMarginBox) {
    if (isProfit) {
      compMarginBox.className = "bg-emerald-950/60 border border-emerald-500/40 rounded-2xl p-3";
    } else {
      compMarginBox.className = "bg-rose-950/60 border border-rose-500/40 rounded-2xl p-3";
    }
  }

  if (analysisText) {
    if (isProfit) {
      analysisText.innerHTML = `<strong>अपन मुनाफे में हैं:</strong> Bank OD से ${result.bankYearlyOdRate}% वार्षिक पर पैसा लेकर पार्टी को ${result.partyMonthlyRate}% मासिक (${(result.partyMonthlyRate * 12).toFixed(1)}% वार्षिक) पर दिया — <strong>₹${result.netArbitrage.toFixed(2)}</strong> का शुद्ध लाभ हो रहा है!`;
    } else {
      analysisText.innerHTML = `<strong>चेतावनी:</strong> पार्टी ब्याज दर (${result.partyMonthlyRate}% मासिक = ${(result.partyMonthlyRate * 12).toFixed(1)}% वार्षिक) बैंक OD लागत (${result.bankYearlyOdRate}% वार्षिक) से कम है! आपको <strong>₹${Math.abs(result.netArbitrage).toFixed(2)}</strong> का नुकसान हो रहा है।`;
    }
  }

  // Update Timeline Cards (Matching Screenshot)
  const timelineContainer = document.getElementById('byaj-timeline-container');
  if (timelineContainer) {
    if (result.periods.length === 0) {
      timelineContainer.innerHTML = `
        <div class="bg-white rounded-2xl p-8 border border-slate-200 text-center text-slate-400 text-sm">
          <i data-lucide="receipt" class="w-10 h-10 mx-auto text-slate-300 mb-2"></i>
          <p class="font-bold text-slate-700">इस पार्टी के लिए अभी कोई लेनदेन (Transaction) नहीं है</p>
          <p class="text-xs text-slate-400 mt-1">खाते में जाकर 'आपने दिए' या 'आपको मिले' एंट्री जोड़ें</p>
        </div>
      `;
    } else {
      let timelineHtml = '';
      result.periods.forEach(p => {
        timelineHtml += `
          <div class="byaj-period-card">
            <!-- Period Header (Salmon Box from Screenshot) -->
            <div class="byaj-period-header">
              <span>${p.startDateFormatted}</span>
              <span>${p.txIndex}. ${p.isGave ? 'आपने दिए' : 'आपको मिले'} ₹ ${p.amount.toLocaleString('en-IN')}</span>
            </div>

            <!-- Inner White Card with Step-by-Step Breakdown (Screenshot) -->
            <div class="byaj-period-inner space-y-2">
              <div class="font-bold text-slate-800">₹ ${p.amount.toLocaleString('en-IN')} ${p.isGave ? 'मूलधन राशि' : 'जमा रकम'}</div>
              <div class="text-xs text-slate-500">₹ ${p.periodPartyInterest.toFixed(2)} ब्याज की रकम</div>
              <div class="text-[11px] text-slate-400 italic">Note: Additional interest is not applied on received interest.</div>

              <!-- समय का हिसाब -->
              <div class="pt-2 border-t border-slate-100">
                <div class="font-black text-xs text-slate-700 mb-1">समय का हिसाब</div>
                <div class="text-xs text-indigo-700 font-semibold">${p.startDateFormatted} - ${p.nextDateFormatted}</div>
                ${p.duration.months > 0 ? `
                  <div class="text-xs text-slate-600">
                    ${p.startDateFormatted} - ${p.nextDateFormatted} = <strong>${p.duration.months} month</strong>
                  </div>
                  <div class="text-xs text-slate-600">
                    + ${p.duration.days} days
                  </div>
                ` : ''}
                <div class="text-xs font-bold text-slate-800 mt-1">
                  कुल: ${p.duration.formattedPeriod}
                </div>
                <div class="text-xs font-mono text-slate-700 bg-slate-50 p-1.5 rounded-lg border border-slate-200 mt-1">
                  समय = ${p.duration.months} + (${p.duration.days}/30) = <strong>${p.duration.timeInMonths.toFixed(2)} months</strong>
                </div>
                <div class="text-xs font-mono font-bold text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200 mt-1">
                  मूलधन पर ब्याज = ${p.activePrincipal.toFixed(2)} × ${(result.partyMonthlyRate / 100).toFixed(4)} × ${p.duration.timeInMonths.toFixed(2)} = <strong>₹ ${p.periodPartyInterest.toFixed(2)}</strong>
                </div>
              </div>

              <!-- Subtotals (Screenshot Style) -->
              <div class="pt-2 border-t border-slate-100 space-y-0.5 text-xs">
                <div class="flex justify-between">
                  <span class="text-slate-500">मूलधन राशि</span>
                  <span class="font-bold text-slate-800">= ₹ ${p.activePrincipal.toFixed(2)}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">कुल ब्याज</span>
                  <span class="font-bold text-emerald-700">= ₹ ${p.periodPartyInterest.toFixed(2)}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">कुल रकम</span>
                  <span class="font-bold text-slate-800">= ₹ ${p.activePrincipal.toFixed(2)}</span>
                </div>
                <div class="flex justify-between font-black text-slate-900 pt-1 border-t border-dashed border-slate-200">
                  <span>कुल मिलाकर</span>
                  <span class="text-indigo-900">= ₹ ${(p.activePrincipal + p.periodPartyInterest).toFixed(2)}</span>
                </div>
                <div class="text-[11px] text-slate-500 pt-1">
                  + ₹ ${p.activePrincipal.toFixed(2)} मूलधन बैलेंस पर<br>
                  + ₹ ${p.periodPartyInterest.toFixed(2)} ब्याज की रकम पर
                </div>
              </div>

              <!-- Bank OD Cost Comparison for this segment -->
              <div class="pt-2 border-t border-dashed border-slate-200 flex flex-wrap items-center justify-between gap-1 text-[11px] bg-slate-50 p-2 rounded-xl">
                <div class="text-slate-600">
                  🏦 Bank OD लागत (${result.bankYearlyOdRate}% वार्षिक): <strong class="text-rose-600">₹ ${p.periodBankCost.toFixed(2)}</strong> (${p.duration.totalDays} दिन)
                </div>
                <div class="font-bold ${p.periodNetMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'}">
                  📊 शुद्ध लाभ: ${p.periodNetMargin >= 0 ? '+' : ''} ₹ ${p.periodNetMargin.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        `;
      });
      timelineContainer.innerHTML = timelineHtml;
    }
  }

  // Update Blue Summary Card (Screenshot Style)
  const targetDateFmt = new Date(result.targetDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const sumDate1 = document.getElementById('byaj-sum-date');
  const sumDate2 = document.getElementById('byaj-sum-date-2');
  const sumPrinTop = document.getElementById('byaj-sum-prin-top');
  const sumNetPrin = document.getElementById('byaj-sum-net-prin');
  const sumNetInt = document.getElementById('byaj-sum-net-int');
  const sumGrandTotal = document.getElementById('byaj-sum-grand-total');

  if (sumDate1) sumDate1.textContent = targetDateFmt;
  if (sumDate2) sumDate2.textContent = targetDateFmt;
  if (sumPrinTop) sumPrinTop.textContent = `+ ${result.netPrincipal.toFixed(1)}`;
  if (sumNetPrin) sumNetPrin.textContent = `+ ₹ ${result.netPrincipal.toLocaleString('en-IN')}`;
  if (sumNetInt) sumNetInt.textContent = `+ ₹ ${result.totalPartyInterest.toFixed(2)}`;
  if (sumGrandTotal) sumGrandTotal.textContent = `₹ ${result.grandTotalDue.toFixed(2)}`;

  // Update खाते का सारांश (Bottom Card)
  const totalGaveEl = document.getElementById('byaj-card-total-gave');
  const totalGotEl = document.getElementById('byaj-card-total-got');
  const totalIntEl = document.getElementById('byaj-card-total-interest');
  const totalMarginEl = document.getElementById('byaj-card-total-margin');

  if (totalGaveEl) totalGaveEl.textContent = `₹ ${result.totalGave.toLocaleString('en-IN')}`;
  if (totalGotEl) totalGotEl.textContent = `₹ ${result.totalGot.toLocaleString('en-IN')}`;
  if (totalIntEl) totalIntEl.textContent = `₹ ${result.totalPartyInterest.toFixed(2)}`;
  if (totalMarginEl) totalMarginEl.textContent = `${isProfit ? '+' : ''} ₹ ${result.netArbitrage.toFixed(2)}`;

  lucide.createIcons();
}

function openPartyByajDetail(partyId) {
  state.byajActivePartyId = partyId;
  state.byajPartyRateOverride = null;
  state.byajOdRateOverride = null;
  switchTab('byaj');
}

function setByajDateToday() {
  state.byajCalculationDate = new Date().toISOString().split('T')[0];
  renderByajView();
}

function handleByajDateChange() {
  const dateInput = document.getElementById('byaj-calc-date');
  if (dateInput && dateInput.value) {
    state.byajCalculationDate = dateInput.value;
    renderByajView();
  }
}

function handleByajPartySelect(partyId) {
  state.byajActivePartyId = partyId;
  state.byajPartyRateOverride = null;
  renderByajView();
}

function setByajPartyRate(rate) {
  state.byajPartyRateOverride = rate;
  renderByajView();
  showToast(`Party Byaj Dar: ${rate}% प्रतिमाह सेट हो गई!`);
}

function promptCustomPartyRate() {
  const current = state.byajPartyRateOverride ?? 1.0;
  const val = prompt("पार्टी ब्याज दर (% प्रतिमाह / Monthly) दर्ज करें:", current);
  if (val !== null && !isNaN(parseFloat(val))) {
    setByajPartyRate(parseFloat(val));
  }
}

function setByajOdRate(rate) {
  state.byajOdRateOverride = rate;
  renderByajView();
  showToast(`Bank OD दर: ${rate}% वार्षिक सेट हो गई!`);
}

function promptCustomOdRate() {
  const current = state.byajOdRateOverride ?? 13.0;
  const val = prompt("Bank OD लागत दर (% वार्षिक / Yearly) दर्ज करें:", current);
  if (val !== null && !isNaN(parseFloat(val))) {
    setByajOdRate(parseFloat(val));
  }
}

function shareByajWhatsApp() {
  const partyId = state.byajActivePartyId || state.currentPartyId || (state.parties[0] && state.parties[0].id);
  const result = calculateByajAndOdDetailed(partyId, state.byajCalculationDate, state.byajPartyRateOverride, state.byajOdRateOverride);
  if (!result || !result.party) return;

  const targetDateFmt = new Date(result.targetDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  let msg = `*ब्याज सहित हिसाब का विवरण*\n` +
    `_${state.settings.shopName || "Mera Karobar"}_\n\n` +
    `👤 *Grahak:* ${result.party.name}\n` +
    `📅 *Hisab Ki Tareekh:* ${targetDateFmt}\n` +
    `📈 *Byaj Dar:* ${result.partyMonthlyRate}% per Month\n\n` +
    `--------------------------------\n` +
    `💵 *Kul Muldhan (Principal):* ₹${result.netPrincipal.toLocaleString('en-IN')}\n` +
    `💰 *Kul Byaj (Interest):* ₹${result.totalPartyInterest.toFixed(2)}\n` +
    `👉 *KUL BAKI RAKAM (LENA):* ₹${result.grandTotalDue.toFixed(2)}\n` +
    `--------------------------------\n\n`;

  if (result.periods.length > 0) {
    msg += `*Avadhi Ka Hisab:*\n`;
    result.periods.forEach(p => {
      msg += `• ${p.startDateFormatted} - ${p.nextDateFormatted}: ${p.duration.formattedPeriod} (Byaj: ₹${p.periodPartyInterest.toFixed(2)})\n`;
    });
    msg += `\n`;
  }

  msg += `UPI ID for Payment: ${state.settings.upiId || ''}\n` +
    `Dhanyawad!\n_${state.settings.shopName || ''}_`;

  const phone = result.party.phone ? result.party.phone.replace(/\D/g, '') : '';
  const url = phone.length >= 10
    ? `https://api.whatsapp.com/send?phone=91${phone}&text=${encodeURIComponent(msg)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;

  window.open(url, '_blank');
}

// ==========================================
// 15. INITIALIZATION
// ==========================================

function renderApp() {
  updateHeaderProfile();
  applyTranslations();
  renderOverviewCards();
  renderPartiesList();
  if (state.parties.length > 0 && !state.currentPartyId) {
    // Select first party automatically on desktop
    if (window.innerWidth >= 768) {
      selectParty(state.parties[0].id);
    }
  } else if (state.currentPartyId) {
    renderSelectedPartyView();
  }
  updateSecurityIndicators();
}

window.addEventListener('DOMContentLoaded', () => {
  renderApp();
  lucide.createIcons();

  // Initialize Firebase Cloud Database
  initFirebase();

  // Register service worker if supported
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
