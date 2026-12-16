import type { Language } from "./types";

export interface ElderStrings {
  locale: string;
  appName: string;
  startTitle: string;
  startSubtitle: string;
  startButton: string;
  nextMedicineLabel: string;
  allMedicinesTaken: string;
  atWord: string;
  helpButton: string;
  helpSub: string;
  fineButton: string;
  fineSub: string;
  countdownTitle: string;
  countdownSpeak: string;
  cancelButton: string;
  checkinQuestion: string;
  iAmWell: string;
  notWell: string;
  wellRecorded: string;
  notWellOfferHelp: string;
  sendHelpNow: string;
  okayForNow: string;
  medicineReminderTitle: string;
  iHaveTakenIt: string;
  iMissedIt: string;
  remindMeLater: string;
  medicineTakenSaved: string;
  medicineMissedSaved: string;
  statusSent: string;
  statusSentSub: string;
  statusNotSent: string;
  statusNotSentSub: string;
  callFamilyButton: string;
  statusHelpComing: string;
  statusHelpComingBy: string;
  emergencyFooter: string;
  switchRole: string;
  soundOn: string;
  medicineSpeakTemplate: (name: string, instruction: string) => string;
  helpComingSpeak: string;
}

export const ELDER_TRANSLATIONS: Record<Language, ElderStrings> = {
  en: {
    locale: "en-IN",
    appName: "SevaSathi",
    startTitle: "SevaSathi Bedside Unit",
    startSubtitle: "Tap Start to turn on voice reminders and alert sounds.",
    startButton: "START",
    nextMedicineLabel: "Next Medicine",
    allMedicinesTaken: "All scheduled medicines taken today",
    atWord: "at",
    helpButton: "HELP",
    helpSub: "Press for emergency",
    fineButton: "I AM FINE",
    fineSub: "Send daily all-well",
    countdownTitle: "Sending HELP in",
    countdownSpeak: "Sending help in 5 seconds. Press cancel if you do not need help.",
    cancelButton: "CANCEL",
    checkinQuestion: "Are you well today?",
    iAmWell: "I am well",
    notWell: "Not well",
    wellRecorded: "Checked in: I am well today",
    notWellOfferHelp: "You selected Not well. Do you want to send a HELP alert to your family?",
    sendHelpNow: "Send HELP now",
    okayForNow: "No, I am okay for now",
    medicineReminderTitle: "Medicine Time",
    iHaveTakenIt: "I have taken it",
    iMissedIt: "I missed it",
    remindMeLater: "Remind me later",
    medicineTakenSaved: "Saved (user-reported: taken)",
    medicineMissedSaved: "Saved (user-reported: missed)",
    statusSent: "Sent",
    statusSentSub: "Your family has been notified. Waiting for someone to accept.",
    statusNotSent: "Not sent, please call family",
    statusNotSentSub: "Could not reach the server. Please call your family directly.",
    callFamilyButton: "Call Family",
    statusHelpComing: "Help is coming",
    statusHelpComingBy: "Accepted by",
    emergencyFooter: "In a medical emergency, also call 108 / 112",
    switchRole: "Switch role",
    soundOn: "Sound On",
    medicineSpeakTemplate: (name, instruction) =>
      `Medicine time. Please take ${name}. ${instruction}.`,
    helpComingSpeak: "Help is coming. Someone has accepted your alert.",
  },
  hi: {
    locale: "hi-IN",
    appName: "सेवासाथी",
    startTitle: "सेवासाथी बेडसाइड यूनिट",
    startSubtitle: "आवाज़ और अलर्ट ध्वनि चालू करने के लिए 'शुरू करें' दबाएं।",
    startButton: "शुरू करें",
    nextMedicineLabel: "अगली दवाई",
    allMedicinesTaken: "आज की सभी दवाइयाँ ली जा चुकी हैं",
    atWord: "बजे",
    helpButton: "मदद (HELP)",
    helpSub: "आपातकाल में दबाएं",
    fineButton: "मैं ठीक हूँ",
    fineSub: "रोज़ की ख़बर भेजें",
    countdownTitle: "मदद संदेश भेजा जा रहा है",
    countdownSpeak: "5 सेकंड में मदद भेजी जा रही है। रद्द करने के लिए कैंसल दबाएं।",
    cancelButton: "रद्द करें (CANCEL)",
    checkinQuestion: "क्या आप आज ठीक हैं?",
    iAmWell: "मैं ठीक हूँ",
    notWell: "तबीयत ठीक नहीं",
    wellRecorded: "संदेश भेजा गया: मैं आज ठीक हूँ",
    notWellOfferHelp: "आपने 'तबीयत ठीक नहीं' चुना है। क्या परिवार को मदद अलर्ट भेजें?",
    sendHelpNow: "अभी मदद भेजें",
    okayForNow: "अभी ठीक हूँ",
    medicineReminderTitle: "दवाई का समय",
    iHaveTakenIt: "मैंने दवाई ले ली है",
    iMissedIt: "दवाई छूट गई",
    remindMeLater: "बाद में याद दिलाएं",
    medicineTakenSaved: "दर्ज किया गया (दवाई ली)",
    medicineMissedSaved: "दर्ज किया गया (दवाई छूट गई)",
    statusSent: "भेजा गया (Sent)",
    statusSentSub: "परिवार को सूचना भेज दी गई है। स्वीकार होने की प्रतीक्षा है।",
    statusNotSent: "नहीं भेजा गया, कृपया परिवार को कॉल करें",
    statusNotSentSub: "सर्वर से संपर्क नहीं हो सका। कृपया सीधे परिवार को फ़ोन करें।",
    callFamilyButton: "परिवार को कॉल करें",
    statusHelpComing: "मदद आ रही है",
    statusHelpComingBy: "स्वीकार किया:",
    emergencyFooter: "आपात स्थिति में 108 / 112 पर भी कॉल करें",
    switchRole: "भूमिका बदलें",
    soundOn: "आवाज़ चालू",
    medicineSpeakTemplate: (name, instruction) =>
      `दवाई का समय हो गया है। कृपया ${name} लें। ${instruction}।`,
    helpComingSpeak: "मदद आ रही है। आपका अलर्ट स्वीकार कर लिया गया है।",
  },
  bn: {
    locale: "bn-IN",
    appName: "সেবাসাথী",
    startTitle: "সেবাসাথী বেডসাইড ইউনিট",
    startSubtitle: "কণ্ঠস্বর ও অ্যালার্ট শব্দ চালু করতে 'শুরু করুন' বোতামে চাপ দিন।",
    startButton: "শুরু করুন",
    nextMedicineLabel: "পরবর্তী ওষুধ",
    allMedicinesTaken: "আজকের সব ওষুধ খাওয়া হয়েছে",
    atWord: "টায়",
    helpButton: "সাহায্য (HELP)",
    helpSub: "জরুরি প্রয়োজনে চাপুন",
    fineButton: "আমি ভালো আছি",
    fineSub: "প্রতিদিনের খবর পাঠান",
    countdownTitle: "সাহায্যের বার্তা পাঠানো হচ্ছে",
    countdownSpeak: "৫ সেকেন্ডের মধ্যে সাহায্য পাঠানো হচ্ছে। বাতিল করতে ক্যান্সেল চাপুন।",
    cancelButton: "বাতিল করুন (CANCEL)",
    checkinQuestion: "আপনি কি আজ ভালো আছেন?",
    iAmWell: "আমি ভালো আছি",
    notWell: "ভালো লাগছে না",
    wellRecorded: "বার্তা পাঠানো হয়েছে: আমি আজ ভালো আছি",
    notWellOfferHelp: "আপনি 'ভালো লাগছে না' বেছে নিয়েছেন। পরিবারকে কি সাহায্য বার্তা পাঠাবেন?",
    sendHelpNow: "এখনই সাহায্য পাঠান",
    okayForNow: "এখন ঠিক আছি",
    medicineReminderTitle: "ওষুধের সময়",
    iHaveTakenIt: "আমি ওষুধ খেয়েছি",
    iMissedIt: "ওষুধ বাদ পড়েছে",
    remindMeLater: "পরে মনে করিয়ে দিন",
    medicineTakenSaved: "সংরক্ষিত (ওষুধ খাওয়া হয়েছে)",
    medicineMissedSaved: "সংরক্ষিত (ওষুধ বাদ পড়েছে)",
    statusSent: "পাঠানো হয়েছে (Sent)",
    statusSentSub: "পরিবারকে জানানো হয়েছে। কেউ গ্রহণ করার অপেক্ষায় আছে।",
    statusNotSent: "পাঠানো যায়নি, অনুগ্রহ করে পরিবারকে কল করুন",
    statusNotSentSub: "সার্ভারের সাথে সংযোগ পাওয়া যায়নি। সরাসরি পরিবারকে ফোন করুন।",
    callFamilyButton: "পরিবারকে কল করুন",
    statusHelpComing: "সাহায্য আসছে",
    statusHelpComingBy: "গ্রহণ করেছেন:",
    emergencyFooter: "জরুরি অবস্থায় ১০৮ / ১১২ নম্বরেও কল করুন",
    switchRole: "ভূমিকা বদলান",
    soundOn: "শব্দ চালু",
    medicineSpeakTemplate: (name, instruction) =>
      `ওষুধ খাওয়ার সময় হয়েছে। অনুগ্রহ করে ${name} খান। ${instruction}।`,
    helpComingSpeak: "সাহায্য আসছে। আপনার বার্তা গ্রহণ করা হয়েছে।",
  },
};

export function localizeMedicineText(
  medName: string,
  instruction: string,
  lang: Language
): { name: string; instruction: string } {
  if (lang === "en") return { name: medName, instruction };

  if (lang === "hi") {
    const map: Record<string, { name: string; instruction: string }> = {
      "White Tablet (Metformin 500 mg)": {
        name: "सफ़ेद गोली (मेटफ़ॉर्मिन 500 mg)",
        instruction: "नाश्ते के बाद पानी के साथ लें",
      },
      "Yellow Tablet (Amlodipine 5 mg)": {
        name: "पीली गोली (एम्लोडिपाइन 5 mg)",
        instruction: "दोपहर के खाने के बाद लें",
      },
      "Blue Tablet (Atorvastatin 10 mg)": {
        name: "नीली गोली (एटोरवास्टेटिन 10 mg)",
        instruction: "सोने से पहले लें",
      },
    };
    return map[medName] ?? { name: medName, instruction };
  }

  const mapBn: Record<string, { name: string; instruction: string }> = {
    "White Tablet (Metformin 500 mg)": {
      name: "সাদা ট্যাবলেট (মেটফরমিন ৫০০ মি.গ্রা.)",
      instruction: "সকালের খাবারের পর জল দিয়ে খান",
    },
    "Yellow Tablet (Amlodipine 5 mg)": {
      name: "হলুদ ট্যাবলেট (অ্যামলোডিপাইন ৫ মি.গ্রা.)",
      instruction: "দুপুরের খাবারের পর খান",
    },
    "Blue Tablet (Atorvastatin 10 mg)": {
      name: "নীল ট্যাবলেট (অ্যাটোরভাস্টেটিন ১০ মি.গ্রা.)",
      instruction: "রাতে শোওয়ার আগে খান",
    },
  };
  return mapBn[medName] ?? { name: medName, instruction };
}
