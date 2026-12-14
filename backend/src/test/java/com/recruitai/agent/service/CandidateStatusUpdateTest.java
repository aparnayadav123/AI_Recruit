package com.recruitai.agent.service;

import com.recruitai.agent.controller.CandidateController;
import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.CandidateRepository;
import com.recruitai.agent.repository.NotificationRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CandidateStatusUpdateTest {

    private MockMvc buildMockMvc(Candidate existing, List<String> auditCalls, AtomicBoolean savedCalled) {
        CandidateRepository repoProxy = (CandidateRepository) Proxy.newProxyInstance(
                CandidateRepository.class.getClassLoader(),
                new Class<?>[]{CandidateRepository.class},
                (proxy, method, args) -> {
                    if ("findById".equals(method.getName())) {
                        return Optional.of(existing);
                    }
                    if ("save".equals(method.getName())) {
                        savedCalled.set(true);
                        return args[0];
                    }
                    return null;
                });

        NotificationRepository notifProxy = (NotificationRepository) Proxy.newProxyInstance(
                NotificationRepository.class.getClassLoader(),
                new Class<?>[]{NotificationRepository.class},
                (proxy, method, args) -> "save".equals(method.getName()) ? args[0] : null);

        CandidateLifecycleService lifecycleStub = new CandidateLifecycleService() {
            @Override
            public com.recruitai.agent.entity.JobApplication syncApplication(Candidate c) {
                return null;
            }

            @Override
            public void audit(String candidateId, String action, String detail, String actor,
                              String fromStatus, String toStatus, String jobId) {
                auditCalls.add(candidateId + "|" + action + "|" + fromStatus + "->" + toStatus + "|" + detail);
            }
        };

        CandidateService service = new CandidateService();
        ReflectionTestUtils.setField(service, "candidateRepository", repoProxy);
        ReflectionTestUtils.setField(service, "notificationRepository", notifProxy);
        ReflectionTestUtils.setField(service, "lifecycleService", lifecycleStub);

        CandidateController controller = new CandidateController();
        ReflectionTestUtils.setField(controller, "candidateService", service);

        return MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private static Candidate sampleCandidate() {
        Candidate existing = new Candidate();
        existing.setId("CAN-1");
        existing.setName("Test Candidate");
        existing.setEmail("test.cand@example.com");
        existing.setStatus("New");
        existing.setJobId("JOB-1");
        return existing;
    }

    @Test
    @DisplayName("TC-CAND-010 / Bug-004: PATCH /api/candidates/{id}/status records previousStatus and writes audit entry")
    void updateCandidateStatusRecordsPreviousStatusAndAudit() throws Exception {
        Candidate existing = sampleCandidate();
        List<String> auditCalls = new ArrayList<>();
        AtomicBoolean savedCalled = new AtomicBoolean(false);
        MockMvc mockMvc = buildMockMvc(existing, auditCalls, savedCalled);

        mockMvc.perform(patch("/api/candidates/CAN-1/status")
                        .param("status", "Interview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Interview"))
                .andExpect(jsonPath("$.previousStatus").value("New"));

        assertThat(savedCalled.get()).isTrue();
        assertThat(existing.getPreviousStatus()).isEqualTo("New");
        assertThat(existing.getStatus()).isEqualTo("Interview");
        assertThat(auditCalls).hasSize(1);
        assertThat(auditCalls.get(0)).contains("STATUS_CHANGE").contains("New->Interview");
    }

    @Test
    @DisplayName("TC-CAND-011 / Bug-005: PATCH /api/candidates/{id}/status with invalid status returns 400 and leaves status unchanged")
    void updateCandidateStatusRejectsInvalidStatus() throws Exception {
        Candidate existing = sampleCandidate();
        List<String> auditCalls = new ArrayList<>();
        AtomicBoolean savedCalled = new AtomicBoolean(false);
        MockMvc mockMvc = buildMockMvc(existing, auditCalls, savedCalled);

        mockMvc.perform(patch("/api/candidates/CAN-1/status")
                        .param("status", "XYZ"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Invalid candidate status")));

        assertThat(savedCalled.get()).isFalse();
        assertThat(existing.getStatus()).isEqualTo("New");
        assertThat(existing.getPreviousStatus()).isNull();
        assertThat(auditCalls).isEmpty();
    }
}
