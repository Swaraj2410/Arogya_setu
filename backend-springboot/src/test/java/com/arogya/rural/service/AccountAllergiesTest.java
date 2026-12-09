package com.arogya.rural.service;

import com.arogya.rural.config.FeatureFlags;
import com.arogya.rural.dto.request.ProfileUpdateRequest;
import com.arogya.rural.entity.Patient;
import com.arogya.rural.entity.User;
import com.arogya.rural.enums.Role;
import com.arogya.rural.repository.PatientRepository;
import com.arogya.rural.repository.UserRepository;
import com.arogya.rural.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AccountAllergiesTest {

    private final FeatureFlags flags = new FeatureFlags();
    private final Patient patient = new Patient();
    private AccountService service;
    private UserPrincipal principal;

    @BeforeEach
    void setUp() {
        User user = new User("Synthetic Patient", "p@example.invalid", "password", Role.PATIENT);
        user.setId(44L);
        principal = new UserPrincipal(user);
        UserRepository users = mock(UserRepository.class);
        PatientRepository patients = mock(PatientRepository.class);
        when(users.findById(44L)).thenReturn(Optional.of(user));
        when(patients.findByUserId(44L)).thenReturn(Optional.of(patient));
        service = new AccountService(users, patients, mock(PasswordEncoder.class), mock(AuthService.class), flags, mock(LocationService.class));
    }

    private ProfileUpdateRequest request(String json) throws Exception {
        return new ObjectMapper().readValue(json, ProfileUpdateRequest.class);
    }

    @Test
    void allergiesAreIgnoredWhileTheFeatureIsOff() throws Exception {
        service.update(principal, request("{\"name\":\"Synthetic\",\"allergies\":\"Penicillin\"}"));
        assertThat(patient.getAllergies()).isNull();
    }

    @Test
    void allergiesAreSavedAndKeptWhenOmittedWhileOn() throws Exception {
        flags.setAllergyCheckEnabled(true);
        service.update(principal, request("{\"name\":\"Synthetic\",\"allergies\":\" Penicillin, sulfa \"}"));
        assertThat(patient.getAllergies()).isEqualTo("Penicillin, sulfa");
        service.update(principal, request("{\"name\":\"Synthetic\"}"));
        assertThat(patient.getAllergies()).isEqualTo("Penicillin, sulfa");
    }
}
