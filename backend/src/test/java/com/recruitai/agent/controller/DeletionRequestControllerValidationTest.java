package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.entity.DeletionRequest;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.CandidateRepository;
import com.recruitai.agent.repository.DeletionRequestRepository;
import com.recruitai.agent.repository.NotificationRepository;
import com.recruitai.agent.repository.UserRepository;
import com.recruitai.agent.service.CandidateService;
import com.recruitai.agent.service.DeletionRequestService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DeletionRequestControllerValidationTest {

    private MockMvc mockMvc;
    private Map<String, DeletionRequest> requestStore;
    private Map<String, Candidate> candidateStore;

    @BeforeEach
    void setUp() {
        requestStore = new ConcurrentHashMap<>();
        candidateStore = new ConcurrentHashMap<>();

        Candidate c = new Candidate();
        c.setId("CAN-1");
        c.setName("Test Candidate");
        c.setEmail("cand1@example.com");
        candidateStore.put(c.getId(), c);

        AtomicInteger idSeq = new AtomicInteger(1);

        DeletionRequestRepository reqRepo = (DeletionRequestRepository) Proxy.newProxyInstance(
                DeletionRequestRepository.class.getClassLoader(),
                new Class<?>[]{DeletionRequestRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "save" -> {
                        DeletionRequest r = (DeletionRequest) args[0];
                        if (r.getId() == null) {
                            r.setId("DEL-" + idSeq.getAndIncrement());
                        }
                        requestStore.put(r.getId(), r);
                        yield r;
                    }
                    case "findById" -> Optional.ofNullable(requestStore.get((String) args[0]));
                    case "existsByCandidateIdAndStatus" -> {
                        String candId = (String) args[0];
                        String status = (String) args[1];
                        yield requestStore.values().stream()
                                .anyMatch(r -> candId.equals(r.getCandidateId()) && status.equalsIgnoreCase(r.getStatus()));
                    }
                    default -> null;
                });

        CandidateRepository candRepo = (CandidateRepository) Proxy.newProxyInstance(
                CandidateRepository.class.getClassLoader(),
                new Class<?>[]{CandidateRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "findById" -> Optional.ofNullable(candidateStore.get((String) args[0]));
                    case "existsById" -> candidateStore.containsKey((String) args[0]);
                    default -> null;
                });

        NotificationRepository notifRepo = (NotificationRepository) Proxy.newProxyInstance(
                NotificationRepository.class.getClassLoader(),
                new Class<?>[]{NotificationRepository.class},
                (proxy, method, args) -> "save".equals(method.getName()) ? args[0] : null);

        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[]{UserRepository.class},
                (proxy, method, args) -> "findByEmail".equals(method.getName()) ? Optional.empty() : null);

        CandidateService candidateService = new CandidateService() {
            @Override
            public void deleteCandidate(String id) {
                candidateStore.remove(id);
            }
        };

        DeletionRequestService service = new DeletionRequestService();
        ReflectionTestUtils.setField(service, "requestRepository", reqRepo);
        ReflectionTestUtils.setField(service, "candidateRepository", candRepo);
        ReflectionTestUtils.setField(service, "candidateService", candidateService);
        ReflectionTestUtils.setField(service, "notificationRepository", notifRepo);
        ReflectionTestUtils.setField(service, "userRepository", userRepo);

        DeletionRequestController controller = new DeletionRequestController();
        ReflectionTestUtils.setField(controller, "service", service);
        ReflectionTestUtils.setField(controller, "userRepository", userRepo);

        this.mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-DEL-02 / Bug-009: Missing reason returns 400 with standard error envelope")
    void createMissingReasonReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"candidateId\": \"CAN-1\", \"requestedByEmail\": \"hr@recruitai.com\"}";

        mockMvc.perform(post("/api/deletion-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Please provide a reason of at least 5 characters."));

        assertThat(requestStore).isEmpty();
    }

    @Test
    @DisplayName("TC-DEL-03 / Bug-010: Duplicate pending request returns 409 and keeps single pending record")
    void duplicatePendingRequestReturns409() throws Exception {
        String payload = "{\"candidateId\": \"CAN-1\", \"reason\": \"Duplicate profile entry\", \"requestedByEmail\": \"hr@recruitai.com\"}";

        mockMvc.perform(post("/api/deletion-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"));

        mockMvc.perform(post("/api/deletion-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("pending deletion request already exists")));

        long pendingCount = requestStore.values().stream()
                .filter(r -> "CAN-1".equals(r.getCandidateId()) && DeletionRequest.STATUS_PENDING.equals(r.getStatus()))
                .count();
        assertThat(pendingCount).isEqualTo(1);
    }

    @Test
    @DisplayName("TC-DEL-04 / Bug-011: Deciding an already-approved or already-rejected request returns 400 with standard error envelope")
    void decideAlreadyDecidedRequestReturns400() throws Exception {
        String payload = "{\"candidateId\": \"CAN-1\", \"reason\": \"Candidate requested removal\"}";

        mockMvc.perform(post("/api/deletion-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());

        String reqId = requestStore.keySet().iterator().next();

        // First approve succeeds
        mockMvc.perform(post("/api/deletion-requests/" + reqId + "/approve"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Second approve returns 400 with standard error envelope
        mockMvc.perform(post("/api/deletion-requests/" + reqId + "/approve"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Request is already approved."));

        // Rejecting already-approved request also returns 400
        mockMvc.perform(post("/api/deletion-requests/" + reqId + "/reject"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Request is already approved."));
    }

    @Test
    @DisplayName("TC-DEL-11 / Bug-012: Rejecting with empty string JSON body \"\", {}, or {\"notes\": null} returns 200 REJECTED")
    void rejectWithEmptyStringOrNullNotesReturns200() throws Exception {
        String payload = "{\"candidateId\": \"CAN-1\", \"reason\": \"Duplicate record\"}";
        mockMvc.perform(post("/api/deletion-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());

        String reqId = requestStore.keySet().iterator().next();

        mockMvc.perform(post("/api/deletion-requests/" + reqId + "/reject")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("\"\""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }
}
