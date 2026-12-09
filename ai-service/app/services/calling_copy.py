"""Draft administrative speech; native-speaker/clinic review required before enabling live language profiles."""
COPY={
    "en": {
        "fallback":"I could not complete that request. You can ask for a staff callback, or use the patient portal.",
        "clarify":"I can check your appointment, look for other times for it, record attendance, or request a staff callback. To book a new appointment, use Call me in the patient portal and press 2, or book in the portal. Please say what you would like.",
        "urgent":"This automated assistant cannot assess urgent medical concerns or arrange emergency help. Please seek immediate local medical assistance. Do not wait for this call or a clinic callback.",
        "stop":"Automated calls to this number have been stopped.",
        "callback":"Your staff callback request has been recorded. This does not confirm a callback time.",
        "attendance":"Your attendance acknowledgement has been recorded. Your appointment remains scheduled.",
        "proposal":"Your appointment has not changed. Open Calls and follow-ups in your patient portal, review the exact proposed date and location, and confirm before the proposal expires.",
        "appointment":"Your appointment is on {date} at {time}, India time.",
        "empty":"No available slots were found for that date. You can request a staff callback.",
        "emptyLeave":"The doctor is on leave on that date, so no slots are available. You can request a staff callback.",
        "nextDates":"The next dates with open slots are: {dates}.",
        "slots":"Available options are: {options}. Times are India time.",
        "slot":"slot {slotId}, {date} at {time}, {location}"
    },
    "hi": {
        "fallback":"यह अनुरोध पूरा नहीं हो सका। आप क्लिनिक से कॉलबैक माँग सकते हैं या रोगी पोर्टल का उपयोग कर सकते हैं।",
        "clarify":"मैं अपॉइंटमेंट की जानकारी, उसके लिए दूसरा समय खोजने, आने की पुष्टि या क्लिनिक कॉलबैक में मदद कर सकता हूँ। नया अपॉइंटमेंट बुक करने के लिए रोगी पोर्टल में कॉल मी चुनकर 2 दबाएँ, या पोर्टल में बुक करें। बताइए आप क्या करना चाहेंगे।",
        "urgent":"यह स्वचालित सहायक आपात स्थिति का आकलन या आपात मदद की व्यवस्था नहीं कर सकता। तुरंत स्थानीय चिकित्सा सहायता लें। इस कॉल या क्लिनिक कॉलबैक का इंतज़ार न करें।",
        "stop":"इस नंबर पर स्वचालित कॉल बंद कर दी गई हैं।",
        "callback":"आपका क्लिनिक कॉलबैक अनुरोध दर्ज है। कॉलबैक का समय अभी तय नहीं है।",
        "attendance":"आपके आने की पुष्टि दर्ज है। अपॉइंटमेंट निर्धारित है।",
        "proposal":"आपका अपॉइंटमेंट अभी बदला नहीं है। रोगी पोर्टल में कॉल और फॉलो-अप खोलें, प्रस्तावित तारीख, समय और स्थान जाँचें और समय सीमा से पहले पुष्टि करें।",
        "appointment":"आपका अपॉइंटमेंट {date} को {time} बजे, भारतीय समय के अनुसार है।",
        "empty":"उस तारीख के लिए खाली समय नहीं मिला। आप क्लिनिक कॉलबैक माँग सकते हैं।",
        "emptyLeave":"उस तारीख को डॉक्टर छुट्टी पर हैं, इसलिए कोई समय उपलब्ध नहीं है। आप क्लिनिक कॉलबैक माँग सकते हैं।",
        "nextDates":"खाली समय वाली अगली तारीखें: {dates}।",
        "slots":"उपलब्ध विकल्प: {options}। समय भारतीय समय के अनुसार है।",
        "slot":"विकल्प {slotId}, {date}, {time}, {location}"
    },
    "mr": {
        "fallback":"ही विनंती पूर्ण करता आली नाही. तुम्ही क्लिनिक कॉलबॅक मागू शकता किंवा रुग्ण पोर्टल वापरू शकता.",
        "clarify":"मी अपॉइंटमेंटची माहिती, तिच्यासाठी दुसरी वेळ शोधणे, उपस्थितीची पुष्टी किंवा क्लिनिक कॉलबॅकसाठी मदत करू शकतो. नवीन अपॉइंटमेंट बुक करण्यासाठी रुग्ण पोर्टलमध्ये कॉल मी निवडून 2 दाबा, किंवा पोर्टलमध्ये बुक करा. तुम्हाला काय करायचे आहे ते सांगा.",
        "urgent":"हा स्वयंचलित सहायक आपत्कालीन स्थितीचे मूल्यमापन किंवा तातडीच्या मदतीची व्यवस्था करू शकत नाही. त्वरित स्थानिक वैद्यकीय मदत घ्या. या कॉलची किंवा क्लिनिक कॉलबॅकची वाट पाहू नका.",
        "stop":"या नंबरवरील स्वयंचलित कॉल बंद केले आहेत.",
        "callback":"तुमची क्लिनिक कॉलबॅक विनंती नोंदवली आहे. कॉलबॅकची वेळ अद्याप निश्चित नाही.",
        "attendance":"तुमच्या उपस्थितीची पुष्टी नोंदवली आहे. अपॉइंटमेंट नियोजित आहे.",
        "proposal":"तुमची अपॉइंटमेंट अजून बदललेली नाही. रुग्ण पोर्टलमध्ये कॉल आणि फॉलो-अप उघडा, प्रस्तावित तारीख, वेळ व ठिकाण तपासा आणि मुदतीपूर्वी पुष्टी करा.",
        "appointment":"तुमची अपॉइंटमेंट {date} रोजी {time} वाजता, भारतीय वेळेनुसार आहे.",
        "empty":"त्या तारखेला रिकामी वेळ मिळाली नाही. तुम्ही क्लिनिक कॉलबॅक मागू शकता.",
        "emptyLeave":"त्या तारखेला डॉक्टर रजेवर आहेत, त्यामुळे कोणतीही वेळ उपलब्ध नाही. तुम्ही क्लिनिक कॉलबॅक मागू शकता.",
        "nextDates":"रिकामी वेळ असलेल्या पुढील तारखा: {dates}.",
        "slots":"उपलब्ध पर्याय: {options}. वेळा भारतीय वेळेनुसार आहेत.",
        "slot":"पर्याय {slotId}, {date}, {time}, {location}"
    }
}
