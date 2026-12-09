package com.arogya.rural.service;

import com.arogya.rural.dto.request.CreateAvailabilityRequest;
import com.arogya.rural.dto.request.RegisterRequest;
import com.arogya.rural.entity.Location;
import com.arogya.rural.entity.Specialization;
import com.arogya.rural.entity.User;
import com.arogya.rural.exception.BadRequestException;
import com.arogya.rural.exception.ConflictException;
import com.arogya.rural.repository.DoctorRepository;
import com.arogya.rural.repository.LocationRepository;
import com.arogya.rural.repository.SpecializationRepository;
import com.arogya.rural.repository.UserRepository;
import com.arogya.rural.security.JwtService;
import com.arogya.rural.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Regression tests for the bugs found in the Phase 1 end-to-end run (SW-003, SW-005 to SW-008, SW-012). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class Phase1FixesTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired AuthService auth;
    @Autowired AvailabilityService availability;
    @Autowired LocationRepository locations;
    @Autowired SpecializationRepository specializations;
    @Autowired DoctorRepository doctors;
    @Autowired UserRepository users;
    @Autowired JwtService jwt;

    private RegisterRequest patient() {
        RegisterRequest r = new RegisterRequest();
        r.setName("Synthetic Patient");
        r.setEmail("p-" + UUID.randomUUID() + "@example.invalid");
        r.setPassword("Password#2026");
        r.setRole("patient");
        r.setState("Maharashtra");
        r.setDistrict("Pune");
        r.setTaluka("Ambegaon");
        r.setVillage("Adivare");
        return r;
    }

    private RegisterRequest doctor(Long specializationId) {
        RegisterRequest r = new RegisterRequest();
        r.setName("Dr Synthetic");
        r.setEmail("d-" + UUID.randomUUID() + "@example.invalid");
        r.setPassword("Password#2026");
        r.setRole("doctor");
        r.setSpecializationId(specializationId);
        r.setQualification("MBBS");
        r.setExperienceYears(3);
        r.setConsultationFee(BigDecimal.ZERO);
        r.setMedicalCouncilName("DEMO Council");
        r.setMedicalCouncilRegistrationNumber("DEMO-" + UUID.randomUUID());
        r.setRegistrationState("Maharashtra");
        return r;
    }

    private void seedLocations() {
        locations.save(new Location(27, "Maharashtra", 521, "Pune", 4170, "Ambegaon", 556001, "Adivare"));
        locations.save(new Location(27, "Maharashtra", 521, "Pune", 4170, "Ambegaon", 556002, "Aghane"));
        locations.save(new Location(27, "Maharashtra", 521, "Pune", 4171, "Baramati", 556100, "Baramati Village"));
    }

    private int registerStatus(RegisterRequest r) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType("application/json").content(json.writeValueAsString(r)))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void registrationRequiresTenCharacterPassword() throws Exception {   // SW-003
        RegisterRequest r = patient();
        r.setPassword("Short#123");   // 9 characters
        assertThat(registerStatus(r)).isEqualTo(400);
        r.setPassword("Exactly#10");  // 10 characters
        assertThat(registerStatus(r)).isEqualTo(201);
    }

    @Test
    void registrationRejectsImpossibleAges() throws Exception {          // SW-005
        RegisterRequest r = patient();
        r.setAge(200);
        assertThat(registerStatus(r)).isEqualTo(400);
        r.setAge(-5);
        assertThat(registerStatus(r)).isEqualTo(400);
        r.setAge(130);
        assertThat(registerStatus(r)).isEqualTo(201);
    }

    @Test
    void unknownSpecializationIsRejectedNotReplaced() {                  // SW-006
        assertThatThrownBy(() -> auth.register(doctor(999_999L)))
                .isInstanceOf(BadRequestException.class).hasMessage("Invalid specialization");
    }

    @Test
    void villageMustBelongToTheSelectedTaluka() {                        // SW-007
        seedLocations();
        RegisterRequest wrong = patient();
        wrong.setTaluka("Baramati");   // Adivare is in Ambegaon, not Baramati
        assertThatThrownBy(() -> auth.register(wrong)).isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Village does not belong");
        RegisterRequest right = patient();
        right.setVillage(" Adivare ");  // surrounding spaces are ignored
        assertThat(auth.register(right).getUser().getPatientId()).isNotNull();
    }

    @Test
    void locationCheckIsSkippedWhileNoLocationDataIsImported() {
        RegisterRequest r = patient();
        r.setVillage("Any village");
        assertThat(auth.register(r).getUser().getPatientId()).isNotNull();
    }

    @Test
    void doctorCannotPublishOverlappingVisits() {                         // SW-008
        Specialization s = specializations.save(new Specialization("General " + UUID.randomUUID()));
        Long doctorId = auth.register(doctor(s.getId())).getUser().getDoctorId();
        var d = doctors.findById(doctorId).orElseThrow();
        d.setVerificationStatus("verified");
        d.setInternalRegistrationId("AR-DR-TEST-" + UUID.randomUUID().toString().substring(0, 8));
        doctors.save(d);
        UserPrincipal principal = new UserPrincipal(d.getUser());
        LocalDate date = LocalDate.now().plusDays(5);

        availability.createAvailability(principal, visit(doctorId, date, 10, 0, 13, 0, "Adivare"));
        assertThatThrownBy(() -> availability.createAvailability(principal, visit(doctorId, date, 11, 0, 12, 0, "Adivare")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> availability.createAvailability(principal, visit(doctorId, date, 12, 30, 14, 0, "Aghane")))
                .isInstanceOf(ConflictException.class);
        // Back-to-back visits do not overlap.
        assertThat(availability.createAvailability(principal, visit(doctorId, date, 13, 0, 14, 0, "Aghane"))).isNotNull();
    }

    private CreateAvailabilityRequest visit(Long doctorId, LocalDate date, int h1, int m1, int h2, int m2, String village) {
        CreateAvailabilityRequest r = new CreateAvailabilityRequest();
        r.setDoctorId(doctorId);
        r.setAvailableDate(date);
        r.setStartTime(LocalTime.of(h1, m1));
        r.setEndTime(LocalTime.of(h2, m2));
        r.setState("Maharashtra");
        r.setDistrict("Pune");
        r.setTaluka("Ambegaon");
        r.setVillage(village);
        return r;
    }

    @Test
    void unknownRouteReturns404() throws Exception {                      // SW-012
        User u = users.save(new User("Synthetic", "u-" + UUID.randomUUID() + "@example.invalid", "unused", com.arogya.rural.enums.Role.PATIENT));
        mvc.perform(get("/api/this-route-does-not-exist").header("Authorization", "Bearer " + jwt.generateToken(u)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").exists());
    }
}
