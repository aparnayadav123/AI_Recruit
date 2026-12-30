package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.CandidateRepository;
import com.recruitai.agent.repository.JobRepository;
import com.recruitai.agent.repository.NotificationRepository;
import com.recruitai.agent.service.CandidateLifecycleService;
import com.recruitai.agent.service.CandidateService;
import com.recruitai.agent.service.FitScoreService;
import com.recruitai.agent.service.SequenceService;
import com.recruitai.agent.service.SkillMatrixService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CandidateControllerValidationTest {

    private MockMvc mockMvc;
    private List<Candidate> storedCandidates;

    @BeforeEach
    void setUp() {
        storedCandidates = new ArrayList<>();
        AtomicLong seq = new AtomicLong(1);

        CandidateRepository candRepo = (CandidateRepository) Proxy.newProxyInstance(
                CandidateRepository.class.getClassLoader(),
                new Class<?>[]{CandidateRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "findAll" -> {
                        if (args != null && args.length == 1 && args[0] instanceof Pageable pageable) {
                            yield new PageImpl<>(storedCandidates, pageable, storedCandidates.size());
                        }
                        yield new ArrayList<>(storedCandidates);
                    }
                    case "existsByEmail", "existsByLinkedinUrl" -> false;
                    case "save" -> {
                        Candidate c = (Candidate) args[0];
                        if (c.getId() == null) c.setId("CAN-" + seq.get());
                        storedCandidates.add(c);
                        yield c;
                    }
                    case "findByStatusIgnoreCase" -> {
                        String st = (String) args[0];
                        yield storedCandidates.stream()
                                .filter(c -> st.equalsIgnoreCase(c.getStatus()))
                                .toList();
                    }
                    default -> null;
                });

        JobRepository jobRepo = (JobRepository) Proxy.newProxyInstance(
                JobRepository.class.getClassLoader(),
                new Class<?>[]{JobRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "existsById" -> "JOB-1".equals(args[0]);
                    case "findByStatusIn" -> Collections.emptyList();
                    default -> null;
                });

        NotificationRepository notifRepo = (NotificationRepository) Proxy.newProxyInstance(
                NotificationRepository.class.getClassLoader(),
                new Class<?>[]{NotificationRepository.class},
                (proxy, method, args) -> "save".equals(method.getName()) ? args[0] : null);

        SequenceService seqService = new SequenceService() {
            @Override
            public synchronized long nextConsecutiveSeq() {
                return seq.getAndIncrement();
            }
        };

        CandidateService candidateService = new CandidateService();
        ReflectionTestUtils.setField(candidateService, "candidateRepository", candRepo);
        ReflectionTestUtils.setField(candidateService, "jobRepository", jobRepo);
        ReflectionTestUtils.setField(candidateService, "notificationRepository", notifRepo);
        ReflectionTestUtils.setField(candidateService, "sequenceService", seqService);
        ReflectionTestUtils.setField(candidateService, "fitScoreService", new FitScoreService());
        ReflectionTestUtils.setField(candidateService, "skillMatrixService", new SkillMatrixService());
        ReflectionTestUtils.setField(candidateService, "lifecycleService", new CandidateLifecycleService());

        CandidateController controller = new CandidateController();
        ReflectionTestUtils.setField(controller, "candidateService", candidateService);
        ReflectionTestUtils.setField(controller, "candidateRepository", candRepo);
        ReflectionTestUtils.setField(controller, "sequenceService", seqService);

        this.mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-CAND-03 / Bug-003: POST /api/candidates with missing name returns 400 with standard error envelope")
    void createCandidateMissingNameReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"email\": \"valid.candidate@example.com\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.details.name").isNotEmpty());
    }

    @Test
    @DisplayName("TC-CAND-02 / Bug-002: POST /api/candidates with invalid email returns 400 with standard error envelope")
    void createCandidateInvalidEmailReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"name\": \"John Doe\", \"email\": \"not-an-email\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Email should be valid"))
                .andExpect(jsonPath("$.details.email").value("Email should be valid"));
    }

    @Test
    @DisplayName("TC-CAND-02: POST /api/candidates with domainless email returns 400 with standard error envelope")
    void createCandidateDomainlessEmailReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"name\": \"John Doe\", \"email\": \"john@domain\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Email should be valid"));
    }

    @Test
    @DisplayName("TC-CAND-21 & TC-CAND-30: Only exact 10-digit phone accepted; formatting chars and 9/11 digits return 400")
    void createCandidatePhoneStrictTenDigits() throws Exception {
        for (String badPhone : List.of("123456789", "98765432101", "98765abcde", "+91 98765 43210", "(987) 654-3210", "987-654-3210")) {
            String payload = String.format("{\"name\": \"John Doe\", \"email\": \"john@example.com\", \"phone\": \"%s\"}", badPhone);
            mockMvc.perform(post("/api/candidates")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(payload))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.status").value("error"))
                    .andExpect(jsonPath("$.timestamp").exists())
                    .andExpect(jsonPath("$.message").value("Enter a valid phone number (10 digits)."));
        }

        String validPayload = "{\"name\": \"John Doe\", \"email\": \"john@example.com\", \"phone\": \"9876543210\"}";
        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.phone").value("9876543210"))
                .andExpect(jsonPath("$.jobId").doesNotExist());
    }

    @Test
    @DisplayName("TC-CAND-22 & TC-CAND-23: Boundary experience 0/60 and noticePeriod 0/365 accepted; over-limit rejected")
    void createCandidateExperienceAndNoticeBoundaries() throws Exception {
        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Ravi Kumar\", \"email\": \"exp0@example.com\", \"experience\": 0, \"noticePeriod\": 0}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.experience").value(0.0));

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Ravi Kumar\", \"email\": \"exp60@example.com\", \"experience\": 60, \"noticePeriod\": 365}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.experience").value(60.0))
                .andExpect(jsonPath("$.noticePeriod").value(365));

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Ravi Kumar\", \"email\": \"exp61@example.com\", \"experience\": 61}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Experience must be between 0 and 60."));

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Ravi Kumar\", \"email\": \"notice366@example.com\", \"noticePeriod\": 366}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Notice must be between 0 and 365 days."));
    }

    @Test
    @DisplayName("TC-CAND-19 / Bug-013: Statistics reconcile across all candidate statuses")
    void statisticsReconcileWithTotal() throws Exception {
        Candidate c1 = new Candidate(); c1.setStatus("New");
        Candidate c2 = new Candidate(); c2.setStatus("Interview");
        Candidate c3 = new Candidate(); c3.setStatus("Hired");
        Candidate c4 = new Candidate(); c4.setStatus("Rejected");
        Candidate c5 = new Candidate(); c5.setStatus(null);
        Candidate c6 = new Candidate(); c6.setStatus("Withdrawn");
        storedCandidates.addAll(List.of(c1, c2, c3, c4, c5, c6));

        mockMvc.perform(get("/api/candidates/statistics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(6))
                .andExpect(jsonPath("$.screening").value(3))
                .andExpect(jsonPath("$.interview").value(1))
                .andExpect(jsonPath("$.active").value(4))
                .andExpect(jsonPath("$.hired").value(1))
                .andExpect(jsonPath("$.rejected").value(1));
    }

    @Test
    @DisplayName("TC-CAND-27 / Bug-017: Valid sort succeeds and unknown sort field returns 400")
    void sortRejectsUnknownField() throws Exception {
        mockMvc.perform(get("/api/candidates").param("sort", "name,asc"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/candidates").param("sort", "bogusField,asc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    @DisplayName("TC-CAND-32 & TC-CAND-33: Status filter returns plain array for valid status and 400 for invalid status")
    void filterByStatusReturnsPlainArrayAndRejectsInvalid() throws Exception {
        Candidate c1 = new Candidate(); c1.setId("CAN-1"); c1.setStatus("Interview");
        storedCandidates.add(c1);

        mockMvc.perform(get("/api/candidates/status/Interview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[0].id").value("CAN-1"))
                .andExpect(jsonPath("$[0].status").value("Interview"));

        mockMvc.perform(get("/api/candidates/status/XYZ"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    @DisplayName("TC-CAND-35: Filter by unknown jobId returns 404")
    void filterByUnknownJobReturns404() throws Exception {
        mockMvc.perform(get("/api/candidates/job/JOB999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value("error"));
    }

    @Test
    @DisplayName("TC-CAND-38: Assign job with omitted jobId returns 400 'jobId is required.'")
    void assignJobMissingJobIdReturns400() throws Exception {
        mockMvc.perform(patch("/api/candidates/CAN-1/assign-job"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.message").value("jobId is required."));
    }

    @Test
    @DisplayName("PUT /api/candidates/{id} with missing name returns 400 with standard error envelope")
    void updateCandidateMissingNameReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"email\": \"john@example.com\"}";

        mockMvc.perform(put("/api/candidates/CAN-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    @DisplayName("POST /api/candidates/{id}/reject with short reason returns 400 with standard error envelope")
    void rejectCandidateShortReasonReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"reason\": \"no\"}";

        mockMvc.perform(post("/api/candidates/CAN-1/reject")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Please provide a reason of at least 5 characters."));
    }

    @Test
    @DisplayName("DELETE /api/candidates/{id} without Manager/Admin role returns 403 with standard error envelope")
    void deleteCandidateForbiddenReturnsStandardErrorEnvelope() throws Exception {
        mockMvc.perform(delete("/api/candidates/CAN-1"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.code").value("DELETE_FORBIDDEN_HR"));
    }
}
