package com.arogya.rural.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class AvailabilityResponse {

    private Long id;
    private String status;
    private String cancellationReason;
    private Long doctorId;
    private String availableDate;
    private String startTime;
    private String endTime;
    private String state;
    private String district;
    private String taluka;
    private String village;
    @Getter(AccessLevel.NONE)
    @Setter(AccessLevel.NONE)
    private boolean booked;
    /** True once the visit's start time (clinic time) has passed; such a visit can no longer be booked. */
    private boolean started;
    /** Absolute clinic-time instant so browsers can expire loaded slots in any timezone. */
    private String startsAt;
    private String clinicTimeZone;

    @JsonProperty("Doctor")
    private DoctorResponse doctor;

    @JsonProperty("isBooked")
    public boolean isBooked() {
        return booked;
    }

    @JsonProperty("isBooked")
    public void setBooked(boolean booked) {
        this.booked = booked;
    }
}
