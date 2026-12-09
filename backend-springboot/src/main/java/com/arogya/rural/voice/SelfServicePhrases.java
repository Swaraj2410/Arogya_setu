package com.arogya.rural.voice;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Spoken text for the patient self-service keypad call in English, Hindi and Marathi.
 * Fixed phrases are translated here; database values (doctor, place and specialization
 * names, and clinical text written by the doctor) are read exactly as stored and are
 * never machine-translated.
 *
 * A "|" marks a short pause. On the call it becomes an SSML break; in portal text it is
 * removed.
 */
public final class SelfServicePhrases {
    public static final Set<String> LANGUAGES=Set.of("en","hi","mr");
    static final String PAUSE="<break time=\"350ms\"/>";
    private SelfServicePhrases() {}

    public static boolean supports(String language) { return language!=null && LANGUAGES.contains(language); }

    private static final Map<String,Map<String,String>> TEXT=Map.of(
        "en",Map.ofEntries(
            Map.entry("verify","Namaste! This is Arogya Rural, calling as you requested.| Please enter the six digit code shown on your screen.| If you did not ask for this call, you can hang up."),
            Map.entry("codeRejected","Sorry, that code did not match.| "),
            Map.entry("welcome","Thank you, {0}. You are verified.| "),
            Map.entry("notUnderstood","Sorry, that is not one of the options.| "),
            Map.entry("menu","Main menu.| For your medical history, press 1.| To book an appointment, press 2.| For doctor visits in your village, press 3.| For your upcoming appointments, press 4.| To get a call back from our staff, press 5.| To end the call, press 9."),
            Map.entry("navigation","| Press 0 for the main menu, 8 to repeat, or 9 to end."),
            Map.entry("historyHeading","Your medical history.| "),
            Map.entry("slotsHeading","Available appointment times.| "),
            Map.entry("visitsHeading","Upcoming doctor visits in your village.| "),
            Map.entry("appointmentsHeading","Your upcoming appointments.| "),
            Map.entry("slotChanged","Sorry, that time has just changed.| Please go back to the menu and choose another."),
            Map.entry("confirm","You chose {0}.| To confirm this booking, press 1."),
            Map.entry("booked","Done! Your appointment is booked.| Your reference number is {0}.| You can see it in your patient portal."),
            Map.entry("slotUnavailable","Sorry, that time is no longer available.| Please go back to the main menu and choose another."),
            Map.entry("callEnded","The call has ended."),
            Map.entry("option","For {1}, press {0}.| "),
            Map.entry("optionGone","an option that is no longer available"),
            Map.entry("noOptions","There is nothing to show here right now.| For village visits, please make sure your full village address is saved in your profile.| "),
            Map.entry("noVillageVisits","No doctor visit that can still be booked is scheduled in your village right now.| Visits that have already started cannot be booked.| "),
            Map.entry("noOpenSlots","All upcoming doctor visit times in your village are already booked.| If you booked one yourself, press 0 for the main menu and then 4 to hear your appointments.| "),
            Map.entry("more","For more, press 6.| "),
            Map.entry("previous","For the previous page, press 7.| "),
            Map.entry("historyOption","your visit on {0} with doctor {1}"),
            Map.entry("appointmentOption","doctor {0} on {1} at {2} India time"),
            Map.entry("slot","doctor {0}, {1}, on {2} at {3} India time, in {4}, {5}, {6}, {7}"),
            Map.entry("recordUnavailable","This record is not available."),
            Map.entry("historyDetail","Your visit on {0} with doctor {1}.| The doctor wrote this diagnosis: {2}.| The doctor wrote this treatment: {3}.| For the full record and prescriptions, please see your patient portal."),
            Map.entry("notRecorded","nothing recorded"),
            Map.entry("tooLong","this is too long to read on a call; please see it in your patient portal"),
            Map.entry("appointmentUnavailable","This appointment is not available."),
            Map.entry("appointmentDetail","Doctor {0}, on {1} at {2} India time.| Status: {3}."),
            Map.entry("visitGone","This visit is no longer available."),
            Map.entry("verificationFailed","Sorry, the code could not be verified.| Please request a new call from the patient portal. Goodbye."),
            Map.entry("goodbye","Thank you for calling Arogya Rural.| Take care. Goodbye."),
            Map.entry("noValidInput","Sorry, I did not receive a valid choice.| Please call again any time. Goodbye."),
            Map.entry("callbackSaved","Thank you.| Our staff will call you back soon."),
            Map.entry("callbackSavedGoodbye","Thank you.| Our staff will call you back soon. Goodbye."),
            Map.entry("unavailable","This call is no longer available.| Please use the patient portal.")),
        "hi",Map.ofEntries(
            Map.entry("verify","नमस्ते! यह आरोग्य रूरल है, आपके अनुरोध पर कॉल कर रहे हैं।| कृपया अपनी स्क्रीन पर दिखाया गया छह अंकों का कोड दबाएँ।| अगर आपने यह कॉल नहीं मांगी थी, तो आप फ़ोन रख सकते हैं।"),
            Map.entry("codeRejected","माफ़ कीजिए, यह कोड मेल नहीं खाया।| "),
            Map.entry("welcome","धन्यवाद, {0}। आपकी पहचान हो गई है।| "),
            Map.entry("notUnderstood","माफ़ कीजिए, यह विकल्प उपलब्ध नहीं है।| "),
            Map.entry("menu","मुख्य मेनू।| अपने चिकित्सा इतिहास के लिए 1 दबाएँ।| अपॉइंटमेंट बुक करने के लिए 2 दबाएँ।| अपने गाँव में डॉक्टर के दौरों के लिए 3 दबाएँ।| अपने आने वाले अपॉइंटमेंट के लिए 4 दबाएँ।| स्टाफ़ से वापस कॉल पाने के लिए 5 दबाएँ।| कॉल समाप्त करने के लिए 9 दबाएँ।"),
            Map.entry("navigation","| मुख्य मेनू के लिए 0, दोबारा सुनने के लिए 8, या कॉल समाप्त करने के लिए 9 दबाएँ।"),
            Map.entry("historyHeading","आपका चिकित्सा इतिहास।| "),
            Map.entry("slotsHeading","अपॉइंटमेंट के उपलब्ध समय।| "),
            Map.entry("visitsHeading","आपके गाँव में डॉक्टर के आने वाले दौरे।| "),
            Map.entry("appointmentsHeading","आपके आने वाले अपॉइंटमेंट।| "),
            Map.entry("slotChanged","माफ़ कीजिए, यह समय अभी बदल गया है।| कृपया मेनू पर लौटकर दूसरा समय चुनें।"),
            Map.entry("confirm","आपने चुना: {0}।| इस बुकिंग की पुष्टि के लिए 1 दबाएँ।"),
            Map.entry("booked","हो गया! आपका अपॉइंटमेंट बुक हो गया है।| आपकी संदर्भ संख्या {0} है।| आप इसे अपने पेशेंट पोर्टल में देख सकते हैं।"),
            Map.entry("slotUnavailable","माफ़ कीजिए, यह समय अब उपलब्ध नहीं है।| कृपया मुख्य मेनू पर लौटकर दूसरा समय चुनें।"),
            Map.entry("callEnded","कॉल समाप्त हो गई है।"),
            Map.entry("option","{1} के लिए {0} दबाएँ।| "),
            Map.entry("optionGone","ऐसा विकल्प जो अब उपलब्ध नहीं है"),
            Map.entry("noOptions","अभी यहाँ दिखाने के लिए कुछ नहीं है।| गाँव के दौरों के लिए, कृपया जाँच लें कि आपकी प्रोफ़ाइल में गाँव का पूरा पता सहेजा गया है।| "),
            Map.entry("noVillageVisits","अभी आपके गाँव में ऐसा कोई डॉक्टर दौरा नहीं है जिसे बुक किया जा सके।| जो दौरे शुरू हो चुके हैं, उन्हें बुक नहीं किया जा सकता।| "),
            Map.entry("noOpenSlots","आपके गाँव में आने वाले सभी डॉक्टर दौरों के समय पहले ही बुक हो चुके हैं।| अगर आपने खुद बुक किया है, तो मुख्य मेनू के लिए 0 और फिर अपने अपॉइंटमेंट सुनने के लिए 4 दबाएँ।| "),
            Map.entry("more","और विकल्पों के लिए 6 दबाएँ।| "),
            Map.entry("previous","पिछले पेज के लिए 7 दबाएँ।| "),
            Map.entry("historyOption","{0} को डॉक्टर {1} के साथ आपकी मुलाक़ात"),
            Map.entry("appointmentOption","{1} को भारतीय समय {2} पर डॉक्टर {0}"),
            Map.entry("slot","डॉक्टर {0}, {1}, {2} को भारतीय समय {3} पर, {4}, {5}, {6}, {7} में"),
            Map.entry("recordUnavailable","यह रिकॉर्ड उपलब्ध नहीं है।"),
            Map.entry("historyDetail","{0} को डॉक्टर {1} के साथ आपकी मुलाक़ात।| डॉक्टर ने यह निदान लिखा है: {2}।| डॉक्टर ने यह उपचार लिखा है: {3}।| पूरा रिकॉर्ड और पर्चे अपने पेशेंट पोर्टल में देखें।"),
            Map.entry("notRecorded","कुछ दर्ज नहीं"),
            Map.entry("tooLong","यह कॉल पर पढ़ने के लिए बहुत लंबा है; कृपया इसे अपने पेशेंट पोर्टल में देखें"),
            Map.entry("appointmentUnavailable","यह अपॉइंटमेंट उपलब्ध नहीं है।"),
            Map.entry("appointmentDetail","डॉक्टर {0}, {1} को भारतीय समय {2} पर।| स्थिति: {3}।"),
            Map.entry("visitGone","यह दौरा अब उपलब्ध नहीं है।"),
            Map.entry("verificationFailed","माफ़ कीजिए, कोड की पुष्टि नहीं हो सकी।| कृपया पेशेंट पोर्टल से नई कॉल का अनुरोध करें। नमस्ते।"),
            Map.entry("goodbye","आरोग्य रूरल को कॉल करने के लिए धन्यवाद।| अपना ध्यान रखें। नमस्ते।"),
            Map.entry("noValidInput","माफ़ कीजिए, कोई मान्य विकल्प नहीं मिला।| आप कभी भी दोबारा कॉल कर सकते हैं। नमस्ते।"),
            Map.entry("callbackSaved","धन्यवाद।| हमारा स्टाफ़ जल्द ही आपको वापस कॉल करेगा।"),
            Map.entry("callbackSavedGoodbye","धन्यवाद।| हमारा स्टाफ़ जल्द ही आपको वापस कॉल करेगा। नमस्ते।"),
            Map.entry("unavailable","यह कॉल अब उपलब्ध नहीं है।| कृपया पेशेंट पोर्टल का उपयोग करें।")),
        "mr",Map.ofEntries(
            Map.entry("verify","नमस्कार! आरोग्य रूरल कडून तुमच्या विनंतीनुसार हा कॉल आहे.| कृपया तुमच्या स्क्रीनवर दिसणारा सहा अंकी कोड दाबा.| तुम्ही हा कॉल मागवला नसेल, तर तुम्ही फोन ठेवू शकता."),
            Map.entry("codeRejected","माफ करा, हा कोड जुळला नाही.| "),
            Map.entry("welcome","धन्यवाद, {0}. तुमची ओळख पटली आहे.| "),
            Map.entry("notUnderstood","माफ करा, हा पर्याय उपलब्ध नाही.| "),
            Map.entry("menu","मुख्य मेनू.| तुमच्या वैद्यकीय इतिहासासाठी 1 दाबा.| अपॉइंटमेंट बुक करण्यासाठी 2 दाबा.| तुमच्या गावातील डॉक्टरांच्या भेटींसाठी 3 दाबा.| तुमच्या आगामी अपॉइंटमेंटसाठी 4 दाबा.| कर्मचाऱ्यांकडून परत कॉलसाठी 5 दाबा.| कॉल संपवण्यासाठी 9 दाबा."),
            Map.entry("navigation","| मुख्य मेनूसाठी 0, पुन्हा ऐकण्यासाठी 8, किंवा कॉल संपवण्यासाठी 9 दाबा."),
            Map.entry("historyHeading","तुमचा वैद्यकीय इतिहास.| "),
            Map.entry("slotsHeading","अपॉइंटमेंटच्या उपलब्ध वेळा.| "),
            Map.entry("visitsHeading","तुमच्या गावात डॉक्टरांच्या आगामी भेटी.| "),
            Map.entry("appointmentsHeading","तुमच्या आगामी अपॉइंटमेंट.| "),
            Map.entry("slotChanged","माफ करा, ही वेळ आत्ताच बदलली आहे.| कृपया मेनूवर परत जाऊन दुसरी वेळ निवडा."),
            Map.entry("confirm","तुम्ही निवडले: {0}.| ही बुकिंग निश्चित करण्यासाठी 1 दाबा."),
            Map.entry("booked","झाले! तुमची अपॉइंटमेंट बुक झाली आहे.| तुमचा संदर्भ क्रमांक {0} आहे.| तुम्ही ती तुमच्या पेशंट पोर्टलवर पाहू शकता."),
            Map.entry("slotUnavailable","माफ करा, ही वेळ आता उपलब्ध नाही.| कृपया मुख्य मेनूवर परत जाऊन दुसरी वेळ निवडा."),
            Map.entry("callEnded","कॉल संपला आहे."),
            Map.entry("option","{1} साठी {0} दाबा.| "),
            Map.entry("optionGone","आता उपलब्ध नसलेला पर्याय"),
            Map.entry("noOptions","सध्या येथे दाखवण्यासारखे काही नाही.| गावातील भेटींसाठी, तुमच्या प्रोफाइलमध्ये गावाचा पूर्ण पत्ता जतन केला आहे का ते तपासा.| "),
            Map.entry("noVillageVisits","सध्या तुमच्या गावात बुक करता येईल अशी कोणतीही डॉक्टर भेट नाही.| ज्या भेटी सुरू झाल्या आहेत त्या बुक करता येत नाहीत.| "),
            Map.entry("noOpenSlots","तुमच्या गावातील येणाऱ्या सर्व डॉक्टर भेटींच्या वेळा आधीच बुक झाल्या आहेत.| तुम्ही स्वतः बुक केले असल्यास, मुख्य मेनूसाठी 0 आणि नंतर तुमच्या अपॉइंटमेंट ऐकण्यासाठी 4 दाबा.| "),
            Map.entry("more","आणखी पर्यायांसाठी 6 दाबा.| "),
            Map.entry("previous","मागील पानासाठी 7 दाबा.| "),
            Map.entry("historyOption","{0} रोजी डॉक्टर {1} यांच्याकडील तुमची भेट"),
            Map.entry("appointmentOption","{1} रोजी भारतीय वेळ {2} ला डॉक्टर {0}"),
            Map.entry("slot","डॉक्टर {0}, {1}, {2} रोजी भारतीय वेळ {3} ला, {4}, {5}, {6}, {7} येथे"),
            Map.entry("recordUnavailable","हा रेकॉर्ड उपलब्ध नाही."),
            Map.entry("historyDetail","{0} रोजी डॉक्टर {1} यांच्याकडील तुमची भेट.| डॉक्टरांनी हे निदान नोंदवले आहे: {2}.| डॉक्टरांनी हे उपचार नोंदवले आहेत: {3}.| संपूर्ण रेकॉर्ड आणि प्रिस्क्रिप्शनसाठी तुमचे पेशंट पोर्टल पाहा."),
            Map.entry("notRecorded","काहीही नोंद नाही"),
            Map.entry("tooLong","हे कॉलवर वाचण्यासाठी खूप मोठे आहे; कृपया ते तुमच्या पेशंट पोर्टलवर पाहा"),
            Map.entry("appointmentUnavailable","ही अपॉइंटमेंट उपलब्ध नाही."),
            Map.entry("appointmentDetail","डॉक्टर {0}, {1} रोजी भारतीय वेळ {2} ला.| स्थिती: {3}."),
            Map.entry("visitGone","ही भेट आता उपलब्ध नाही."),
            Map.entry("verificationFailed","माफ करा, कोडची पडताळणी होऊ शकली नाही.| कृपया पेशंट पोर्टलवरून नवीन कॉलची विनंती करा. नमस्कार."),
            Map.entry("goodbye","आरोग्य रूरलला कॉल केल्याबद्दल धन्यवाद.| काळजी घ्या. नमस्कार."),
            Map.entry("noValidInput","माफ करा, कोणताही वैध पर्याय मिळाला नाही.| तुम्ही कधीही पुन्हा कॉल करू शकता. नमस्कार."),
            Map.entry("callbackSaved","धन्यवाद.| आमचे कर्मचारी लवकरच तुम्हाला परत कॉल करतील."),
            Map.entry("callbackSavedGoodbye","धन्यवाद.| आमचे कर्मचारी लवकरच तुम्हाला परत कॉल करतील. नमस्कार."),
            Map.entry("unavailable","हा कॉल आता उपलब्ध नाही.| कृपया पेशंट पोर्टल वापरा."))
    );

    private static final Map<String,Map<String,String>> STATUS=Map.of(
        "en",Map.of("BOOKED","booked","COMPLETED","completed","CANCELLED","cancelled"),
        "hi",Map.of("BOOKED","बुक है","COMPLETED","पूरा हुआ","CANCELLED","रद्द"),
        "mr",Map.of("BOOKED","बुक केलेली","COMPLETED","पूर्ण","CANCELLED","रद्द"));

    private static String lang(String language) { return supports(language)?language:"en"; }

    /** Text for a key, with pause markers; {n} placeholders are replaced by the arguments in order. */
    public static String text(String language,String key,Object... args) {
        String template=TEXT.get(lang(language)).get(key);
        if(template==null) throw new IllegalArgumentException("Unknown phrase "+key);
        for(int i=0;i<args.length;i++) template=template.replace("{"+i+"}",String.valueOf(args[i]).replace("|"," "));
        return template;
    }

    /** Portal/plain text: pause markers removed. */
    public static String plain(String text) {
        return text.replace("|"," ").replaceAll("\\s{2,}"," ").trim();
    }

    /** Dates read naturally in each language, e.g. "4 February 2027" / "4 फ़रवरी 2027". */
    public static String date(String language,LocalDate date) {
        return date.format(DateTimeFormatter.ofPattern("d MMMM yyyy",Locale.forLanguageTag(lang(language)+"-IN")));
    }

    public static String time(String language,LocalTime time) {
        if("en".equals(lang(language))) return time.format(DateTimeFormatter.ofPattern("h:mm a",Locale.ENGLISH));
        return time.format(DateTimeFormatter.ofPattern("H:mm",Locale.ROOT));
    }

    public static String status(String language,Object status) {
        String value=String.valueOf(status);
        return STATUS.get(lang(language)).getOrDefault(value,value);
    }

    public static String voice(String language,VoiceSettings settings) {
        return switch(lang(language)) {
            case "hi" -> settings.getSelfServiceVoiceHi();
            case "mr" -> settings.getSelfServiceVoiceMr();
            default -> settings.getSelfServiceVoiceEn();
        };
    }

    public static String sayOpen(String language,VoiceSettings settings) {
        return "<Say voice=\""+escape(voice(language,settings))+"\" language=\""+lang(language)+"-IN\">";
    }

    /** Escapes the text, then turns pause markers into SSML breaks. */
    public static String say(String language,VoiceSettings settings,String text) {
        return sayOpen(language,settings)+escape(text).replace("|",PAUSE)+"</Say>";
    }

    public static String hangup(String language,VoiceSettings settings,String key) {
        return "<Response>"+say(language,settings,text(language,key))+"<Hangup/></Response>";
    }

    static String escape(String s) {return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\"","&quot;").replace("'","&apos;");}
}
