package com.arogya.rural.repository;

import com.arogya.rural.entity.DoctorAvailability;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface DoctorAvailabilityRepository extends JpaRepository<DoctorAvailability, Long>, org.springframework.data.jpa.repository.JpaSpecificationExecutor<DoctorAvailability> {

    @Query("""
            select a from DoctorAvailability a
            join fetch a.doctor d
            join fetch d.user
            join fetch d.specialization
            where (:publicOnly = false or a.status = 'available') and (:doctorId is null or d.id = :doctorId)
              and (:publicOnly = false or (d.verificationStatus = 'verified' and d.user.accountStatus = 'active'))
              and (cast(:exactDate as LocalDate) is null or a.availableDate = :exactDate)
              and (cast(:fromDate as LocalDate) is null or a.availableDate >= :fromDate)
              and (cast(:toDate as LocalDate) is null or a.availableDate <= :toDate)
              and (:specializationId is null or d.specialization.id = :specializationId)
              and (cast(:state as String) is null or lower(trim(a.state)) = lower(trim(cast(:state as String))))
              and (cast(:district as String) is null or lower(trim(a.district)) = lower(trim(cast(:district as String))))
              and (cast(:taluka as String) is null or lower(trim(a.taluka)) = lower(trim(cast(:taluka as String))))
              and (cast(:village as String) is null or lower(trim(a.village)) = lower(trim(cast(:village as String))))
            order by a.availableDate asc, a.startTime asc
            """)
    List<DoctorAvailability> search(
            LocalDate toDate,
            Long specializationId,
            boolean publicOnly,
            Long doctorId,
            LocalDate exactDate,
            LocalDate fromDate,
            String state,
            String district,
            String taluka,
            String village
    );

    java.util.List<DoctorAvailability> findByDoctorIdAndAvailableDateBetween(Long doctorId, LocalDate from, LocalDate to);

    java.util.List<DoctorAvailability> findByAvailableDateBetween(LocalDate from, LocalDate to);
    boolean existsByDoctorIdAndAvailableDateAndStartTime(Long doctorId, LocalDate availableDate, LocalTime startTime);

    /** An active (not cancelled) visit of the doctor that shares any minute with [startTime, endTime). */
    @Query("""
            select count(a) > 0 from DoctorAvailability a
            where a.doctor.id = :doctorId and a.availableDate = :date and a.status <> 'cancelled'
              and a.startTime < :endTime and a.endTime > :startTime
            """)
    boolean existsOverlapping(@Param("doctorId") Long doctorId, @Param("date") LocalDate date,
                              @Param("startTime") LocalTime startTime, @Param("endTime") LocalTime endTime);

    Optional<DoctorAvailability> findByDoctorIdAndAvailableDateAndStartTime(Long doctorId, LocalDate availableDate, LocalTime startTime);
}
