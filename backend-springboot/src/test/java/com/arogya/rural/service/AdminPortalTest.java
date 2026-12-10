package com.arogya.rural.service;

import com.arogya.rural.entity.*;
import com.arogya.rural.repository.*;
import com.arogya.rural.dto.request.*;
import com.arogya.rural.enums.*;
import com.arogya.rural.security.*;
import com.arogya.rural.exception.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import java.math.BigDecimal;
import java.time.*;
import java.nio.file.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test") @Transactional
class AdminPortalTest {
    @Autowired AuthService auth;
    @Autowired VerificationService verification;
    @Autowired VerificationDocumentService documents;
    @Autowired AdminQueryService queries;
    @Autowired AdminActionService actions;
    @Autowired AvailabilityService availability;
    @Autowired AppointmentService appointments;
    @Autowired DoctorService doctorService;
    @Autowired UserRepository users;
    @Autowired DoctorRepository doctors;
    @Autowired PatientRepository patients;
    @Autowired SpecializationRepository specializations;
    @Autowired AdminAuditLogRepository audits;
    @Autowired NotificationRepository notifications;
    @Autowired ConsultationInvoiceRepository invoices;
    @Autowired AppointmentRepository appointmentRepository;
    @Autowired JwtService jwt;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired MedicalRecordService records;
    @Autowired PrescriptionService prescriptions;
    private Doctor doctor;
    private Patient patient;
    private UserPrincipal admin,provider,person;
    private static final Path directory;
    static { try { directory=Files.createTempDirectory("arogya-verification-tests-"); } catch(Exception e) {throw new RuntimeException(e);} }
    @DynamicPropertySource static void properties(DynamicPropertyRegistry r) {r.add("app.verification.directory",()->directory.toString());}
    @AfterAll static void clean() throws Exception {try(var paths=Files.walk(directory)){for(Path p:paths.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(p);}}
    @BeforeEach void setup() {
        String suffix=UUID.randomUUID().toString();
        User a=users.save(new User("Admin","admin-"+suffix+"@example.com","unused",Role.ADMIN));admin=new UserPrincipal(a);
        RegisterRequest r=request();r.setEmail("doctor-"+suffix+"@example.com");r.setMedicalCouncilRegistrationNumber("DEMO-"+suffix);
        Long doctorId=auth.register(r).getUser().getDoctorId();doctor=doctors.findById(doctorId).orElseThrow();provider=new UserPrincipal(doctor.getUser());
        User u=users.save(new User("Patient","patient-"+suffix+"@example.com","unused",Role.PATIENT));patient=new Patient(u);patient.setState("Maharashtra");patient.setDistrict("Gondia");patient.setTaluka("Tirora");patient.setVillage("Mundikota");patient=patients.save(patient);person=new UserPrincipal(u);
    }
    private RegisterRequest request() {
        RegisterRequest r=new RegisterRequest();r.setName("Dr Rahul Patil");r.setEmail("demo-"+UUID.randomUUID()+"@example.com");r.setPassword("Password#2026");r.setRole("doctor");r.setSpecializationId(specializations.save(new Specialization("General "+UUID.randomUUID())).getId());r.setQualification(" MBBS ");r.setExperienceYears(5);r.setConsultationFee(new BigDecimal("300.00"));r.setMedicalCouncilName(" DEMO Council ");r.setMedicalCouncilRegistrationNumber("DEMO-"+UUID.randomUUID());r.setRegistrationState(" Maharashtra ");return r;
    }
    private String token(UserPrincipal p) {return "Bearer "+jwt.generateToken(users.findById(p.getId()).orElseThrow());}
    private DoctorVerificationDocument upload() throws Exception {return documents.upload(provider,"registration",new MockMultipartFile("file","DEMO.pdf","application/pdf","%PDF-1.4 DEMO certificate".getBytes()));}
    private void approve() throws Exception {upload();verification.submit(provider);verification.review(admin,doctor.getId(),true,Map.of("verificationNote","Manual DEMO review"));}
    private CreateAvailabilityRequest slot() {CreateAvailabilityRequest r=new CreateAvailabilityRequest();r.setAvailableDate(LocalDate.now().plusDays(3));r.setStartTime(LocalTime.of(10,0));r.setEndTime(LocalTime.of(10,30));r.setState("Maharashtra");r.setDistrict("Gondia");r.setTaluka("Tirora");r.setVillage("Mundikota");return r;}
    private Long book() {availability.createAvailability(provider,slot());CreateAppointmentRequest r=new CreateAppointmentRequest();r.setDoctorId(doctor.getId());r.setAppointmentDate(slot().getAvailableDate());r.setAppointmentTime(slot().getStartTime());return appointments.bookAppointment(person,r).getId();}
    private void complete(Long id) {UpdateAppointmentRequest r=new UpdateAppointmentRequest();r.setStatus("completed");appointments.updateAppointment(provider,id,r);}
    @Test void publicAdminRegistrationForbidden() throws Exception {RegisterRequest r=request();r.setRole("admin");mvc.perform(post("/api/auth/register").contentType("application/json").content(json.writeValueAsString(r))).andExpect(status().isForbidden());}
    @Test void registrationStartsPendingAndTrimsProfessionalFields() {assertThat(doctor.getVerificationStatus()).isEqualTo("pending");assertThat(doctor.getMedicalCouncilName()).isEqualTo("DEMO Council");assertThat(doctor.getQualification()).isEqualTo("MBBS");assertThat(doctor.getInternalRegistrationId()).isNull();}
    @Test void duplicateCouncilRegistrationRejected() {RegisterRequest r=request();r.setMedicalCouncilRegistrationNumber(doctor.getMedicalCouncilRegistrationNumber());assertThatThrownBy(()->auth.register(r)).isInstanceOf(ConflictException.class);}
    @Test void pendingDoctorCanLogin() {LoginRequest r=new LoginRequest();r.setEmail(doctor.getUser().getEmail());r.setPassword("Password#2026");assertThat(auth.login(r).getToken()).isNotBlank();}
    @Test void pendingDoctorCannotPublishAndIsHidden() {assertThatThrownBy(()->availability.createAvailability(provider,slot())).isInstanceOf(AccessDeniedException.class);assertThat(doctorService.listDoctors(null)).noneMatch(d->d.getId().equals(doctor.getId()));}
    @Test void queueDetailAndAuditAreAdminOnly() throws Exception {for(String path:List.of("/api/admin/doctors","/api/admin/patients","/api/admin/audit-logs")){mvc.perform(get(path).header("Authorization",token(person))).andExpect(status().isForbidden());mvc.perform(get(path).header("Authorization",token(provider))).andExpect(status().isForbidden());mvc.perform(get(path).header("Authorization",token(admin))).andExpect(status().isOk());}mvc.perform(get("/api/admin/doctors/"+doctor.getId()).header("Authorization",token(admin))).andExpect(status().isOk()).andExpect(jsonPath("verificationStatus").value("pending")).andExpect(jsonPath("passwordHash").doesNotExist());}
    @Test void nonAdminCannotApprove() throws Exception {mvc.perform(post("/api/admin/doctors/"+doctor.getId()+"/verify").header("Authorization",token(provider)).contentType("application/json").content("{}")).andExpect(status().isForbidden());}
    @Test void approvalRequiresCertificate() {assertThatThrownBy(()->verification.review(admin,doctor.getId(),true,Map.of())).isInstanceOf(BadRequestException.class);}
    @Test void approvalRequiresProfessionalDetails() throws Exception {upload();doctor.setMedicalCouncilName(null);assertThatThrownBy(()->verification.review(admin,doctor.getId(),true,Map.of())).isInstanceOf(BadRequestException.class);}
    @Test void approvalGeneratesStableIdAuditAndNotification() throws Exception {approve();String id=doctor.getInternalRegistrationId();assertThat(id).matches("AR-DR-\\d{4}-\\d{6,}");verification.review(admin,doctor.getId(),true,Map.of());assertThat(doctor.getInternalRegistrationId()).isEqualTo(id);assertThat(doctor.getVerificationStatus()).isEqualTo("verified");assertThat(audits.findAll()).anyMatch(a->a.getAction().equals("DOCTOR_VERIFIED")&&a.getTargetId().equals(doctor.getId()));assertThat(notifications.findByUserIdOrderByIdDesc(provider.getId())).anyMatch(n->n.getMessage().contains(id));}
    @Test void rejectionRequiresReasonAndCanResubmit() throws Exception {upload();assertThatThrownBy(()->verification.review(admin,doctor.getId(),false,Map.of("reason"," "))).isInstanceOf(BadRequestException.class);verification.review(admin,doctor.getId(),false,Map.of("reason","Unreadable certificate"));assertThat(doctor.getInternalRegistrationId()).isNull();verification.submit(provider);assertThat(doctor.getVerificationStatus()).isEqualTo("pending");assertThat(doctor.getVerificationSubmittedAt()).isNotNull();}
    @Test void verifiedDoctorCanPublishAndAppearsInSearch() throws Exception {approve();availability.createAvailability(provider,slot());assertThat(doctorService.listDoctors(null)).anyMatch(d->d.getId().equals(doctor.getId()));}
    @Test void suspensionHidesDoctorAndSlotsAndBlocksBookingAndOldJwt() throws Exception {approve();Long id=book();String oldToken=token(provider);actions.account(admin,"doctors",doctor.getId(),true,"Review needed");assertThat(doctorService.listDoctors(null)).noneMatch(d->d.getId().equals(doctor.getId()));assertThat(availability.listAvailability(person,doctor.getId(),null,null,null,null,null)).isEmpty();assertThat(queries.detail("doctors",doctor.getId()).get("futureBookedAppointments")).isEqualTo(1L);assertThat(appointmentRepository.findById(id)).isPresent();CreateAppointmentRequest r=new CreateAppointmentRequest();r.setDoctorId(doctor.getId());r.setAppointmentDate(slot().getAvailableDate());r.setAppointmentTime(slot().getStartTime());assertThatThrownBy(()->appointments.bookAppointment(person,r)).isInstanceOf(AccessDeniedException.class);mvc.perform(get("/api/appointments").header("Authorization",oldToken)).andExpect(status().isForbidden());actions.account(admin,"doctors",doctor.getId(),false,"");assertThat(doctorService.listDoctors(null)).anyMatch(d->d.getId().equals(doctor.getId()));}
    @Test void appointmentAndScheduleFiltersAreDatabaseBacked() throws Exception {approve();book();assertThat(queries.list("appointments",Map.of("doctorId",doctor.getId().toString(),"status","booked","village","Mundikota")).get("total")).isEqualTo(1L);assertThat(queries.list("appointments",Map.of("doctorId",doctor.getId().toString(),"status","completed")).get("total")).isEqualTo(0L);assertThat(queries.list("schedules",Map.of("doctorId",doctor.getId().toString(),"village","Missing")).get("total")).isEqualTo(0L);}
    @Test void completionIsIdempotentWithFeeSnapshotAndPaymentAudit() throws Exception {approve();Long id=book();complete(id);complete(id);var bills=invoices.findAll().stream().filter(i->i.getAppointment().getId().equals(id)).toList();assertThat(bills).hasSize(1);var bill=bills.get(0);doctor.setConsultationFee(new BigDecimal("500.00"));assertThat(bill.getAmount()).isEqualByComparingTo("300.00");assertThat(bill.getConsultationFeeSnapshot()).isEqualByComparingTo("300.00");actions.payment(admin,bill.getId(),"paid");assertThat(bill.getPaymentStatus()).isEqualTo("paid");assertThat(audits.findAll()).anyMatch(a->a.getAction().equals("BILL_STATUS_UPDATED")&&a.getTargetId().equals(bill.getId()));}
    @Test void documentFormatsAndMissingFilesAreHandled() throws Exception {
        byte[][] fixtures = {"%PDF-1.4 synthetic".getBytes(), {(byte)255,(byte)216,(byte)255,0}, {(byte)137,80,78,71,13,10,26,10}};
        String[] names = {"certificate.pdf", "certificate.jpeg", "certificate.png"};
        String[] mimes = {"application/pdf", "image/jpeg", "image/png"};
        var otherUser = users.save(new User("Other Doctor", UUID.randomUUID()+"@example.invalid", "unused", Role.DOCTOR));
        for (int i=0; i<fixtures.length; i++) {
            var doc = documents.upload(provider,"registration",new MockMultipartFile("file",names[i],mimes[i],fixtures[i]));
            String path = "/api/admin/doctors/"+doctor.getId()+"/documents/"+doc.getId();
            for (boolean download : new boolean[]{false,true}) {
                mvc.perform(get(path).param("download",String.valueOf(download)).header("Authorization",token(admin)))
                    .andExpect(status().isOk()).andExpect(content().bytes(fixtures[i])).andExpect(content().contentType(mimes[i]))
                    .andExpect(header().string("Content-Disposition",org.hamcrest.Matchers.startsWith(download?"attachment":"inline")));
            }
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            mvc.perform(get(path).header("Authorization",token(person))).andExpect(status().isForbidden());
            mvc.perform(get("/api/doctors/verification/documents/"+doc.getId()).header("Authorization",token(new UserPrincipal(otherUser)))).andExpect(status().isForbidden());
            mvc.perform(get("/api/admin/doctors/999999/documents/"+doc.getId()).header("Authorization",token(admin))).andExpect(status().isNotFound());
            Files.delete(directory.resolve(doc.getStoredFileName()));
            mvc.perform(get(path).header("Authorization",token(admin))).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("upload it again")));
        }
    }
    @Test void documentDownloadRequiresOwnerOrAdmin() throws Exception {var doc=upload();mvc.perform(get("/api/doctors/verification/documents/"+doc.getId())).andExpect(status().isUnauthorized());mvc.perform(get("/api/doctors/verification/documents/"+doc.getId()).header("Authorization",token(person))).andExpect(status().isForbidden());mvc.perform(get("/api/doctors/verification/documents/"+doc.getId()).header("Authorization",token(provider))).andExpect(status().isOk());mvc.perform(get("/api/admin/doctors/"+doctor.getId()+"/documents/"+doc.getId()).header("Authorization",token(admin))).andExpect(status().isOk());}
    @Test void invalidAndOversizedDocumentsRejected() {assertThatThrownBy(()->documents.upload(provider,"registration",new MockMultipartFile("file","bad.pdf","application/pdf","hello".getBytes()))).isInstanceOf(BadRequestException.class);assertThatThrownBy(()->documents.upload(provider,"registration",new MockMultipartFile("file","big.pdf","application/pdf",new byte[5*1024*1024+1]))).isInstanceOf(BadRequestException.class);}
    @Test void verifiedDetailsCannotBeChangedByDoctor() throws Exception {approve();assertThatThrownBy(()->verification.update(provider,request())).isInstanceOf(ConflictException.class);}
    @Test void dashboardIncludesTwelveWeekTrends() throws Exception {mvc.perform(get("/api/admin/dashboard").header("Authorization",token(admin))).andExpect(status().isOk()).andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.trends.weeks.length()").value(12)).andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.trends.completed.length()").value(12));}
    @Test void overviewReportsCsvAndPaginationWork() throws Exception {approve();complete(book());for(String path:List.of("dashboard","reports/summary","exports/doctors.csv","exports/appointments.csv","exports/billing.csv")) mvc.perform(get("/api/admin/"+path).header("Authorization",token(admin))).andExpect(status().isOk());assertThat(queries.list("doctors",Map.of("limit","1000")).get("limit")).isEqualTo(100);assertThatThrownBy(()->queries.list("doctors",Map.of("page","0"))).isInstanceOf(BadRequestException.class);}
    @Test void clinicalWorkflowAndBookingNotificationsRemainAvailable() throws Exception {approve();Long id=book();CreateMedicalRecordRequest r=new CreateMedicalRecordRequest();r.setPatientId(patient.getId());r.setDiagnosis("DEMO follow-up");r.setVisitDate(LocalDate.now());Long recordId=records.createRecord(provider,r).getId();CreatePrescriptionRequest p=new CreatePrescriptionRequest();p.setMedicalRecordId(recordId);p.setPatientId(patient.getId());p.setMedicines("DEMO medicine");p.setDosageInstructions("DEMO instructions");assertThat(prescriptions.createPrescription(provider,p).getId()).isNotNull();complete(id);assertThat(notifications.findByUserIdOrderByIdDesc(person.getId())).isNotEmpty();}
}
