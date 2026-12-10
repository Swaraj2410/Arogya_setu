package com.arogya.rural.service;

import com.arogya.rural.config.ClinicTime;
import com.arogya.rural.dto.response.AvailabilityResponse;
import com.arogya.rural.entity.Doctor;
import com.arogya.rural.entity.DoctorAvailability;
import com.arogya.rural.entity.Patient;
import com.arogya.rural.entity.Specialization;
import com.arogya.rural.entity.User;
import com.arogya.rural.enums.Role;
import com.arogya.rural.repository.DoctorAvailabilityRepository;
import com.arogya.rural.repository.DoctorRepository;
import com.arogya.rural.repository.PatientRepository;
import com.arogya.rural.repository.SpecializationRepository;
import com.arogya.rural.repository.UserRepository;
import com.arogya.rural.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Patients receive only bookable slots; providers retain historical schedule access.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AvailabilityStartedTest {
    @Autowired AvailabilityService availability;
    @Autowired DoctorAvailabilityRepository slots;
    @Autowired DoctorRepository doctors;
    @Autowired PatientRepository patients;
    @Autowired SpecializationRepository specializations;
    @Autowired UserRepository users;
    @org.springframework.boot.test.mock.mockito.MockBean ClinicTime clinicTime;

    @Test
    void startedVisitIsFlaggedAndUpcomingVisitIsNot() {
        var date = java.time.LocalDate.of(2026, 12, 10);
        org.mockito.Mockito.when(clinicTime.today()).thenReturn(date);
        org.mockito.Mockito.when(clinicTime.now()).thenReturn(date.atTime(12, 0));
        org.mockito.Mockito.when(clinicTime.zone()).thenReturn(java.time.ZoneId.of("Asia/Kolkata"));
        var du = users.save(new User("Synthetic Doctor", UUID.randomUUID() + "@example.invalid", "unused", Role.DOCTOR));
        var doctor = new Doctor(du, specializations.save(new Specialization("Started Test " + UUID.randomUUID())));
        doctor.setVerificationStatus("verified");
        doctor = doctors.save(doctor);
        var pu = users.save(new User("Synthetic Patient", UUID.randomUUID() + "@example.invalid", "unused", Role.PATIENT));
        patients.save(new Patient(pu));

        var started = slot(doctor, clinicTime.today(), LocalTime.MIDNIGHT);
        var yesterday = slot(doctor, date.minusDays(1), LocalTime.NOON);
        var boundary = slot(doctor, date, LocalTime.NOON);
        var future = slot(doctor, date, LocalTime.of(12, 1));
        var upcoming = slot(doctor, clinicTime.today().plusDays(1), LocalTime.of(10, 0));

        var listed = availability.listAvailability(new UserPrincipal(pu), doctor.getId(), null, null, null, null, null);
        assertThat(listed).extracting(AvailabilityResponse::getId).containsExactly(future.getId(), upcoming.getId());
        assertThat(listed).allSatisfy(r -> { assertThat(r.isStarted()).isFalse(); assertThat(r.isBooked()).isFalse(); });
        assertThat(listed.get(0).getStartsAt()).isEqualTo("2026-12-10T06:31:00Z");
        assertThat(availability.listAvailability(new UserPrincipal(pu), doctor.getId(), date.minusDays(1), null, null, null, null)).isEmpty();
        var history = availability.listAvailability(new UserPrincipal(du), doctor.getId(), null, null, null, null, null);
        assertThat(history).extracting(AvailabilityResponse::getId).contains(started.getId(), yesterday.getId(), boundary.getId());

    }

    private DoctorAvailability slot(Doctor doctor, java.time.LocalDate date, LocalTime start) {
        var s = new DoctorAvailability();
        s.setDoctor(doctor);
        s.setAvailableDate(date);
        s.setStartTime(start);
        s.setEndTime(start.plusMinutes(30));
        s.setState("Maharashtra");
        s.setDistrict("Pune");
        s.setTaluka("Haveli");
        s.setVillage("Demo Village");
        return slots.save(s);
    }
}
