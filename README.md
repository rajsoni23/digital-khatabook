# 📱 Digital KhataBook (स्मार्ट डिजिटल बही-खाता)

Ek modern, responsive aur secure Digital Ledger (Bahi Khata) Web Application jo **Desktop par professional dual-pane dashboard** ki tarah kaam karta hai aur **Mobile par 100% native Khatabook app** ki tarah khulta hai.

---

## 🌟 Key Highlights & Features

### 1. 🔒 Har Entry Par Passcode / PIN Suraksha (Passcode Security)
- **Har entry par PIN prompt**: Naya udhaar ya jama save karte waqt, edit ya delete karte waqt 4-digit PIN verify karta hai.
- **Customizable PIN**: Settings mein jaakar kabhi bhi PIN badal sakte hain (Default PIN: `1234`).
- **Tactile Virtual Keypad + Keyboard Support**: Mobile ke liye haptic touch keypad aur desktop physical keyboard dono support karta hai. Shaking animation on wrong PIN.
- **PIN Requirement Toggle**: Settings se chahein toh har entry par PIN verify feature on ya off bhi kar sakte hain.

### 2. 📲 Instant WhatsApp & Receipt Slip Sharing (डिजिटल पर्ची)
- **1-Click WhatsApp Notification**: Entry save hote hi customer ke WhatsApp par pre-filled respectful Hindi/English message bhej sakte hain.
- **Digital Receipt Parchi (Voucher)**: Beautiful receipt slip generate hoti hai with shop name, date, amount, and net remaining balance.
- **Slip Image Download (PNG)**: Receipt slip ko image ke roop mein download karne ka button.
- **Native Share (SMS/Apps)**: Phone ke native share drawer se kisi bhi app par parchi share karne ki suvidha.

### 3. ⚡ Dynamic UPI QR Code Payment
- Dukandaar apna UPI ID (GPay, PhonePe, Paytm, BHIM) setup kar sakte hain.
- Grahak ke net balance ke hisab se **automatic dynamic UPI QR Code** generate hota hai.
- Grahak turant scan karke online payment bhej sakta hai.

### 4. 📈 ब्याज खाता & Bank OD तुलना (Interest & OD Arbitrage Calculator)
- **मासिक ब्याज गणना (% per Month)**: 1%, 1.5%, 2%, 3% या कस्टम दर पर समय का सटीक हिसाब (महीने + दिन ÷ 30).
- **दिए गए पैसे व आंशिक वसूली का हिसाब**: जब पार्टी से पैसा वापस (कलेक्ट) होता है तो ब्याज व मूलधन सेटल होकर आगे के बचे मूलधन पर ब्याज चलता है.
- **⚡ Bank OD Limit तुलना (13% वार्षिक)**: बैंक OD लिमिट से पैसा उठाकर पार्टी को ब्याज पर देने पर आपकी बैंक लागत कितनी बनी और आपका **शुद्ध मुनाफ़ा (Net Profit / Margin)** कितना बना — इसका लाइव कम्पेरिज़न (किधर जा रहे हैं हम?).
- **सटीक हिसाब विवरण स्क्रीन (Screenshot Match)**: मूलधन हिसाब, ब्याज हिसाब, कुल बाकी रकम और खाते का सारांश.
- **WhatsApp ब्याज पर्ची**: ग्राहक को पूरी अवधि, दर व ब्याज सहित पर्ची एक क्लिक में भेजें.

### 4. 📱 Desktop & Mobile Responsive (PWA App Feel)
- **Desktop Layout**: Wide screen par 2-column view (Left side mein parties & overview, right side mein detailed ledger timeline & action buttons).
- **Mobile App Layout**: Bottom navigation bar (Grahak, Rojnamcha, Reports, Settings), sticky green & red buttons ("Aapne Diye" aur "Aapko Mile").
- **PWA (Progressive Web App)**: Android aur iOS par "Add to Home Screen" karke bina browser bar ke full app ki tarah chala sakte hain.

### 5. 🎤 Voice Entry (बोल कर एंट्री भरें)
- Speech recognition mic button ke zariye bol kar amount ya remark likh sakte hain (Hindi aur English dono support).

### 6. 📔 Daily Cashbook (दैनिक रोज़नामचा)
- Dukaan ka dainik Cash IN aur Cash OUT hisab alag se maintain karein.
- Aaj ka Total Cash In, Total Cash Out aur Net In-Hand balance track karein.

### 7. 🌐 Multi-Language (हिंदी & English)
- 1-Click mein puri app ki bhasha Hindi aur English ke beech badlein.

### 8. ☁️ Firebase Cloud Database (Real-time Cloud Sync)
- **Live Cloud Sync**: Firebase Firestore (`byajkhata-815bc`) se connect hai — mobile aur computer dono par real-time bina kisi manual refresh ke hisab sync hota hai.
- **Offline + Cloud Dual Architecture**: Internet na hone par bhi offline chalta hai aur internet aate hi cloud par automatic sync ho jata hai.
- **MongoDB Ready**: Schema clean JSON documents mein structured hai, jise aage chal kar aasani se MongoDB / Node.js backend par migrate kiya ja sakta hai.

### 9. 💾 100% Offline-First & Data Backup (JSON & Excel)
- Saara data browser ke `localStorage` mein surakshit rehta hai (bina internet ke bhi kaam karta hai).
- **1-Click JSON Backup & Restore**: Apna poora data download karke surakshit rakh sakte hain aur naye phone/computer par restore kar sakte hain.
- **Excel / CSV Report**: Sabhi entries ko Excel sheet mein download karein.

---

## 🚀 Kaise Start Karein (How to Run)

### Method 1: Local Server Se Run Karein
Terminal ya PowerShell mein ye command chalayein:

```bash
cd "C:\Users\ravi\.gemini\antigravity\scratch\digital-khatabook"
node server.js
```

Phir apne browser mein open karein:
- **Desktop/Laptop par**: `http://localhost:3000`
- **Mobile Phone par**: `http://<Aapke-PC-Ka-IP>:3000` (Jab mobile aur PC ek hi Wi-Fi se connected hon)

---

## 🔑 Default Credentials
- **Security PIN**: `1234` (Ise Settings mein jaakar change kar sakte hain)
