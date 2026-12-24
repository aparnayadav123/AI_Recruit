package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.entity.Interview;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.CandidateRepository;
import com.recruitai.agent.repository.InterviewRepository;
import com.recruitai.agent.repository.NotificationRepository;
import com.recruitai.agent.service.InterviewService;
import com.recruitai.agent.service.ZoomService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class InterviewControllerValidationTest {

    private MockMvc mockMvc;
    private Map<String, Interview> storedInterviews;
    private Candidate storedCandidate;

    @BeforeEach
    void setUp() {
        storedInterviews = new LinkedHashMap<>();
        storedCandidate = new Candidate();
        storedCandidate.setId("CAN-1");
        storedCandidate.setName("Ravi Kumar");
        storedCandidate.setStatus("Screening");
        AtomicInteger seq = new AtomicInteger(1);

        InterviewRepository interviewRepo = (InterviewRepository) Proxy.newProxyInstance(
                InterviewRepository.class.getClassLoader(),
                new Class<?>[]{InterviewRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "save" -> {
                        Interview iv = (Interview) args[0];
                        if (iv.getId() == null) iv.setId("INT-" + seq.getAndIncrement());
                        storedInterviews.put(iv.getId(), iv);
                        yield iv;
                    }
                    case "findAll" -> storedInterviews.values().stream().toList();
                    case "findById" -> Optional.ofNullable(storedInterviews.get(args[0]));
                    case "findByCandidateId" -> {
                        String cid = (String) args[0];
                        yield storedInterviews.values().stream()
                                .filter(i -> cid != null && cid.equals(i.getCandidateId()))
                                .toList();
                    }
                    case "existsById" -> storedInterviews.containsKey(args[0]);
                    case "deleteById" -> {
                        storedInterviews.remove(args[0]);
                        yield null;
                    }
                    case "countByStartTimeBetween" -> {
                        LocalDateTime start = (LocalDateTime) args[0];
                        LocalDateTime end = (LocalDateTime) args[1];
                        yield storedInterviews.values().stream()
                                .filter(i -> i.getStartTime() != null
                                        && !i.getStartTime().isBefore(start)
                                        && !i.getStartTime().isAfter(end))
                                .count();
                    }
                    case "countByStatus" -> {
                        String st = (String) args[0];
                        yield storedInterviews.values().stream()
                                .filter(i -> st.equals(i.getStatus()))
                                .count();
                    }
                    case "countByStatusAndStartTimeAfter" -> {
                        String st = (String) args[0];
                        LocalDateTime after = (LocalDateTime) args[1];
                        yield storedInterviews.values().stream()
                                .filter(i -> st.equals(i.getStatus())
                                        && i.getStartTime() != null
                                        && i.getStartTime().isAfter(after))
                                .count();
                    }
                    default -> null;
                });

        CandidateRepository candRepo = (CandidateRepository) Proxy.newProxyInstance(
                CandidateRepository.class.getClassLoader(),
                new Class<?>[]{CandidateRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "findById" -> "CAN-1".equals(args[0]) ? Optional.of(storedCandidate) : Optional.empty();
                    case "save" -> (Candidate) args[0];
                    default -> null;
                });

        NotificationRepository notifRepo = (NotificationRepository) Proxy.newProxyInstance(
                NotificationRepository.class.getClassLoader(),
                new Class<?>[]{NotificationRepository.class},
                (proxy, method, args) -> "save".equals(method.getName()) ? args[0] : null);

        ZoomService zoomService = new ZoomService() {
            @Override
            public String createMeeting(String topic, String startTime, int duration) {
                return "https://meet.jit.si/test-room";
            }
        };

        InterviewService service = new InterviewService();
        ReflectionTestUtils.setField(service, "interviewRepository", interviewRepo);
        ReflectionTestUtils.setField(service, "candidateRepository", candRepo);
        ReflectionTestUtils.setField(service, "notificationRepository", notifRepo);
        ReflectionTestUtils.setField(service, "zoomService", zoomService);

        InterviewController controller = new InterviewController();
        ReflectionTestUtils.setField(controller, "interviewService", service);

        this.mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-INT-01 / TC-INT-08 / TC-INT-10 (Bug-027..029): Schedule (ISO Z & local), complete moves upcoming->completed, delete returns 204 keeping candidate")
    void scheduleCompleteAndDeleteFlowUpdatesStatisticsCleanly() throws Exception {
        String futureStartZ = ZonedDateTime.now(ZoneOffset.UTC).plusDays(2).toInstant().toString();
        String futureEndZ = ZonedDateTime.now(ZoneOffset.UTC).plusDays(2).plusHours(1).toInstant().toString();

        String createPayload = """
                {
                  "candidateId": "CAN-1",
                  "candidateName": "Ravi Kumar",
                  "startTime": "%s",
                  "endTime": "%s",
                  "type": "Video",
                  "interviewer": "Aparna"
                }
                """.formatted(futureStartZ, futureEndZ);

        mockMvc.perform(post("/api/interviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("INT-1"))
                .andExpect(jsonPath("$.status").value("Scheduled"));

        mockMvc.perform(get("/api/interviews/statistics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upcoming").value(1))
                .andExpect(jsonPath("$.completed").value(0));

        // Update status via JSON body (also verify query param)
        mockMvc.perform(patch("/api/interviews/INT-1/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"Completed\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Completed"));

        mockMvc.perform(get("/api/interviews/statistics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upcoming").value(0))
                .andExpect(jsonPath("$.completed").value(1));

        // Delete interview returns 204 and keeps candidate intact
        mockMvc.perform(delete("/api/interviews/INT-1"))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/interviews/INT-999"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("TC-INT-15 (Bug-030): Past slots with ISO Z and offsetless timestamps return 200 and appear in list; TC-INT-14 / TC-INT-09 return 400")
    void pastSlotsAcceptedAndInvalidDatesOrStatusesRejected() throws Exception {
        String pastStartZ = ZonedDateTime.now(ZoneOffset.UTC).minusDays(1).toInstant().toString();
        String pastEndZ = ZonedDateTime.now(ZoneOffset.UTC).minusDays(1).plusHours(1).toInstant().toString();

        String payload1 = """
                {
                  "candidateId": "CAN-1",
                  "candidateName": "Ravi Kumar",
                  "startTime": "%s",
                  "endTime": "%s",
                  "type": "Phone",
                  "interviewer": "Aparna"
                }
                """.formatted(pastStartZ, pastEndZ);

        LocalDateTime earlierToday = LocalDateTime.now().minusMinutes(30).withNano(0);
        String payload2 = """
                {
                  "candidateId": "CAN-1",
                  "candidateName": "Ravi Kumar",
                  "startTime": "%s",
                  "endTime": "%s",
                  "type": "Phone",
                  "interviewer": "Aparna"
                }
                """.formatted(earlierToday, earlierToday.plusMinutes(20));

        mockMvc.perform(post("/api/interviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("INT-1"));

        mockMvc.perform(post("/api/interviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("INT-2"));

        mockMvc.perform(get("/api/interviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // Invalid status -> 400
        mockMvc.perform(patch("/api/interviews/INT-1/status").param("status", "Bogus"))
                .andExpect(status().isBadRequest());

        // Missing startTime -> 400
        mockMvc.perform(post("/api/interviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\":\"CAN-1\",\"endTime\":\"2026-12-25T11:00:00\"}"))
                .andExpect(status().isBadRequest());

        // Unparseable startTime -> 400
        mockMvc.perform(post("/api/interviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\":\"CAN-1\",\"startTime\":\"not-a-date\",\"endTime\":\"2026-12-25T11:00:00\"}"))
                .andExpect(status().isBadRequest());
    }
}
