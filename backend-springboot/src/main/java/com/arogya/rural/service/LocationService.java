package com.arogya.rural.service;

import com.arogya.rural.dto.response.LocationOptionResponse;
import com.arogya.rural.exception.BadRequestException;
import com.arogya.rural.repository.LocationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class LocationService {

    private final LocationRepository locationRepository;

    @Transactional(readOnly = true)
    public List<LocationOptionResponse> listStates() {
        return locationRepository.findStateOptions();
    }

    @Transactional(readOnly = true)
    public List<LocationOptionResponse> listDistricts(Integer stateCode) {
        if (stateCode == null) {
            return List.of();
        }
        return locationRepository.findDistrictOptions(stateCode);
    }

    @Transactional(readOnly = true)
    public List<LocationOptionResponse> listTalukas(Integer districtCode) {
        if (districtCode == null) {
            return List.of();
        }
        return locationRepository.findSubDistrictOptions(districtCode);
    }

    /**
     * Rejects a state/district/taluka/village combination that is not one row of the locations table, so a village
     * cannot be paired with a taluka it does not belong to. Skipped while the table is empty (location data not
     * imported yet, as in a fresh development database), where there is nothing to check against.
     */
    @Transactional(readOnly = true)
    public void requireValidHierarchy(String state, String district, String taluka, String village) {
        if (!locationRepository.existsByIdIsNotNull()) {
            return;
        }
        if (state == null || district == null || taluka == null || village == null
                || !locationRepository.existsByVillageNameAndSubDistrictNameAndDistrictNameAndStateName(
                        village.trim(), taluka.trim(), district.trim(), state.trim())) {
            throw new BadRequestException("Village does not belong to the selected state, district and taluka");
        }
    }

    @Transactional(readOnly = true)
    public List<LocationOptionResponse> listVillages(Integer talukaCode) {
        if (talukaCode == null) {
            return List.of();
        }
        return locationRepository.findVillageOptions(talukaCode);
    }
}
