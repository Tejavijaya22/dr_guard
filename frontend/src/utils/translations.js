export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

export const TRANSLATIONS = {
  en: {
    appName: 'DR-Guard',
    tagline: 'Privacy-Preserving DR Screening',
    disclaimerShort: 'DR-Guard is a research and education tool, not a medical device.',
    disclaimerFull:
      'DR-Guard is an educational and research prototype designed to demonstrate diabetic retinopathy screening support using artificial intelligence. It is not a medical device and must not be used as a substitute for professional examination or diagnosis by a qualified ophthalmologist.',
    navGroups: {
      main: 'Main',
      workflow: 'Screening Workflow',
      dashboards: 'Dashboards',
      privacyAi: 'Privacy-Preserving AI',
      additional: 'Additional',
    },
    nav: {
      home: 'Home',
      about: 'About',
      upload: 'Image Upload',
      camera: 'Live Camera Capture',
      quality: 'Quality Assessment',
      prediction: 'DR Prediction',
      gradcam: 'Grad-CAM Heatmap',
      bilateral: 'Bilateral Comparison',
      progression: 'Progression Tracking',
      history: 'Examination History',
      reports: 'PDF Report',
      patientDashboard: 'Patient Dashboard',
      patientProfile: 'My Profile',
      doctorDashboard: 'Doctor Dashboard',
      doctorReview: 'Doctor Case Review',
      hospitalDashboard: 'Hospital Dashboard',
      federatedLearning: 'Federated Learning',
      differentialPrivacy: 'Differential Privacy',
      modelPerformance: 'Model Performance',
      adminDashboard: 'Admin Dashboard',
      userManagement: 'User Management',
      examManagement: 'Examination Management',
      auditLogs: 'Audit Logs',
      assistant: 'Medical Information Assistant',
      settings: 'Settings',
      aboutDisclaimers: 'About & Disclaimers',
    },
    actions: {
      signIn: 'Sign In',
      createAccount: 'Create Account',
      signOut: 'Sign out',
      newScreening: 'New Screening',
      uploadImage: 'Upload Retinal Image',
      captureImage: 'Capture Image',
      retake: 'Retake',
      useImage: 'Use This Image',
      runQuality: 'Run Quality Assessment',
      runPrediction: 'Run DR Prediction',
      downloadPdf: 'Download PDF Report',
      readAloud: 'Read Explanation Aloud',
      stopReading: 'Stop Reading',
      saveChanges: 'Save Changes',
    },
    qualityStatuses: {
      Good: 'Good',
      Acceptable: 'Acceptable',
      Poor: 'Poor',
      Unsuitable: 'Unsuitable',
    },
    drGrades: {
      0: 'No DR (Grade 0)',
      1: 'Mild NPDR (Grade 1)',
      2: 'Moderate NPDR (Grade 2)',
      3: 'Severe NPDR (Grade 3)',
      4: 'Proliferative DR (Grade 4)',
    },
    eyes: {
      OD: 'Right Eye (OD)',
      OS: 'Left Eye (OS)',
    },
    guidance: {
      title: 'Smart Retinal Image Capture Guidance',
      items: [
        'Use a compatible retinal/fundus camera or ophthalmic lens adapter.',
        'Ensure uniform illumination without bright corneal glare or dark shadows.',
        'Keep the image sharply focused on retinal blood vessels and the optic disc.',
        'Avoid hand motion or blinking blur during capture.',
        'Center the macula and optic disc inside the viewing frame.',
        'Carefully confirm Right Eye (OD) or Left Eye (OS) before submitting.',
      ],
    },
  },
  te: {
    appName: 'DR-Guard',
    tagline: 'గోప్యత-సంరక్షిత డయాబెటిక్ రెటినోపతి స్క్రీనింగ్',
    disclaimerShort: 'DR-Guard ఒక పరిశోధన మరియు విద్యా సాధనం మాత్రమే, వైద్య పరికరం కాదు.',
    disclaimerFull:
      'DR-Guard అనేది కృత్రిమ మేధస్సు సహాయంతో డయాబెటిక్ రెటినోపతి స్క్రీనింగ్ మద్దతును చూపించే విద్యా మరియు పరిశోధన నమూనా. ఇది వైద్య పరికరం కాదు మరియు అర్హత గల నేత్ర వైద్యుని పరీక్ష లేదా రోగ నిర్ధారణకు ప్రత్యామ్నాయంగా ఉపయోగించకూడదు.',
    navGroups: {
      main: 'ప్రధానం',
      workflow: 'స్క్రీనింగ్ దశలు',
      dashboards: 'డాష్‌బోర్డులు',
      privacyAi: 'గోప్యత-సంరక్షిత AI',
      additional: 'అదనపు విభాగాలు',
    },
    nav: {
      home: 'హోమ్',
      about: 'గురించి',
      upload: 'చిత్రం అప్‌లోడ్',
      camera: 'లైవ్ కెమెరా క్యాప్చర్',
      quality: 'నాణ్యత అంచనా',
      prediction: 'DR అంచనా',
      gradcam: 'Grad-CAM హీట్‌మ్యాప్',
      bilateral: 'రెండు కళ్ల పోలిక',
      progression: 'మార్పుల ట్రాకింగ్',
      history: 'పరీక్షల చరిత్ర',
      reports: 'PDF నివేదిక',
      patientDashboard: 'రోగి డాష్‌బోర్డ్',
      patientProfile: 'నా ప్రొఫైల్',
      doctorDashboard: 'వైద్యుల డాష్‌బోర్డ్',
      doctorReview: 'వైద్యుల సమీక్ష',
      hospitalDashboard: 'ఆసుపత్రి డాష్‌బోర్డ్',
      federatedLearning: 'ఫెడరేటెడ్ లెర్నింగ్',
      differentialPrivacy: 'డిఫరెన్షియల్ ప్రైవసీ',
      modelPerformance: 'మోడల్ పనితీరు',
      adminDashboard: 'అడ్మిన్ డాష్‌బోర్డ్',
      userManagement: 'వినియోగదారుల నిర్వహణ',
      examManagement: 'పరీక్షల నిర్వహణ',
      auditLogs: 'ఆడిట్ లాగ్స్',
      assistant: 'వైద్య సమాచార సహాయకుడు',
      settings: 'సెట్టింగ్స్',
      aboutDisclaimers: 'గురించి & నిరాకరణలు',
    },
    actions: {
      signIn: 'సైన్ ఇన్',
      createAccount: 'ఖాతా సృష్టించండి',
      signOut: 'సైన్ అవుట్',
      newScreening: 'కొత్త స్క్రీనింగ్',
      uploadImage: 'రెటీనా చిత్రం అప్‌లోడ్',
      captureImage: 'చిత్రం తీయండి',
      retake: 'మళ్లీ తీయండి',
      useImage: 'ఈ చిత్రాన్ని ఉపయోగించండి',
      runQuality: 'నాణ్యత పరీక్షించండి',
      runPrediction: 'DR అంచనా వేయండి',
      downloadPdf: 'PDF నివేదిక డౌన్‌లోడ్',
      readAloud: 'వివరణను చదివి వినిపించండి',
      stopReading: 'చదవడం ఆపండి',
      saveChanges: 'మార్పులు సేవ్ చేయండి',
    },
    qualityStatuses: {
      Good: 'మంచిది (Good)',
      Acceptable: 'ఆమోదయోగ్యం (Acceptable)',
      Poor: 'బలహీనమైనది (Poor)',
      Unsuitable: 'తగనిది (Unsuitable)',
    },
    drGrades: {
      0: 'No DR (గ్రేడ్ 0 — DR లేదు)',
      1: 'Mild NPDR (గ్రేడ్ 1 — స్వల్పం)',
      2: 'Moderate NPDR (గ్రేడ్ 2 — మధ్యస్థం)',
      3: 'Severe NPDR (గ్రేడ్ 3 — తీవ్రం)',
      4: 'Proliferative DR (గ్రేడ్ 4 — ప్రొలిఫెరేటివ్ DR)',
    },
    eyes: {
      OD: 'కుడి కన్ను (OD)',
      OS: 'ఎడమ కన్ను (OS)',
    },
    guidance: {
      title: 'స్మార్ట్ రెటీనా చిత్రీకరణ మార్గదర్శకాలు',
      items: [
        'తగిన ఫండస్ కెమెరా లేదా నేత్ర అడాప్టర్ మాత్రమే ఉపయోగించండి.',
        'కాంతి ప్రతిబింబం లేదా చీకటి నీడలు లేకుండా సమాన వెలుతురు ఉంచండి.',
        'రెటీనా రక్తనాళాలు మరియు ఆప్టిక్ డిస్క్‌పై స్పష్టమైన ఫోకస్ ఉంచండి.',
        'చిత్రం తీసే సమయంలో కదలిక లేదా బ్లర్ లేకుండా చూసుకోండి.',
        'మాక్యులా మరియు ఆప్టిక్ డిస్క్‌ను మధ్యలో ఉంచండి.',
        'సమర్పించే ముందు కుడి కన్ను (OD) లేదా ఎడమ కన్ను (OS) నిర్ధారించండి.',
      ],
    },
  },
  hi: {
    appName: 'DR-Guard',
    tagline: 'गोपनीयता-संरक्षित डायबिटिक रेटिनोपैथी स्क्रीनिंग',
    disclaimerShort: 'DR-Guard एक शोध और शैक्षिक उपकरण है, कोई चिकित्सा उपकरण नहीं।',
    disclaimerFull:
      'DR-Guard एक शैक्षिक और शोध प्रोटोटाइप है जिसे कृत्रिम बुद्धिमत्ता के साथ डायबिटिक रेटिनोपैथी स्क्रीनिंग सहायता प्रदर्शित करने के लिए बनाया गया है। यह कोई चिकित्सा उपकरण नहीं है और योग्य नेत्र रोग विशेषज्ञ की जांच या निदान का विकल्प नहीं है।',
    navGroups: {
      main: 'मुख्य',
      workflow: 'स्क्रीनिंग कार्यप्रवाह',
      dashboards: 'डैशबोर्ड',
      privacyAi: 'गोपनीयता-संरक्षित AI',
      additional: 'अतिरिक्त',
    },
    nav: {
      home: 'होम',
      about: 'परिचय',
      upload: 'छवि अपलोड',
      camera: 'लाइव कैमरा कैप्चर',
      quality: 'गुणवत्ता मूल्यांकन',
      prediction: 'DR पूर्वानुमान',
      gradcam: 'Grad-CAM हीटमैप',
      bilateral: 'दोनों आँखों की तुलना',
      progression: 'प्रगति ट्रैकिंग',
      history: 'परीक्षण इतिहास',
      reports: 'PDF रिपोर्ट',
      patientDashboard: 'रोगी डैशबोर्ड',
      patientProfile: 'मेरी प्रोफ़ाइल',
      doctorDashboard: 'डॉक्टर डैशबोर्ड',
      doctorReview: 'डॉक्टर केस समीक्षा',
      hospitalDashboard: 'अस्पताल डैशबोर्ड',
      federatedLearning: 'फेडरेटेड लर्निंग',
      differentialPrivacy: 'डिफरेंशियल प्राइवेसी',
      modelPerformance: 'मॉडल प्रदर्शन',
      adminDashboard: 'एडमिन डैशबोर्ड',
      userManagement: 'उपयोगकर्ता प्रबंधन',
      examManagement: 'परीक्षण प्रबंधन',
      auditLogs: 'ऑडिट लॉग',
      assistant: 'चिकित्सा सूचना सहायक',
      settings: 'सेटिंग्स',
      aboutDisclaimers: 'परिचय और अस्वीकरण',
    },
    actions: {
      signIn: 'साइन इन',
      createAccount: 'खाता बनाएं',
      signOut: 'साइन आउट',
      newScreening: 'नई स्क्रीनिंग',
      uploadImage: 'रेटिना छवि अपलोड करें',
      captureImage: 'छवि कैप्चर करें',
      retake: 'फिर से लें',
      useImage: 'इस छवि का उपयोग करें',
      runQuality: 'गुणवत्ता जांच चलाएं',
      runPrediction: 'DR पूर्वानुमान चलाएं',
      downloadPdf: 'PDF रिपोर्ट डाउनलोड करें',
      readAloud: 'विवरण सुनें',
      stopReading: 'पढ़ना रोकें',
      saveChanges: 'परिवर्तन सहेजें',
    },
    qualityStatuses: {
      Good: 'अच्छा (Good)',
      Acceptable: 'स्वीकार्य (Acceptable)',
      Poor: 'खराब (Poor)',
      Unsuitable: 'अनुपयुक्त (Unsuitable)',
    },
    drGrades: {
      0: 'No DR (ग्रेड 0 — DR नहीं)',
      1: 'Mild NPDR (ग्रेड 1 — हल्का)',
      2: 'Moderate NPDR (ग्रेड 2 — मध्यम)',
      3: 'Severe NPDR (ग्रेड 3 — गंभीर)',
      4: 'Proliferative DR (ग्रेड 4 — प्रोलिफरेटिव DR)',
    },
    eyes: {
      OD: 'दाईं आँख (OD)',
      OS: 'बाईं आँख (OS)',
    },
    guidance: {
      title: 'स्मार्ट रेटिना इमेज कैप्चर मार्गदर्शन',
      items: [
        'संगत फंडस कैमरा या नेत्र एडॉप्टर का उपयोग करें।',
        'तेज चमक या गहरी छाया के बिना समान रोशनी सुनिश्चित करें।',
        'रेटिना की रक्त वाहिकाओं और ऑप्टिक डिस्क पर स्पष्ट फ़ोकस रखें।',
        'कैप्चर के दौरान हाथ हिलने या धुंधलेपन से बचें।',
        'मैक्युला और ऑप्टिक डिस्क को फ्रेम के केंद्र में रखें।',
        'सबमिट करने से पहले दाईं आँख (OD) या बाईं आँख (OS) की पुष्टि करें।',
      ],
    },
  },
};

export function getTranslation(lang, path) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const parts = path.split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
      cur = cur[p];
    } else {
      cur = null;
      break;
    }
  }
  if (cur !== null && cur !== undefined) return cur;

  // Fallback to English
  let enCur = TRANSLATIONS.en;
  for (const p of parts) {
    enCur = enCur?.[p];
  }
  return enCur ?? path;
}
