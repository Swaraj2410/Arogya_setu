package com.arogya.rural.voice;

import com.arogya.rural.entity.*;
import com.arogya.rural.enums.AppointmentStatus;
import com.arogya.rural.exception.BadRequestException;
import com.arogya.rural.repository.*;
import com.arogya.rural.security.UserPrincipal;
import com.arogya.rural.service.AppointmentService;
import com.arogya.rural.service.ProviderGuard;
import com.arogya.rural.dto.request.UpdateAppointmentRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.beans.factory.ObjectProvider;
import java.time.*;
import java.util.*;
import java.security.*;
import java.nio.charset.StandardCharsets;

/** The model can select tools, never identity, privileges, or confirmation assurance. */
@Service @Transactional @RequiredArgsConstructor
public class VoiceConversationService {
    public static final Set<String> ACTIONS=Set.of("get_upcoming_appointment","get_available_slots","confirm_attendance",
            "propose_reschedule","confirm_reschedule","request_staff_callback","opt_out_of_calls");
    private final VoiceConversationRepository sessions;
    private final VoiceProposalRepository proposals;
    private final CallAttemptRepository attempts;
    private final CallJobRepository jobs;
    private final FollowUpTaskRepository followups;
    private final VoiceControlRepository controls;
    private final VoicePreferenceRepository preferences;
    private final VoiceDispatchService dispatch;
    private final VoiceSettings settings;
    private final VoiceAccess access;
    private final VoicePreferenceService audit;
    private final VoiceCallbackRepository callbacks;
    private final AppointmentRepository appointments;
    private final DoctorRepository doctors;
    private final DoctorAvailabilityRepository slots;
    private final DoctorLeaveRepository leaves;
    private final ObjectProvider<VoiceInteractionService> interaction;
    private final ObjectProvider<AppointmentService> appointmentService;
    private final Clock clock;
    private static final ZoneId ZONE=ZoneId.of("Asia/Kolkata");
    /** Slot dates are India dates; the injected clock is UTC, so "today" must be taken in India time. */
    private LocalDate today() {return LocalDate.now(clock.withZone(ZONE));}

    public record Issued(String token,String callSid,Instant expiresAt) {}
    public Issued simulate(UserPrincipal user,Long attemptId) {
        if(!settings.simulationAllowed()) throw new AccessDeniedException("Simulation unavailable");
        var a=attempts.findById(attemptId).orElseThrow();
        if(!access.patient(user).equals(a.getPatientId()) || !"mock".equals(a.getExecutionMode())) throw new AccessDeniedException("Own mock call required");
        a.setRecipientAcknowledged(true);
        return issue(a);
    }
    public Issued issue(CallAttempt a) {
        controls.lockControl();
        if(SelfServiceCallService.PURPOSE.equals(jobs.findById(a.getJobId()).orElseThrow().getPurpose()))
            throw new AccessDeniedException("Self-service calls use verified keypad sessions");
        if(!a.isRecipientAcknowledged() || a.getProviderCallSid()==null) throw new AccessDeniedException("Acknowledgement required");
        if(sessions.findByAttemptId(a.getId()).isPresent()) throw new BadRequestException("Session already issued");
        var s=new VoiceConversation();s.setId(UUID.randomUUID().toString());s.setAttemptId(a.getId());s.setPatientId(a.getPatientId());
        s.setProviderCallSid(a.getProviderCallSid());s.setLanguage(a.getLanguage());s.setPurpose(jobs.findById(a.getJobId()).orElseThrow().getPurpose());
        s.setExpiresAt(clock.instant().plusSeconds(settings.getMaxDurationSeconds()));
        byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);
        String token=Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);s.setTokenHash(hash(token));
        eligible(s);sessions.save(s);audit.log(s.getPatientId(),null,"CONVERSATION_ISSUED",s.getId());
        return new Issued(token,s.getProviderCallSid(),s.getExpiresAt());
    }
    public void authenticateService(String secret) {
        if(settings.getAgentSecret().length()<32 || secret==null || !MessageDigest.isEqual(
                settings.getAgentSecret().getBytes(StandardCharsets.UTF_8),secret.getBytes(StandardCharsets.UTF_8)))
            throw new AccessDeniedException("Agent service authorization failed");
    }
    private VoiceConversation session(String token,String sid) {
        controls.lockControl();
        if(token==null || token.length()!=43) throw new AccessDeniedException("Invalid session");
        var s=sessions.findByTokenHash(hash(token)).orElseThrow(()->new AccessDeniedException("Invalid session"));
        if(!Objects.equals(s.getProviderCallSid(),sid)) throw new AccessDeniedException("Call mismatch");
        eligible(s);return s;
    }
    private void eligible(VoiceConversation s) {
        var a=attempts.findById(s.getAttemptId()).orElseThrow();var j=jobs.findById(a.getJobId()).orElseThrow();
        var p=preferences.findById(s.getPatientId()).orElse(null);
        if("CLOSED".equals(s.getState()) || !s.getExpiresAt().isAfter(clock.instant()) || a.getEndedAt()!=null
                || !settings.isCallingEnabled() || !controls.findById(1L).map(VoiceControl::isEnabled).orElse(false)
                || "CANCELLED".equals(j.getState()) || dispatch.invalidReason(j)!=null || p==null || !Objects.equals(p.getPhone(),a.getPhone()))
            throw new AccessDeniedException("Conversation is no longer eligible");
    }
    public Map<String,Object> connect(String token,String sid) {
        var s=session(token,sid);if(!"ISSUED".equals(s.getState())) throw new AccessDeniedException("Session already connected");
        s.setState("CONNECTED");return Map.of("language",s.getLanguage(),"purpose",s.getPurpose(),"expiresAt",s.getExpiresAt(),"allowedActions",ACTIONS,"assurance",s.getAssurance());
    }
    public Map<String,Object> advance(String token,String sid,int turn) {
        var s=session(token,sid);
        if(!"CONNECTED".equals(s.getState()) || turn<=s.getTurnNumber() || turn>40) throw new AccessDeniedException("Invalid conversation turn");
        s.setTurnNumber(turn);return Map.of("turn",turn);
    }
    public Map<String,Object> measure(String token,String sid,int turn,int milliseconds) {
        var s=session(token,sid);
        if(!"CONNECTED".equals(s.getState()) || turn!=s.getTurnNumber() || turn<1 || milliseconds<0 || milliseconds>60000)
            throw new BadRequestException("Invalid response measurement");
        if(turn>s.getLastMeasuredTurn()) {
            var a=attempts.findById(s.getAttemptId()).orElseThrow();
            a.setMeasuredResponses(a.getMeasuredResponses()+1);a.setResponseLatencyTotalMs(a.getResponseLatencyTotalMs()+milliseconds);
            s.setLastMeasuredTurn(turn);
        }
        return Map.of("status","RECORDED");
    }
    public void close(String token,String sid) {
        // Closing is allowed after expiry/opt-out too, but never for a different call.
        controls.lockControl();
        var s=sessions.findByTokenHash(hash(token==null?"":token)).orElseThrow(()->new AccessDeniedException("Invalid session"));
        if(!Objects.equals(s.getProviderCallSid(),sid)) throw new AccessDeniedException("Call mismatch");
        s.setState("CLOSED");proposals.findByConversationIdAndState(s.getId(),"PENDING").forEach(p->p.setState("ABANDONED"));
        interaction.getObject().completeMockConversation(s.getAttemptId());
    }
    public Map<String,Object> tool(String token,String sid,int turn,String name,Map<String,Object> args) {
        var s=session(token,sid);
        if(!"CONNECTED".equals(s.getState()) || turn!=s.getTurnNumber() || turn<1 || s.getToolCalls()>=20) throw new AccessDeniedException("Stale turn or tool limit");
        if(!ACTIONS.contains(name) || args==null) throw new BadRequestException("Unsupported tool");
        Set<String> fields=switch(name) {case "get_available_slots" -> Set.of("date"); case "propose_reschedule" -> Set.of("slotId");case "confirm_reschedule" -> Set.of("proposalId");default -> Set.of();};
        if(!fields.equals(args.keySet())) throw new BadRequestException("Unexpected or missing tool arguments");
        s.setToolCalls(s.getToolCalls()+1);
        audit.log(s.getPatientId(),null,"AGENT_TOOL_"+name.toUpperCase(Locale.ROOT),s.getId()+":"+turn);
        var a=attempts.findById(s.getAttemptId()).orElseThrow();var j=jobs.findById(a.getJobId()).orElseThrow();
        return switch(name) {
            case "get_upcoming_appointment" -> appointmentView(source(j));
            case "get_available_slots" -> slotsResult(source(j),date(args.get("date")));
            case "propose_reschedule" -> propose(s,source(j),number(args.get("slotId")));
            case "confirm_reschedule" -> {
                var p=proposals.findById(text(args.get("proposalId"))).orElseThrow(()->new BadRequestException("Proposal not found"));
                if(!s.getId().equals(p.getConversationId()) || !"PENDING".equals(p.getState()) || !p.getExpiresAt().isAfter(clock.instant())) throw new BadRequestException("Proposal unavailable");
                yield Map.of("status","AUTHENTICATED_CONFIRMATION_REQUIRED","proposalId",p.getId());
            }
            case "confirm_attendance" -> {
                source(j);if(!"APPOINTMENT_REMINDER".equals(j.getPurpose())) throw new BadRequestException("Not an appointment reminder");
                interaction.getObject().agentOutcome(a,j,"ATTENDANCE_CONFIRMED");yield Map.of("status","ATTENDANCE_CONFIRMED");
            }
            case "request_staff_callback" -> {
                interaction.getObject().agentOutcome(a,j,"CALLBACK_REQUESTED");
                var cb=callbacks.findByAttemptId(a.getId()).orElseThrow(()->new BadRequestException("Call already has a different outcome"));
                yield Map.of("status",cb.getStatus(),"callbackId",cb.getId());
            }
            case "opt_out_of_calls" -> {
                interaction.getObject().agentOutcome(a,j,"OPTED_OUT");s.setState("CLOSED");
                proposals.findByConversationIdAndState(s.getId(),"PENDING").forEach(p->p.setState("ABANDONED"));
                yield Map.of("status","OPTED_OUT");
            }
            default -> throw new BadRequestException("Unsupported tool");
        };
    }
    private Appointment source(CallJob j) {
        Long id=j.getAppointmentId();
        if(id==null && j.getFollowUpTaskId()!=null) id=followups.findById(j.getFollowUpTaskId()).map(FollowUpTask::getSourceAppointmentId).orElse(null);
        if(id==null) throw new BadRequestException("No appointment is associated with this call");
        var a=appointments.findById(id).orElseThrow();
        if(!a.getPatient().getId().equals(j.getPatientId()) || !a.getDoctor().getId().equals(j.getDoctorId()) || a.getStatus()!=AppointmentStatus.BOOKED) throw new AccessDeniedException("Appointment unavailable");
        ProviderGuard.requireActive(a.getDoctor());return a;
    }
    private Map<String,Object> appointmentView(Appointment a) {
        return Map.of("appointmentId",a.getId(),"doctorId",a.getDoctor().getId(),"date",a.getAppointmentDate(),"time",a.getAppointmentTime(),"timezone","Asia/Kolkata","location",location(a.getState(),a.getDistrict(),a.getTaluka(),a.getVillage()));
    }
    private List<Map<String,Object>> available(Appointment a,LocalDate day) {
        if(day.isBefore(today()) || day.isAfter(today().plusDays(90))) throw new BadRequestException("Date outside booking window");
        if(leaves.covers(a.getDoctor().getId(),day)) return List.of();
        return slots.findByDoctorIdAndAvailableDateBetween(a.getDoctor().getId(),day,day).stream().filter(x->slotAvailable(a,x))
                .limit(30).map(x->Map.<String,Object>of("slotId",x.getId(),"date",x.getAvailableDate(),"time",x.getStartTime(),"timezone","Asia/Kolkata","location",slotLocation(x))).toList();
    }
    /**
     * The slots on the asked date. When there are none, also say why and offer up to three later dates
     * (within 14 days and the booking window) that have open slots, so the caller is not left with a dead end.
     * The model may only repeat dates from this result.
     */
    private Map<String,Object> slotsResult(Appointment a,LocalDate day) {
        var found=available(a,day);
        if(!found.isEmpty()) return Map.of("slots",found);
        String reason=leaves.covers(a.getDoctor().getId(),day)?"DOCTOR_ON_LEAVE":"NO_SLOTS_ON_DATE";
        LocalDate last=day.plusDays(14).isAfter(today().plusDays(90))?today().plusDays(90):day.plusDays(14);
        List<String> next=day.isBefore(last)?slots.findByDoctorIdAndAvailableDateBetween(a.getDoctor().getId(),day.plusDays(1),last).stream()
                .filter(x->slotAvailable(a,x)).map(x->x.getAvailableDate().toString()).distinct().sorted().limit(3).toList():List.of();
        return Map.of("slots",List.of(),"reason",reason,"nextDates",next);
    }
    private boolean slotAvailable(Appointment a,DoctorAvailability x) {
        return x.getDoctor().getId().equals(a.getDoctor().getId()) && "available".equals(x.getStatus())
                && x.getAvailableDate().atTime(x.getStartTime()).atZone(ZoneId.of("Asia/Kolkata")).toInstant().isAfter(clock.instant())
                && !leaves.covers(x.getDoctor().getId(),x.getAvailableDate())
                && !appointments.existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndStatusAndIdNot(x.getDoctor().getId(),x.getAvailableDate(),x.getStartTime(),AppointmentStatus.BOOKED,a.getId());
    }
    private Map<String,Object> propose(VoiceConversation s,Appointment a,Long slotId) {
        var x=slots.findById(slotId).orElseThrow(()->new BadRequestException("Slot not found"));
        if(!slotAvailable(a,x) || x.getAvailableDate().isAfter(today().plusDays(90))) throw new BadRequestException("Slot unavailable");
        for(var old:proposals.findByConversationIdAndState(s.getId(),"PENDING")) {
            if(old.getSlotId().equals(slotId) && old.getSourceFingerprint().equals(fingerprint(a)) && old.getSlotFingerprint().equals(slotFingerprint(x))) return proposalView(old);
            old.setState("SUPERSEDED");
        }
        var p=new VoiceProposal();p.setId(UUID.randomUUID().toString());p.setConversationId(s.getId());p.setPatientId(s.getPatientId());
        p.setAppointmentId(a.getId());p.setDoctorId(a.getDoctor().getId());p.setSlotId(slotId);p.setSourceFingerprint(fingerprint(a));
        p.setSlotFingerprint(slotFingerprint(x));p.setLocation(slotLocation(x));p.setTargetDate(x.getAvailableDate());p.setTargetTime(x.getStartTime());p.setExpiresAt(s.getExpiresAt());
        proposals.save(p);return proposalView(p);
    }
    private Map<String,Object> proposalView(VoiceProposal p) {
        return Map.of("proposalId",p.getId(),"appointmentId",p.getAppointmentId(),"doctorId",p.getDoctorId(),"date",p.getTargetDate(),"time",p.getTargetTime(),"timezone","Asia/Kolkata","location",p.getLocation(),"expiresAt",p.getExpiresAt(),"status",p.getState());
    }
    public List<Map<String,Object>> pending(UserPrincipal u) {
        Long patient=access.patient(u);
        return proposals.findByPatientIdAndState(patient,"PENDING").stream().filter(p->p.getExpiresAt().isAfter(clock.instant())).map(this::proposalView).toList();
    }
    public Map<String,Object> confirm(UserPrincipal u,String proposalId) {
        controls.lockControl();Long patient=access.patient(u);
        var p=proposals.findById(proposalId).orElseThrow(()->new BadRequestException("Proposal not found"));
        if(!patient.equals(p.getPatientId())) throw new AccessDeniedException("Proposal access denied");
        if("CONFIRMED".equals(p.getState())) return proposalView(p);
        if(!"PENDING".equals(p.getState()) || !p.getExpiresAt().isAfter(clock.instant())) throw new BadRequestException("Proposal expired or superseded");
        var s=sessions.findById(p.getConversationId()).orElseThrow();eligible(s);
        doctors.lockById(p.getDoctorId()).orElseThrow();
        var a=appointments.lockById(p.getAppointmentId()).orElseThrow();
        var x=slots.findById(p.getSlotId()).orElseThrow();
        if(!p.getSourceFingerprint().equals(fingerprint(a)) || !p.getSlotFingerprint().equals(slotFingerprint(x)) || !slotAvailable(a,x)) throw new BadRequestException("Appointment or target slot changed; request a new proposal");
        var r=new UpdateAppointmentRequest();r.setAppointmentDate(p.getTargetDate());r.setAppointmentTime(p.getTargetTime());
        appointmentService.getObject().updateAppointment(u,p.getAppointmentId(),r);
        p.setState("CONFIRMED");p.setConfirmedAt(clock.instant());s.setState("CLOSED");
        audit.log(patient,u.getId(),"RESCHEDULE_CONFIRMED",p.getId());return proposalView(p);
    }
    private static String fingerprint(Appointment a) {return hash(VoiceWorkflow.fingerprint(a)+":"+location(a.getState(),a.getDistrict(),a.getTaluka(),a.getVillage()));}
    private static String slotFingerprint(DoctorAvailability x) {return hash(x.getDoctor().getId()+":"+x.getAvailableDate()+":"+x.getStartTime()+":"+x.getEndTime()+":"+x.getStatus()+":"+slotLocation(x));}
    private static String slotLocation(DoctorAvailability x) {return location(x.getState(),x.getDistrict(),x.getTaluka(),x.getVillage());}
    private static String location(String... parts) {return String.join(", ",Arrays.stream(parts).filter(Objects::nonNull).filter(p->!p.isBlank()).toList());}
    private static String text(Object o) {if(!(o instanceof String s) || s.isBlank() || s.length()>100) throw new BadRequestException("Invalid text argument");return s;}
    private static LocalDate date(Object o) {try{return LocalDate.parse(text(o));}catch(DateTimeException e){throw new BadRequestException("Use an absolute ISO date");}}
    private static Long number(Object o) {if(!(o instanceof Number n) || n.longValue()<1 || n.doubleValue()!=n.longValue()) throw new BadRequestException("Invalid slot identifier");return n.longValue();}
    private static String hash(String value) {try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}}
}
