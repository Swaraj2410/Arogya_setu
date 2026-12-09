package com.arogya.rural.voice;

import com.arogya.rural.entity.*;
import com.arogya.rural.enums.*;
import com.arogya.rural.repository.*;
import com.arogya.rural.security.UserPrincipal;
import com.arogya.rural.service.AppointmentService;
import com.arogya.rural.dto.request.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:voice_feature;MODE=MySQL;DB_CLOSE_DELAY=-1", "voice.calling-enabled=true", "voice.simulation-enabled=true", "voice.deployment=development", "voice.initial-delay-milliseconds=3600000"})
@ActiveProfiles("test") @Transactional
@org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
class VoiceWorkflowIntegrationTest {
    @DynamicPropertySource static void database(org.springframework.test.context.DynamicPropertyRegistry properties) {
        String url=System.getenv("VOICE_TEST_MYSQL_URL");
        if(url!=null) {
            if(!url.equals("jdbc:mysql://127.0.0.1:13307/voice_agent_test?serverTimezone=UTC")) throw new IllegalStateException("Refusing non-isolated MySQL test target");
            properties.add("spring.datasource.url",()->url);
            properties.add("spring.datasource.driver-class-name",()->"com.mysql.cj.jdbc.Driver");
            properties.add("spring.datasource.username",()->"root");
            properties.add("spring.datasource.password",()->"");
        }
    }
    static final Instant NOW=Instant.parse("2027-02-01T10:00:00Z");
    @TestConfiguration static class TimeConfig { @Bean @Primary Clock fixedVoiceClock() {return Clock.fixed(NOW,ZoneOffset.UTC);} }
    @Autowired VoicePreferenceService preferences;
    @Autowired VoicePreferenceRepository preferenceRows;
    @Autowired VoiceControlRepository controls;
    @Autowired VoiceWorkflow workflow;
    @Autowired VoiceDispatchService dispatch;
    @Autowired VoiceWorker worker;
    @Autowired VoiceInteractionService interaction;
    @Autowired VoicePortalService portal;
    @Autowired CallJobRepository jobs;
    @Autowired CallAttemptRepository attempts;
    @Autowired VoiceCallbackRepository callbacks;
    @Autowired NumberSuppressionRepository suppressions;
    @Autowired FollowUpTaskRepository followups;
    @Autowired UserRepository users;
    @Autowired PatientRepository patients;
    @Autowired DoctorRepository doctors;
    @Autowired SpecializationRepository specializations;
    @Autowired DoctorAvailabilityRepository availability;
    @Autowired AppointmentRepository appointments;
    @Autowired AppointmentService appointmentService;
    @Autowired VoiceSettings settings;
    @Autowired VoiceConversationService conversations;
    @Autowired VoiceConversationRepository conversationRows;
    @Autowired VoiceProposalRepository proposalRows;
    @Autowired VoiceRetentionService retention;
    @Autowired com.arogya.rural.service.FollowUpAiService followUpService;
    @Autowired NotificationRepository notificationRows;
    @Autowired SelfServiceCallService selfService;
    @Autowired SelfServiceCallRepository selfServiceRows;
    @Autowired MedicalRecordRepository medicalRows;
    @Autowired VoiceTurnRepository renderedTurns;
    @Autowired VoiceDashboardService dashboardService;

    private CallJob job(String purpose,String mode) {
        var job=new CallJob();job.setPatientId(patient.getId());job.setExecutionMode(mode);
        job.setExpiresAt(NOW.plusSeconds(600));job.setPurpose(purpose);return job;
    }
    @Test void selfServiceNeedsOnlyConsentWhileRemindersStillNeedStaffVerification() {
        // Consent given, contact never verified.
        preferences.update(patientUser,new VoicePreferenceService.Update("+919876543210","en","Asia/Kolkata",LocalTime.of(0,0),LocalTime.of(23,59),true));
        assertThat(preferenceRows.findById(patient.getId()).orElseThrow().getVerifiedAt()).isNull();
        assertThat(dispatch.invalidReason(job(SelfServiceCallService.PURPOSE,"mock"))).isNull();
        assertThat(dispatch.invalidReason(job("APPOINTMENT_REMINDER","mock"))).isEqualTo("UNVERIFIED_CONTACT");
        try {
            settings.setSelfServiceConsentOnly(false);
            assertThat(dispatch.invalidReason(job(SelfServiceCallService.PURPOSE,"mock"))).isEqualTo("UNVERIFIED_CONTACT");
        } finally {settings.setSelfServiceConsentOnly(true);}
        preferenceRows.findById(patient.getId()).orElseThrow().setConsent(false);
        assertThat(dispatch.invalidReason(job(SelfServiceCallService.PURPOSE,"mock"))).isEqualTo("NO_CONSENT");
    }
    @Test void selfServiceCanBeRequestedOutsideSavedCallingHours() {
        var local=NOW.atZone(java.time.ZoneId.of("Asia/Kolkata")).toLocalTime();
        preferences.update(patientUser,new VoicePreferenceService.Update("+919876543210","en","Asia/Kolkata",local.plusHours(3),local.plusHours(4),true));
        assertThat(CallingWindow.contains(NOW,preferenceRows.findById(patient.getId()).orElseThrow())).isFalse();
        try {
            settings.setSelfServiceAnyTime(false);
            assertThatThrownBy(()->selfService.request(patientUser)).hasMessageContaining("calling hours");
        } finally {settings.setSelfServiceAnyTime(true);}
        var r=selfService.request(patientUser);worker.tick();
        assertThat(attempts.findByJobIdOrderByIdDesc(r.jobId())).hasSize(1);
        assertThat(jobs.findById(r.jobId()).orElseThrow().getState()).isIn("IN_PROGRESS","DISPATCHING");
    }
    @Test void isolatedLiveTestRestrictsPurposeAndRecipientAndRechecksChanges() {
        eligible();
        var pref=preferenceRows.findById(patient.getId()).orElseThrow();
        var job=new CallJob();job.setPatientId(patient.getId());job.setExecutionMode("mock");
        job.setExpiresAt(NOW.plusSeconds(600));job.setPurpose(SelfServiceCallService.PURPOSE);
        String phone=pref.getPhone();
        try {
            settings.setTestRecipient(phone);
            assertThat(dispatch.invalidReason(job)).isNull();
            job.setPurpose("APPOINTMENT_REMINDER");
            assertThat(dispatch.invalidReason(job)).isEqualTo("TEST_SELF_SERVICE_ONLY");
            job.setPurpose(SelfServiceCallService.PURPOSE);
            settings.setTestRecipient("+12025550199");
            assertThat(dispatch.invalidReason(job)).isEqualTo("TEST_RECIPIENT_ONLY");
            settings.setTestRecipient(phone);
            pref.setPhone("+12025550199");
            assertThat(dispatch.invalidReason(job)).isEqualTo("TEST_RECIPIENT_ONLY");
            settings.setTestRecipient("");
            assertThat(dispatch.invalidReason(job)).isNull();
        } finally {settings.setTestRecipient("");}
    }

    @Test void selfServiceHttpRequiresLoginAndDoesNotCacheVerificationCode() throws Exception {
        eligible();preferenceRows.findById(patient.getId()).orElseThrow().setLanguage("en");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/voice/self-service"))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().is4xxClientError());
        var response=mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/voice/self-service")
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(patientUser)))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().string("Cache-Control","no-store")).andReturn();
        var json=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response.getResponse().getContentAsString());
        assertThat(json.get("verificationCode").asText()).matches("[0-9]{6}");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/voice/self-service/"+json.get("jobId").asLong())
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(patientUser)))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.verificationCode").doesNotExist());
    }
    @Test void selfServiceUsesDedicatedWebhookMenuAndNoRenderedClinicalCache() {
        var r=selfCall();var a=attempts.findByJobIdOrderByIdDesc(r.jobId()).get(0);
        settings.setProvider("twilio");a.setExecutionMode("twilio");jobs.findById(r.jobId()).orElseThrow().setExecutionMode("twilio");
        a.setProviderCallSid("CA"+"a".repeat(32));preferenceRows.findById(patient.getId()).orElseThrow().setVerificationMethod("STAFF_ATTESTED");
        assertThat(interaction.voice(a.getCorrelation(),a.getProviderCallSid(),null,null)).contains("numDigits=\"6\"").doesNotContain("medical history");
        assertThat(interaction.voice(a.getCorrelation(),a.getProviderCallSid(),0,r.verificationCode())).contains("medical history").contains("To end the call, press 9").contains("Thank you, ").contains("You are verified");
        assertThat(renderedTurns.findByAttemptIdAndStepNumber(a.getId(),0)).isEmpty();
        settings.setProvider("mock");
    }
    @Test void selfServiceRejectsAnotherAttemptAndExpiredCallDuration() {
        var r=selfCall();press(r.jobId(),r.verificationCode());
        var original=attempts.findByJobIdOrderByIdDesc(r.jobId()).get(0);
        var other=new CallAttempt();other.setId(-99L);other.setJobId(r.jobId());other.setPatientId(patient.getId());other.setPhone(original.getPhone());
        assertThatThrownBy(()->selfService.handle(other,jobs.findById(r.jobId()).orElseThrow(),1,"1")).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        original.setAnsweredAt(NOW.minusSeconds(settings.getMaxDurationSeconds()+1));
        assertThat(press(r.jobId(),"1").ended()).isTrue();assertThat(selfService.view(patientUser,r.jobId()).prompt()).isEmpty();
    }

    private SelfServiceCallService.Requested selfCall() {
        eligible();preferenceRows.findById(patient.getId()).orElseThrow().setLanguage("en");
        var result=selfService.request(patientUser);worker.tick();return result;
    }
    private SelfServiceCallService.View press(Long job,String digits) {
        return selfService.simulate(patientUser,job,selfService.view(patientUser,job).step(),digits);
    }
    private DoctorAvailability selfSlot() {
        patient.setState("Maharashtra");patient.setDistrict("Pune");patient.setTaluka("Haveli");patient.setVillage("Demo Village");
        var slot=new DoctorAvailability();slot.setDoctor(doctor);slot.setAvailableDate(LocalDate.of(2027,2,4));
        slot.setStartTime(LocalTime.of(10,0));slot.setEndTime(LocalTime.of(10,30));slot.setState(patient.getState());
        slot.setDistrict(patient.getDistrict());slot.setTaluka(patient.getTaluka());slot.setVillage(patient.getVillage());
        return availability.save(slot);
    }
    @Test void selfServiceRequiresConsentAndPatientRole() {
        assertThatThrownBy(()->selfService.request(doctorUser)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        eligible();var pref=preferenceRows.findById(patient.getId()).orElseThrow();pref.setLanguage("en");pref.setConsent(false);
        assertThatThrownBy(()->selfService.request(patientUser)).hasMessageContaining("NO_CONSENT");
        assertThat(selfServiceRows.count()).isZero();
    }
    @Test void selfServiceCodeIsHashedSingleUseAndBoundToPatient() {
        var r=selfCall();var stored=selfServiceRows.findById(r.jobId()).orElseThrow();
        assertThat(stored.getCodeHash()).doesNotContain(r.verificationCode());
        assertThat(selfService.view(patientUser,r.jobId()).prompt()).doesNotContain("medical history");
        var other=new UserPrincipal(users.save(new User("Other",UUID.randomUUID()+"@example.test","unused",Role.PATIENT)));
        patients.save(new Patient(users.findById(other.getId()).orElseThrow()));
        assertThatThrownBy(()->selfService.view(other,r.jobId())).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        var verified=press(r.jobId(),r.verificationCode());
        assertThat(verified.verified()).isTrue();assertThat(stored.getCodeHash()).isNull();
        assertThat(verified.prompt()).contains("medical history");
    }
    private SelfServiceCallService.Requested selfCall(String language) {
        eligible();preferenceRows.findById(patient.getId()).orElseThrow().setLanguage(language);
        var result=selfService.request(patientUser);worker.tick();return result;
    }
    @Test void selfServiceSpeaksHindiOnTwilioWithHindiVoice() {
        var r=selfCall("hi");var a=attempts.findByJobIdOrderByIdDesc(r.jobId()).get(0);
        assertThat(a.getLanguage()).isEqualTo("hi");
        assertThat(selfService.view(patientUser,r.jobId()).prompt()).contains("छह अंकों");
        settings.setProvider("twilio");
        try {
            a.setExecutionMode("twilio");jobs.findById(r.jobId()).orElseThrow().setExecutionMode("twilio");
            a.setProviderCallSid("CA"+"c".repeat(32));preferenceRows.findById(patient.getId()).orElseThrow().setVerificationMethod("STAFF_ATTESTED");
            assertThat(interaction.voice(a.getCorrelation(),a.getProviderCallSid(),null,null))
                    .contains("<Say voice=\"Polly.Kajal-Neural\" language=\"hi-IN\">").contains("छह अंकों").doesNotContain("Enter the six digit");
            assertThat(interaction.voice(a.getCorrelation(),a.getProviderCallSid(),0,r.verificationCode())).contains("चिकित्सा इतिहास");
            assertThat(interaction.voice(a.getCorrelation(),a.getProviderCallSid(),1,"9")).contains("धन्यवाद").contains("<Hangup/>");
        } finally {settings.setProvider("mock");}
    }
    @Test void selfServiceSpeaksMarathiVillageVisitWithLocalizedDate() {
        var slot=selfSlot();var r=selfCall("mr");
        assertThat(attempts.findByJobIdOrderByIdDesc(r.jobId()).get(0).getLanguage()).isEqualTo("mr");
        assertThat(press(r.jobId(),r.verificationCode()).prompt()).contains("वैद्यकीय इतिहास");
        var visits=press(r.jobId(),"3").prompt();
        assertThat(visits).contains("भारतीय वेळ 10:00").contains("2027").contains(slot.getVillage()).contains("साठी 1 दाबा").doesNotContain("India time");
    }
    @Test void selfServiceEndsWhenCallLanguageChangesMidCall() {
        var r=selfCall("hi");press(r.jobId(),r.verificationCode());
        preferenceRows.findById(patient.getId()).orElseThrow().setLanguage("en");
        assertThat(press(r.jobId(),"3").ended()).isTrue();
    }
    @SuppressWarnings("unchecked")
    @Test void adminDashboardSummarisesCallsAndIsAdminOnly() {
        var r=selfCall();press(r.jobId(),r.verificationCode());press(r.jobId(),"5"); // callback request
        var d=dashboardService.dashboard(admin);
        var kpis=(Map<String,Object>)d.get("kpis");
        assertThat((Long)kpis.get("callsToday")).isGreaterThanOrEqualTo(1L);
        assertThat((Integer)kpis.get("openCallbacks")).isGreaterThanOrEqualTo(1);
        var recent=(List<Map<String,Object>>)d.get("recentCalls");
        assertThat(recent.get(0)).containsEntry("purpose",SelfServiceCallService.PURPOSE).containsEntry("category","COMPLETED")
                .containsEntry("phoneLast4","3210").doesNotContainKey("phone");
        assertThat((List<?>)d.get("daily")).hasSize(7);
        assertThat((List<?>)d.get("openCallbacks")).isNotEmpty();
        assertThatThrownBy(()->dashboardService.dashboard(patientUser)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        assertThatThrownBy(()->dashboardService.dashboard(doctorUser)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
    }
    @Test void selfServiceWrongCodesLockAfterThreeAttempts() {
        var r=selfCall();for(int i=0;i<3;i++)press(r.jobId(),"invalid");
        assertThat(selfService.view(patientUser,r.jobId()).ended()).isTrue();
        assertThat(press(r.jobId(),r.verificationCode()).verified()).isFalse();
    }
    @Test void selfServiceExpiredCodeAndWithdrawnConsentCannotUnlock() {
        var r=selfCall();selfServiceRows.findById(r.jobId()).orElseThrow().setExpiresAt(NOW.minusSeconds(1));
        assertThat(press(r.jobId(),r.verificationCode()).verified()).isFalse();
        assertThat(selfService.view(patientUser,r.jobId()).prompt()).isEmpty();
    }
    @Test void selfServiceConsentWithdrawalSuppressesPreviouslyVerifiedPrompt() {
        var r=selfCall();press(r.jobId(),r.verificationCode());
        preferenceRows.findById(patient.getId()).orElseThrow().setConsent(false);
        assertThat(press(r.jobId(),"1").prompt()).isEmpty();
        assertThat(selfService.view(patientUser,r.jobId()).ended()).isTrue();
    }
    @Test void selfServiceDuplicateRequestDoesNotQueueAnotherCall() {
        var r=selfCall();assertThatThrownBy(()->selfService.request(patientUser)).hasMessageContaining("already active");
        assertThat(selfServiceRows.count()).isEqualTo(1);
        assertThat(jobs.findById(r.jobId()).orElseThrow().getMaxAttempts()).isEqualTo(1);
    }
    @Test void selfServiceBookingRequiresConfirmationAndDeduplicatesReplay() {
        selfSlot();var r=selfCall();press(r.jobId(),r.verificationCode());
        assertThat(press(r.jobId(),"2").prompt()).contains("Demo Village");
        var confirm=press(r.jobId(),"1");assertThat(confirm.state()).isEqualTo("CONFIRM");
        assertThat(appointments.count()).isEqualTo(1);
        var booked=press(r.jobId(),"1");assertThat(booked.appointmentId()).isNotNull();
        assertThat(appointments.count()).isEqualTo(2);
        selfService.simulate(patientUser,r.jobId(),confirm.step(),"1");
        assertThat(appointments.count()).isEqualTo(2);
        assertThat(appointments.findById(booked.appointmentId()).orElseThrow().getPatient().getId()).isEqualTo(patient.getId());
    }
    @Test void selfServiceChangedSlotIsNotBooked() {
        var slot=selfSlot();var r=selfCall();press(r.jobId(),r.verificationCode());press(r.jobId(),"2");press(r.jobId(),"1");
        slot.setVillage("Changed location");
        assertThat(press(r.jobId(),"1").state()).isEqualTo("SLOT_UNAVAILABLE");assertThat(appointments.count()).isEqualTo(1);
    }
    @Test void selfServiceOccupiedSlotIsNotBooked() {
        var slot=selfSlot();var r=selfCall();press(r.jobId(),r.verificationCode());press(r.jobId(),"2");press(r.jobId(),"1");
        var occupied=new Appointment();occupied.setPatient(patient);occupied.setDoctor(doctor);occupied.setAppointmentDate(slot.getAvailableDate());occupied.setAppointmentTime(slot.getStartTime());occupied.setStatus(AppointmentStatus.BOOKED);appointments.save(occupied);
        assertThat(press(r.jobId(),"1").state()).isEqualTo("SLOT_UNAVAILABLE");assertThat(appointments.count()).isEqualTo(2);
    }
    @Test void selfServiceReadsOnlyOwnHistoryAndNoClinicalXmlCache() {
        var own=new MedicalRecord();own.setPatient(patient);own.setDoctor(doctor);own.setVisitDate(LocalDate.of(2027,1,1));own.setDiagnosis("Synthetic diagnosis");medicalRows.save(own);
        var other=patients.save(new Patient(users.save(new User("Other",UUID.randomUUID()+"@example.test","unused",Role.PATIENT))));
        var hidden=new MedicalRecord();hidden.setPatient(other);hidden.setDoctor(doctor);hidden.setVisitDate(LocalDate.of(2027,1,2));hidden.setDiagnosis("PRIVATE OTHER RECORD");medicalRows.save(hidden);
        var r=selfCall();press(r.jobId(),r.verificationCode());var list=press(r.jobId(),"1");
        assertThat(list.prompt()).doesNotContain("2027-01-02");
        assertThat(press(r.jobId(),"1").prompt()).contains("Synthetic diagnosis").doesNotContain("PRIVATE OTHER RECORD");
    }
    @Test void selfServiceEndDoesNotOptOutAndCallbackIsDeduplicated() {
        var r=selfCall();press(r.jobId(),r.verificationCode());assertThat(press(r.jobId(),"9").ended()).isTrue();
        assertThat(preferenceRows.findById(patient.getId()).orElseThrow().isConsent()).isTrue();
        var second=selfService.request(patientUser);worker.tick();press(second.jobId(),second.verificationCode());
        var before=selfService.view(patientUser,second.jobId());press(second.jobId(),"5");
        selfService.simulate(patientUser,second.jobId(),before.step(),"5");assertThat(callbacks.count()).isEqualTo(1);
    }

    @Test void measuredLatencyIsScopedAndDeduplicatedByTurn() {
        var a=attempt();var issued=conversations.simulate(patientUser,a.getId());
        conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        conversations.measure(issued.token(),issued.callSid(),1,125);conversations.measure(issued.token(),issued.callSid(),1,900);
        assertThat(a.getMeasuredResponses()).isEqualTo(1);assertThat(a.getResponseLatencyTotalMs()).isEqualTo(125);
        var metrics=(Map<?,?>)portal.metrics(patientUser).get("mock");assertThat(metrics.get("meanResponseLatencyMs")).isEqualTo(125.0);
    }
    @Test void duplicateApprovalReturnsSameNotificationTaskAndJob() {
        var request=new FollowUpReminderRequest();request.setPatientId(patient.getId());
        request.setFollowUpDate(LocalDate.now().plusDays(1));request.setReminderMessage("Approved synthetic message");
        var first=followUpService.createReminder(doctorUser,request);
        var repeated=followUpService.createReminder(doctorUser,request);
        assertThat(repeated.getId()).isEqualTo(first.getId());assertThat(notificationRows.count()).isEqualTo(1);
        assertThat(followups.count()).isEqualTo(1);assertThat(jobs.count()).isEqualTo(1);
    }
    @Autowired org.springframework.test.web.servlet.MockMvc mvc;
    UserPrincipal patientUser, doctorUser, admin;
    Patient patient; Doctor doctor;

    @BeforeEach void setup() {
        settings.setProvider("mock"); settings.setCallingEnabled(true);
        var c=new VoiceControl();c.setId(1L);c.setEnabled(true);controls.save(c);
        var pu=users.save(new User("Synthetic Patient",UUID.randomUUID()+"@example.test","unused",Role.PATIENT));
        patient=patients.save(new Patient(pu)); patientUser=new UserPrincipal(pu);
        var du=users.save(new User("Synthetic Doctor",UUID.randomUUID()+"@example.test","unused",Role.DOCTOR));
        doctor=new Doctor(du,specializations.save(new Specialization("Voice Test")));doctor.setVerificationStatus("verified");doctor=doctors.save(doctor);doctorUser=new UserPrincipal(du);
        var existing=new Appointment();existing.setPatient(patient);existing.setDoctor(doctor);existing.setAppointmentDate(LocalDate.of(2027,2,3));existing.setAppointmentTime(LocalTime.NOON);appointments.save(existing);
        admin=new UserPrincipal(users.save(new User("Synthetic Admin",UUID.randomUUID()+"@example.test","unused",Role.ADMIN)));
    }
    private void eligible() {
        preferences.update(patientUser,new VoicePreferenceService.Update("+919876543210","mr","Asia/Kolkata",LocalTime.of(9,0),LocalTime.of(18,0),true));
        preferences.simulateVerification(patientUser);
    }
    private FollowUpTask task() {return workflow.createFollowup(patient.getId(),doctor.getId(),doctorUser.getId(),LocalDate.of(2027,2,1),"Return for the approved follow-up.");}
    private CallAttempt attempt() {eligible();task();worker.tick();return attempts.findAll().get(0);}

    @Test void conversationBindsCallRejectsReplayAndDoesNotStoreRawToken() {
        var a=attempt();var issued=conversations.simulate(patientUser,a.getId());
        assertThat(conversationRows.findByAttemptId(a.getId()).orElseThrow().getTokenHash()).doesNotContain(issued.token());
        assertThatThrownBy(()->conversations.connect(issued.token(),"other-call")).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        conversations.connect(issued.token(),issued.callSid());
        assertThatThrownBy(()->conversations.connect(issued.token(),issued.callSid())).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        conversations.advance(issued.token(),issued.callSid(),1);
        assertThatThrownBy(()->conversations.tool(issued.token(),issued.callSid(),1,"request_staff_callback",Map.of("patientId",patient.getId()))).isInstanceOf(com.arogya.rural.exception.BadRequestException.class);
        conversations.advance(issued.token(),issued.callSid(),2);
        assertThatThrownBy(()->conversations.tool(issued.token(),issued.callSid(),1,"request_staff_callback",Map.of())).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        assertThat(callbacks.count()).isZero();
    }
    @Test void conversationRevokedConsentCannotExecuteTools() {
        var a=attempt();var issued=conversations.simulate(patientUser,a.getId());conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        preferenceRows.findById(patient.getId()).orElseThrow().setConsent(false);
        assertThatThrownBy(()->conversations.tool(issued.token(),issued.callSid(),1,"request_staff_callback",Map.of())).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
    }
    @Test void conversationCallbackIsIdempotentAndOptOutOverridesIt() {
        var a=attempt();var issued=conversations.simulate(patientUser,a.getId());conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        var first=conversations.tool(issued.token(),issued.callSid(),1,"request_staff_callback",Map.of());
        assertThat(conversations.tool(issued.token(),issued.callSid(),1,"request_staff_callback",Map.of())).isEqualTo(first);
        assertThat(callbacks.count()).isEqualTo(1);
        conversations.tool(issued.token(),issued.callSid(),1,"opt_out_of_calls",Map.of());
        assertThat(suppressions.existsByPhone(a.getPhone())).isTrue();assertThat(a.getOutcome()).isEqualTo("OPTED_OUT");
    }
    @Test void conversationProposalRequiresExactAuthenticatedConfirmation() {
        eligible();var original=appointments.findAll().get(0);workflow.appointmentChanged(original,false);
        var job=jobs.findAll().get(0);job.setScheduledAt(NOW);worker.tick();var a=attempts.findAll().get(0);
        var slot=new DoctorAvailability();slot.setDoctor(doctor);slot.setAvailableDate(LocalDate.of(2027,2,4));slot.setStartTime(LocalTime.NOON);slot.setEndTime(LocalTime.of(12,30));slot.setVillage("Synthetic Clinic");availability.save(slot);
        var issued=conversations.simulate(patientUser,a.getId());conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        var proposal=conversations.tool(issued.token(),issued.callSid(),1,"propose_reschedule",Map.of("slotId",slot.getId()));String id=(String)proposal.get("proposalId");
        assertThat(conversations.tool(issued.token(),issued.callSid(),1,"confirm_reschedule",Map.of("proposalId",id)).get("status")).isEqualTo("AUTHENTICATED_CONFIRMATION_REQUIRED");
        assertThat(original.getAppointmentDate()).isEqualTo(LocalDate.of(2027,2,3));
        assertThatThrownBy(()->conversations.confirm(doctorUser,id)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        assertThat(conversations.confirm(patientUser,id).get("status")).isEqualTo("CONFIRMED");
        assertThat(original.getAppointmentDate()).isEqualTo(LocalDate.of(2027,2,4));
        assertThat(conversations.confirm(patientUser,id).get("status")).isEqualTo("CONFIRMED");
    }
    @Test void expiredConversationAndUnauthenticatedAgentFailClosed() throws Exception {
        var a=attempt();var issued=conversations.simulate(patientUser,a.getId());conversationRows.findByAttemptId(a.getId()).orElseThrow().setExpiresAt(NOW);
        assertThatThrownBy(()->conversations.connect(issued.token(),issued.callSid())).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/voice-agent/connect").contentType("application/json").content("{\"callSid\":\"anything\"}"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isForbidden());
    }
    private VoiceProposal pendingProposal() {
        eligible();var original=appointments.findAll().get(0);workflow.appointmentChanged(original,false);
        jobs.findAll().get(0).setScheduledAt(NOW);worker.tick();var a=attempts.findAll().get(0);
        var slot=new DoctorAvailability();slot.setDoctor(doctor);slot.setAvailableDate(LocalDate.of(2027,2,4));slot.setStartTime(LocalTime.NOON);slot.setEndTime(LocalTime.of(12,30));slot.setVillage("Synthetic Clinic");availability.save(slot);
        var issued=conversations.simulate(patientUser,a.getId());conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        var result=conversations.tool(issued.token(),issued.callSid(),1,"propose_reschedule",Map.of("slotId",slot.getId()));
        return proposalRows.findById((String)result.get("proposalId")).orElseThrow();
    }
    @Test void proposedSlotTakenBeforeConfirmationDoesNotChangeSource() {
        var p=pendingProposal();
        var u=users.save(new User("Other patient",UUID.randomUUID()+"@example.test","unused",Role.PATIENT));var other=patients.save(new Patient(u));
        var booked=new Appointment();booked.setPatient(other);booked.setDoctor(doctor);booked.setAppointmentDate(p.getTargetDate());booked.setAppointmentTime(p.getTargetTime());appointments.saveAndFlush(booked);
        assertThatThrownBy(()->conversations.confirm(patientUser,p.getId())).isInstanceOf(com.arogya.rural.exception.BadRequestException.class);
        assertThat(appointments.findById(p.getAppointmentId()).orElseThrow().getAppointmentDate()).isEqualTo(LocalDate.of(2027,2,3));
    }
    @Test void expiredProposalAndChangedLocationCannotBeConfirmed() {
        var p=pendingProposal();availability.findById(p.getSlotId()).orElseThrow().setVillage("Changed clinic");
        assertThatThrownBy(()->conversations.confirm(patientUser,p.getId())).isInstanceOf(com.arogya.rural.exception.BadRequestException.class);
        p.setExpiresAt(NOW.minusSeconds(1));
        assertThatThrownBy(()->conversations.confirm(patientUser,p.getId())).isInstanceOf(com.arogya.rural.exception.BadRequestException.class);
    }
    @Test void retentionDeletesExpiredConversationAfterItsProposal() {
        var p=pendingProposal();var s=conversationRows.findById(p.getConversationId()).orElseThrow();
        p.setExpiresAt(NOW.minus(Duration.ofDays(31)));s.setExpiresAt(p.getExpiresAt());
        retention.redact();assertThat(proposalRows.count()).isZero();assertThat(conversationRows.count()).isZero();
        assertThat(attempts.count()).isEqualTo(1); // Structured delivery evidence remains.
    }
    @Test void callbackAssignmentRequiresAuthorizedStaff() {
        var a=attempt();interaction.simulate(patientUser,a.getId(),"CALLBACK_REQUESTED");var cb=callbacks.findAll().get(0);
        assertThatThrownBy(()->portal.assign(patientUser,cb.getId(),doctorUser.getId())).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        portal.assign(admin,cb.getId(),doctorUser.getId());assertThat(cb.getStatus()).isEqualTo("ASSIGNED");
        assertThat(cb.getAssignedUserId()).isEqualTo(doctorUser.getId());
    }

    @Test void preferencesAreOptInAndPhoneChangesInvalidateVerification() {
        assertThat(preferences.get(patientUser).isConsent()).isFalse();eligible();
        var changed=preferences.update(patientUser,new VoicePreferenceService.Update("+14155552671","en","UTC",LocalTime.of(9,0),LocalTime.of(18,0),true));
        assertThat(changed.getVerifiedAt()).isNull();assertThat(changed.getVerificationMethod()).isNull();
        assertThat(changed.getConsentSource()).isEqualTo("authenticated-preferences-form");
    }
    @Test void endToEndMockCallbackDoesNotCompleteClinicalTask() {
        var a=attempt();assertThat(a.getProviderCallSid()).startsWith("MOCK-");
        interaction.simulate(patientUser,a.getId(),"CALLBACK_REQUESTED");
        interaction.simulate(patientUser,a.getId(),"CALLBACK_REQUESTED");
        assertThat(callbacks.count()).isEqualTo(1);
        assertThat(followups.findAll().get(0).getStatus()).isEqualTo("CALLBACK_REQUESTED");
        portal.resolve(doctorUser,callbacks.findAll().get(0).getId(),"Clinic callback completed.");
        assertThat(callbacks.findAll().get(0).getStatus()).isEqualTo("RESOLVED");
        assertThat(portal.overview(patientUser,0).get("totalJobs")).isEqualTo(1L);
    }
    @Test void noConsentPreventsDispatchButPreservesFollowup() {
        task();assertThat(dispatch.claim()).isEmpty();
        assertThat(followups.count()).isEqualTo(1);assertThat(jobs.findAll().get(0).getCancellationReason()).isEqualTo("NO_CONSENT");
    }
    @Test void simulatedVerificationCannotBeUsedForLiveDispatch() {
        eligible();settings.setProvider("twilio");task();
        assertThat(dispatch.claim()).isEmpty();assertThat(jobs.findAll().get(0).getCancellationReason()).isEqualTo("UNVERIFIED_CONTACT");
    }
    @Test void providerSwitchCannotConvertMockJobs() {
        eligible();task();settings.setProvider("twilio");assertThat(dispatch.claim()).isEmpty();
        assertThat(jobs.findAll().get(0).getCancellationReason()).isEqualTo("MODE_CHANGED");
    }
    @Test void optedOutContactCancelsPendingJobsAndPreventsClaim() {
        eligible();task();preferences.update(patientUser,new VoicePreferenceService.Update("+919876543210","mr","Asia/Kolkata",LocalTime.of(9,0),LocalTime.of(18,0),false));
        assertThat(dispatch.claim()).isEmpty();assertThat(jobs.findAll().get(0).getState()).isEqualTo("CANCELLED");
    }
    @Test void wrongPersonSuppressesNumberAndCreatesNoCallback() {
        var a=attempt();interaction.simulate(patientUser,a.getId(),"WRONG_PERSON");
        assertThat(suppressions.existsByPhone("+919876543210")).isTrue();assertThat(callbacks.count()).isZero();
        task();assertThat(dispatch.claim()).isEmpty();
    }
    @Test void busyCallSchedulesBoundedRetryAndDuplicateCannotChangeOutcome() {
        var a=attempt();interaction.simulate(patientUser,a.getId(),"BUSY");
        assertThat(jobs.findById(a.getJobId()).orElseThrow().getState()).isEqualTo("RETRY_SCHEDULED");
        interaction.simulate(patientUser,a.getId(),"CALLBACK_REQUESTED");assertThat(callbacks.count()).isZero();
        assertThat(dispatch.claim()).isEmpty();
    }
    @Test void ambiguousDispatchIsNotBlindlyRetried() {
        eligible();task();var d=dispatch.claim().orElseThrow();dispatch.unknown(d);
        assertThat(jobs.findById(d.jobId()).orElseThrow().getState()).isEqualTo("DISPATCH_UNKNOWN");
        assertThat(dispatch.claim()).isEmpty();
        assertThatThrownBy(()->portal.retry(admin,d.jobId())).isInstanceOf(RuntimeException.class);
    }
    @Test void expiredLeaseCannotAuthorizeDispatch() {
        eligible();task();var d=dispatch.claim().orElseThrow();
        jobs.findById(d.jobId()).orElseThrow().setLeaseExpiresAt(NOW.minusSeconds(1));
        assertThat(dispatch.recheck(d)).isFalse();
    }
    @Test void unrelatedPatientCannotReadOrSimulateAnotherCall() {
        var a=attempt();var u=users.save(new User("Other",UUID.randomUUID()+"@example.test","unused",Role.PATIENT));patients.save(new Patient(u));
        var other=new UserPrincipal(u);assertThat(portal.overview(other,0).get("totalJobs")).isEqualTo(0L);
        assertThatThrownBy(()->interaction.simulate(other,a.getId(),"CALLBACK_REQUESTED")).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
    }
    @Test void doctorCannotManageFollowupsForUnrelatedPatient() {
        var du=users.save(new User("Other doctor",UUID.randomUUID()+"@example.test","unused",Role.DOCTOR));
        var d=new Doctor(du,doctor.getSpecialization());d.setVerificationStatus("verified");doctors.save(d);
        var f=task();assertThatThrownBy(()->workflow.finishFollowup(new UserPrincipal(du),f.getId(),"COMPLETED")).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
    }
    @Test void appointmentBookingAndCancellationManageDurableJobs() {
        eligible();
        var slot=new DoctorAvailability();slot.setDoctor(doctor);slot.setAvailableDate(LocalDate.of(2027,2,2));slot.setStartTime(LocalTime.of(10,0));slot.setEndTime(LocalTime.of(10,30));availability.save(slot);
        var r=new CreateAppointmentRequest();r.setDoctorId(doctor.getId());r.setAppointmentDate(slot.getAvailableDate());r.setAppointmentTime(slot.getStartTime());
        var booked=appointmentService.bookAppointment(patientUser,r);
        assertThat(jobs.findByAppointmentId(booked.getId())).hasSize(1);
        var update=new UpdateAppointmentRequest();update.setStatus("cancelled");appointmentService.updateAppointment(patientUser,booked.getId(),update);
        assertThat(jobs.findByAppointmentId(booked.getId()).get(0).getState()).isEqualTo("CANCELLED");
    }
    @Test void expiredFollowupNeverDispatches() {
        eligible();workflow.createFollowup(patient.getId(),doctor.getId(),doctorUser.getId(),LocalDate.of(2027,1,1),"Old follow-up");
        assertThat(dispatch.claim()).isEmpty();assertThat(jobs.findAll().get(0).getCancellationReason()).isEqualTo("EXPIRED");
    }
    @Test void preferenceHttpEndpointRequiresAuthentication() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/voice/preferences"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isUnauthorized());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/voice/preferences")
            .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(patientUser)))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.consent").value(false));
    }
    @Test void patientCannotEnableCallingViaHttp() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/voice/control")
            .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(patientUser))
            .contentType("application/json").content("{\"enabled\":true}"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isForbidden());
    }
    @Test void unsignedProviderWebhookIsRejected() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/webhooks/twilio/status")
            .contentType("application/x-www-form-urlencoded").param("correlation","test"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isForbidden());
    }
    @Test void equivalentFollowupApprovalDoesNotCreateDuplicateJob() {
        task();task();assertThat(followups.count()).isEqualTo(1);assertThat(jobs.count()).isEqualTo(1);
    }

    // ---- Calling agent: "no doctor visits" reported although the doctor had published a slot ----
    @Autowired DoctorLeaveRepository leaveRows;

    /** The reported case: the only village visit has already started and the caller booked it earlier. */
    @Test void startedVisitBookedByCallerIsExplainedWithoutBlamingTheAddress() {
        var slot=selfSlot();slot.setAvailableDate(LocalDate.of(2027,2,1)); // 10:00 India time; NOW is 15:30 India time.
        var own=new Appointment();own.setPatient(patient);own.setDoctor(doctor);own.setAppointmentDate(slot.getAvailableDate());
        own.setAppointmentTime(slot.getStartTime());own.setStatus(AppointmentStatus.COMPLETED);appointments.save(own);
        var r=selfCall();press(r.jobId(),r.verificationCode());
        String visits=press(r.jobId(),"3").prompt();
        assertThat(visits).contains("Visits that have already started cannot be booked").doesNotContain("village address").doesNotContain("Demo Village");
        press(r.jobId(),"0");
        assertThat(press(r.jobId(),"2").prompt()).contains("Visits that have already started cannot be booked").doesNotContain("village address");
    }
    @Test void bookedUpcomingVisitIsReportedAsBookedAndListedUnderVisits() {
        var slot=selfSlot();
        var own=new Appointment();own.setPatient(patient);own.setDoctor(doctor);own.setAppointmentDate(slot.getAvailableDate());
        own.setAppointmentTime(slot.getStartTime());own.setStatus(AppointmentStatus.BOOKED);appointments.save(own);
        var r=selfCall();press(r.jobId(),r.verificationCode());
        assertThat(press(r.jobId(),"2").prompt()).contains("already booked").contains("then 4").doesNotContain("village address");
        press(r.jobId(),"0");
        assertThat(press(r.jobId(),"3").prompt()).contains("Demo Village");
    }
    @Test void missingVillageAddressKeepsTheOriginalAddressHint() {
        selfSlot();patient.setVillage(null);
        var r=selfCall();press(r.jobId(),r.verificationCode());
        assertThat(press(r.jobId(),"2").prompt()).contains("village address");
    }
    @Test void emptyVillageListIsLocalised() {
        selfSlot();patient.setVillage("Another Village");
        var r=selfCall("hi");press(r.jobId(),r.verificationCode());
        assertThat(press(r.jobId(),"3").prompt()).contains("शुरू हो चुके").doesNotContain("Visits that");
    }
    private CallAttempt reminderAttempt() {
        eligible();var original=appointments.findAll().get(0);workflow.appointmentChanged(original,false);
        jobs.findAll().get(0).setScheduledAt(NOW);worker.tick();return attempts.findAll().get(0);
    }
    @SuppressWarnings("unchecked")
    @Test void agentSlotSearchExplainsAnEmptyDateAndOffersNextDates() {
        var a=reminderAttempt();
        var later=new DoctorAvailability();later.setDoctor(doctor);later.setAvailableDate(LocalDate.of(2027,2,6));later.setStartTime(LocalTime.of(9,0));later.setEndTime(LocalTime.of(9,30));later.setVillage("Synthetic Clinic");availability.save(later);
        var issued=conversations.simulate(patientUser,a.getId());conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        var empty=conversations.tool(issued.token(),issued.callSid(),1,"get_available_slots",Map.of("date","2027-02-04"));
        assertThat((List<?>)empty.get("slots")).isEmpty();
        assertThat(empty.get("reason")).isEqualTo("NO_SLOTS_ON_DATE");
        assertThat((List<String>)empty.get("nextDates")).containsExactly("2027-02-06");
        var found=conversations.tool(issued.token(),issued.callSid(),1,"get_available_slots",Map.of("date","2027-02-06"));
        assertThat((List<?>)found.get("slots")).hasSize(1);assertThat(found).doesNotContainKey("reason");
        var leave=new DoctorLeave();leave.setDoctor(doctor);leave.setFromDate(LocalDate.of(2027,2,4));leave.setToDate(LocalDate.of(2027,2,4));leaveRows.save(leave);
        assertThat(conversations.tool(issued.token(),issued.callSid(),1,"get_available_slots",Map.of("date","2027-02-04")).get("reason")).isEqualTo("DOCTOR_ON_LEAVE");
    }
    @Test void agentDateWindowUsesIndiaToday() {
        // The 90-day window is counted from India's date, the same calendar the model resolves dates in.
        var a=reminderAttempt();
        var issued=conversations.simulate(patientUser,a.getId());conversations.connect(issued.token(),issued.callSid());conversations.advance(issued.token(),issued.callSid(),1);
        LocalDate indiaToday=NOW.atZone(ZoneId.of("Asia/Kolkata")).toLocalDate();
        assertThat(conversations.tool(issued.token(),issued.callSid(),1,"get_available_slots",Map.of("date",indiaToday.plusDays(90).toString()))).containsKey("slots");
        assertThatThrownBy(()->conversations.tool(issued.token(),issued.callSid(),1,"get_available_slots",Map.of("date",indiaToday.plusDays(91).toString())))
            .isInstanceOf(com.arogya.rural.exception.BadRequestException.class);
    }
}
