package com.arogya.rural.service;
import com.arogya.rural.dto.request.*;
import com.arogya.rural.dto.response.*;
import com.arogya.rural.repository.*;
import com.arogya.rural.security.*;
import com.arogya.rural.enums.Role;
import com.arogya.rural.exception.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @RequiredArgsConstructor
public class AccountService {
    private final UserRepository users;
    private final PatientRepository patients;
    private final PasswordEncoder encoder;
    private final AuthService auth;
    private final com.arogya.rural.config.FeatureFlags flags;
    private final LocationService locations;
    @Transactional public UserResponse update(UserPrincipal principal,ProfileUpdateRequest r) {
        var u=users.findById(principal.getId()).orElseThrow(()->new ResourceNotFoundException("Account not found"));
        u.setName(r.getName().trim());
        if(r.getPreferredLanguage()!=null) u.setPreferredLanguage(r.getPreferredLanguage());
        if(u.getRole()==Role.PATIENT) {
            var p=patients.findByUserId(u.getId()).orElseThrow(()->new ResourceNotFoundException("Patient not found"));
                        if(r.hasField("age")) p.setAge(r.getAge());
            if(r.hasField("gender")) p.setGender(trim(r.getGender()));
            if(r.hasField("phone")) p.setPhone(trim(r.getPhone()));
            if(r.hasField("address")) p.setAddress(trim(r.getAddress()));
            if(r.hasField("bloodGroup")) p.setBloodGroup(trim(r.getBloodGroup()));
            // Allergies are stored only while the opt-in allergy check is enabled.
            if(flags.isAllergyCheckEnabled() && r.hasField("allergies")) p.setAllergies(trim(r.getAllergies()));
            if(r.getState()!=null || r.getDistrict()!=null || r.getTaluka()!=null || r.getVillage()!=null) {
                locations.requireValidHierarchy(r.getState(), r.getDistrict(), r.getTaluka(), r.getVillage());
                p.setState(ProfessionalDetails.required(r.getState()));p.setDistrict(ProfessionalDetails.required(r.getDistrict()));p.setTaluka(ProfessionalDetails.required(r.getTaluka()));p.setVillage(ProfessionalDetails.required(r.getVillage()));
            }
        }
        return auth.me(principal);
    }
    @Transactional public void changePassword(UserPrincipal principal,PasswordChangeRequest r) {
        var u=users.findById(principal.getId()).orElseThrow(()->new ResourceNotFoundException("Account not found"));
        if(!encoder.matches(r.currentPassword(),u.getPasswordHash())) throw new BadRequestException("Current password is incorrect");
        if(r.newPassword().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72) throw new BadRequestException("Password must not exceed 72 UTF-8 bytes");
        u.setPasswordHash(encoder.encode(r.newPassword()));u.setTokenVersion(u.getTokenVersion()+1);
    }
    private String trim(String s) {return s==null?null:s.trim();}
}
