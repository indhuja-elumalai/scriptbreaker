/**
 * Quick-check strings in four languages. English is the default; the rest
 * help elderly users who are more comfortable in their own language.
 * Next-move warnings are keyed by script stage so they work offline too.
 */
export const LANGS = {
  en: { label: 'English', speech: 'en-IN' },
  hi: { label: 'हिन्दी', speech: 'hi-IN' },
  kn: { label: 'ಕನ್ನಡ', speech: 'kn-IN' },
  ta: { label: 'தமிழ்', speech: 'ta-IN' },
};

export const STRINGS = {
  en: {
    title: 'Tap what the caller said',
    b1: 'Police, CBI or bank', b2: '"It\'s me, your child"', b3: 'Arrest, case or blocked',
    b4: '"Don\'t tell anyone"', b5: 'Send money', b6: 'OTP, Aadhaar or an app',
    safe: 'No danger signs yet', watch: 'Be careful', danger: 'This is a scam. Hang up.',
    next: 'Next they will say', alert: 'Alert my family', call1930: 'Call 1930',
    verify: 'Could it be real? Call them yourself on their own number.',
    lost: 'Clicked a link, shared an OTP or paid?', number: 'Number that called you (optional)',
    lostTitle: 'Act now. The first hour matters most.',
    hit: '✓ Predicted. This is a scam script.',
    autoAlert: 'Alerting {name} in {n} seconds…', cancel: 'Cancel',
    say: 'Or say it in your own words', listening: 'Listening… speak now',
    stage: {
      authority: 'They will claim to be police, a bank or a relative.',
      fear: 'They will accuse you or scare you, and rush you.',
      isolation: 'They will say: stay on the call, tell no one.',
      extraction: 'They will ask for money, an OTP, Aadhaar or an app.',
    },
  },
  hi: {
    title: 'कॉल करने वाले ने जो कहा, उस पर टैप करें',
    b1: 'पुलिस, CBI या बैंक', b2: '"मैं आपका बच्चा हूँ"', b3: 'गिरफ़्तारी, केस या अकाउंट बंद',
    b4: '"किसी को मत बताना"', b5: 'पैसे भेजो', b6: 'OTP, आधार या ऐप',
    safe: 'अभी कोई ख़तरा नहीं दिखा', watch: 'सावधान रहें', danger: 'यह धोखा है। फ़ोन काट दें।',
    next: 'अब वे कहेंगे', alert: 'परिवार को बताएँ', call1930: '1930 पर कॉल करें',
    verify: 'असली हो सकता है? ख़ुद उनके अपने नंबर पर कॉल करें।',
    lost: 'लिंक दबाया, OTP बताया या पैसे भेजे?', number: 'किस नंबर से कॉल आया (वैकल्पिक)',
    lostTitle: 'अभी कदम उठाएँ। पहला घंटा सबसे ज़रूरी है।',
    hit: '✓ पहले ही बता दिया था। यह धोखे की स्क्रिप्ट है।',
    autoAlert: '{n} सेकंड में {name} को अलर्ट भेजा जा रहा है…', cancel: 'रद्द करें',
    say: 'या अपने शब्दों में बोलें', listening: 'सुन रहे हैं… अब बोलें',
    stage: {
      authority: 'वे ख़ुद को पुलिस, बैंक या रिश्तेदार बताएँगे।',
      fear: 'वे आप पर इल्ज़ाम लगाएँगे, डराएँगे और जल्दी करवाएँगे।',
      isolation: 'वे कहेंगे: फ़ोन मत काटो, किसी को मत बताओ।',
      extraction: 'वे पैसे, OTP, आधार या ऐप माँगेंगे।',
    },
  },
  kn: {
    title: 'ಕರೆ ಮಾಡಿದವರು ಹೇಳಿದ್ದನ್ನು ಒತ್ತಿ',
    b1: 'ಪೊಲೀಸ್, CBI ಅಥವಾ ಬ್ಯಾಂಕ್', b2: '"ನಾನು ನಿಮ್ಮ ಮಗು"', b3: 'ಬಂಧನ, ಕೇಸ್ ಅಥವಾ ಖಾತೆ ಬ್ಲಾಕ್',
    b4: '"ಯಾರಿಗೂ ಹೇಳಬೇಡಿ"', b5: 'ಹಣ ಕಳುಹಿಸಿ', b6: 'OTP, ಆಧಾರ್ ಅಥವಾ ಆ್ಯಪ್',
    safe: 'ಇನ್ನೂ ಅಪಾಯದ ಸೂಚನೆ ಇಲ್ಲ', watch: 'ಎಚ್ಚರಿಕೆ', danger: 'ಇದು ಮೋಸ. ಕರೆ ಕಟ್ ಮಾಡಿ.',
    next: 'ಮುಂದೆ ಅವರು ಹೇಳುವುದು', alert: 'ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸಿ', call1930: '1930 ಗೆ ಕರೆ ಮಾಡಿ',
    verify: 'ನಿಜವಿರಬಹುದೇ? ಅವರ ಸ್ವಂತ ನಂಬರ್‌ಗೆ ನೀವೇ ಕರೆ ಮಾಡಿ.',
    lost: 'ಲಿಂಕ್ ಒತ್ತಿದಿರಾ, OTP ಹೇಳಿದಿರಾ ಅಥವಾ ಹಣ ಕಳುಹಿಸಿದಿರಾ?', number: 'ಕರೆ ಬಂದ ನಂಬರ್ (ಐಚ್ಛಿಕ)',
    lostTitle: 'ಈಗಲೇ ಕ್ರಮ ಕೈಗೊಳ್ಳಿ. ಮೊದಲ ಗಂಟೆ ಮುಖ್ಯ.',
    hit: '✓ ಮೊದಲೇ ಹೇಳಿದ್ದೆವು. ಇದು ಮೋಸದ ಸ್ಕ್ರಿಪ್ಟ್.',
    autoAlert: '{n} ಸೆಕೆಂಡುಗಳಲ್ಲಿ {name} ಅವರಿಗೆ ತಿಳಿಸಲಾಗುತ್ತಿದೆ…', cancel: 'ರದ್ದುಮಾಡಿ',
    say: 'ಅಥವಾ ನಿಮ್ಮ ಮಾತಿನಲ್ಲಿ ಹೇಳಿ', listening: 'ಕೇಳುತ್ತಿದ್ದೇವೆ… ಈಗ ಮಾತನಾಡಿ',
    stage: {
      authority: 'ಅವರು ಪೊಲೀಸ್, ಬ್ಯಾಂಕ್ ಅಥವಾ ಸಂಬಂಧಿ ಎಂದು ಹೇಳುತ್ತಾರೆ.',
      fear: 'ಅವರು ನಿಮ್ಮನ್ನು ಹೆದರಿಸಿ ಅವಸರ ಮಾಡುತ್ತಾರೆ.',
      isolation: 'ಕರೆ ಕಟ್ ಮಾಡಬೇಡಿ, ಯಾರಿಗೂ ಹೇಳಬೇಡಿ ಎನ್ನುತ್ತಾರೆ.',
      extraction: 'ಹಣ, OTP, ಆಧಾರ್ ಅಥವಾ ಆ್ಯಪ್ ಕೇಳುತ್ತಾರೆ.',
    },
  },
  ta: {
    title: 'அழைத்தவர் சொன்னதைத் தட்டுங்கள்',
    b1: 'போலீஸ், CBI அல்லது வங்கி', b2: '"நான் உங்கள் பிள்ளை"', b3: 'கைது, வழக்கு அல்லது கணக்கு முடக்கம்',
    b4: '"யாரிடமும் சொல்லாதீர்கள்"', b5: 'பணம் அனுப்புங்கள்', b6: 'OTP, ஆதார் அல்லது ஆப்',
    safe: 'இதுவரை ஆபத்து அறிகுறி இல்லை', watch: 'கவனமாக இருங்கள்', danger: 'இது மோசடி. அழைப்பைத் துண்டியுங்கள்.',
    next: 'அடுத்து அவர்கள் சொல்வது', alert: 'குடும்பத்துக்குத் தெரிவியுங்கள்', call1930: '1930-ஐ அழையுங்கள்',
    verify: 'உண்மையாக இருக்குமா? அவர்களின் சொந்த எண்ணுக்கு நீங்களே அழையுங்கள்.',
    lost: 'லிங்கைத் தட்டினீர்களா, OTP சொன்னீர்களா, பணம் அனுப்பினீர்களா?', number: 'அழைத்த எண் (விருப்பம்)',
    lostTitle: 'உடனே செயல்படுங்கள். முதல் ஒரு மணி நேரம் முக்கியம்.',
    hit: '✓ முன்பே சொன்னோம். இது மோசடி ஸ்கிரிப்ட்.',
    autoAlert: '{n} விநாடிகளில் {name}-க்கு தெரிவிக்கப்படும்…', cancel: 'ரத்து',
    say: 'அல்லது உங்கள் வார்த்தைகளில் சொல்லுங்கள்', listening: 'கேட்கிறோம்… இப்போது பேசுங்கள்',
    stage: {
      authority: 'அவர்கள் போலீஸ், வங்கி அல்லது உறவினர் என்று சொல்வார்கள்.',
      fear: 'உங்களை மிரட்டி அவசரப்படுத்துவார்கள்.',
      isolation: 'அழைப்பைத் துண்டிக்காதீர்கள், யாரிடமும் சொல்லாதீர்கள் என்பார்கள்.',
      extraction: 'பணம், OTP, ஆதார் அல்லது ஆப் கேட்பார்கள்.',
    },
  },
};

export function getLang() {
  try { return localStorage.getItem('sb-lang') || 'en'; } catch { return 'en'; }
}
export function setLang(code) {
  try { localStorage.setItem('sb-lang', code); } catch { /* ignore */ }
}
