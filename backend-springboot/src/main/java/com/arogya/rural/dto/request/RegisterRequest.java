package com.arogya.rural.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class RegisterRequest {

    @NotBlank
    private String name;

    @NotBlank
    @Email
    private String email;

    @NotBlank
    // Same rule as change-password and admin reset (PasswordChangeRequest / AdminPasswordResetRequest).
    @Size(min = 10, max = 72)
    private String password;

    @NotBlank
    private String role;

    private Long specializationId;
    private String specializationName;

    private String medicalCouncilName;
    private String medicalCouncilRegistrationNumber;
    private String registrationState;
    private Integer registrationYear;
    private String qualification;
    private Integer experienceYears;
    private BigDecimal consultationFee;
    // Same range as ProfileUpdateRequest.
    @Min(0)
    @Max(130)
    private Integer age;
    private String gender;
    private String phone;
    private String address;
    private String bloodGroup;
    private String state;
    private String district;
    private String taluka;
    private String village;
}
