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
 * A village visit whose start time has passed is still listed (doctors and patients see today's schedule),
 * but is flagged as started so the portal stops offering a booking the server would reject.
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
    @Autowired ClinicTime clinicTime;

    @Test
    void startedVisitIsFlaggedAndUpcomingVisitIsNot() {
        var du = users.save(new User("Synthetic Doctor", UUID.randomUUID() + "@example.invalid", "unused", Role.DOCTOR));
        var doctor = new Doctor(du, specializations.save(new Specialization("Started Test " + UUID.randomUUID())));
        doctor.setVerificationStatus("verified");
        doctor = doctors.save(doctor);
        var pu = users.save(new User("Synthetic Patient", UUID.randomUUID() + "@example.invalid", "unused", Role.PATIENT));
        patients.save(new Patient(pu));

        var started = slot(doctor, clinicTime.today(), LocalTime.MIDNIGHT);
        var upcoming = slot(doctor, clinicTime.today().plusDays(1), LocalTime.of(10, 0));

        var listed = availability.listAvailability(new UserPrincipal(pu), doctor.getId(), null, null, null, null, null);
        assertThat(listed).extracting(AvailabilityResponse::getId).containsExactly(started.getId(), upcoming.getId());
        assertThat(listed.get(0).isStarted()).isTrue();
        assertThat(listed.get(1).isStarted()).isFalse();
        assertThat(listed).allSatisfy(r -> assertThat(r.isBooked()).isFalse());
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
