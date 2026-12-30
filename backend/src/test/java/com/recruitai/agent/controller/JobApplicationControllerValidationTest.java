package com.recruitai.agent.controller;

import com.recruitai.agent.entity.JobApplication;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.CandidateRepository;
import com.recruitai.agent.repository.JobApplicationRepository;
import com.recruitai.agent.repository.JobRepository;
import com.recruitai.agent.service.JobApplicationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class JobApplicationControllerValidationTest {

    private MockMvc mockMvc;
    private Map<String, JobApplication> storedApps;

    @BeforeEach
    void setUp() {
        storedApps = new HashMap<>();
        AtomicInteger seq = new AtomicInteger(1);

        JobApplicationRepository appRepo = (JobApplicationRepository) Proxy.newProxyInstance(
                JobApplicationRepository.class.getClassLoader(),
                new Class<?>[]{JobApplicationRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "save" -> {
                        JobApplication app = (JobApplication) args[0];
                        if (app.getId() == null) {
                            app.setId("APP-" + seq.getAndIncrement());
                        }
                        storedApps.put(app.getId(), app);
                        yield app;
                    }
                    case "findByCandidateIdAndJobId" -> {
                        String cid = (String) args[0];
                        String jid = (String) args[1];
                        yield storedApps.values().stream()
                                .filter(a -> cid.equals(a.getCandidateId()) && jid.equals(a.getJobId()))
                                .findFirst();
                    }
                    case "existsById" -> storedApps.containsKey(args[0]);
                    case "deleteById" -> {
                        storedApps.remove(args[0]);
                        yield null;
                    }
                    case "findById" -> Optional.ofNullable(storedApps.get(args[0]));
                    default -> null;
                });

        CandidateRepository candRepo = (CandidateRepository) Proxy.newProxyInstance(
                CandidateRepository.class.getClassLoader(),
                new Class<?>[]{CandidateRepository.class},
                (proxy, method, args) -> "existsById".equals(method.getName()) && "CAN-1".equals(args[0]));

        com.recruitai.agent.entity.Job openJob = new com.recruitai.agent.entity.Job();
        openJob.setId("JOB-1");
        openJob.setTitle("Java Developer");
        openJob.setStatus("Open");

        com.recruitai.agent.entity.Job closedJob = new com.recruitai.agent.entity.Job();
        closedJob.setId("JOB-CLOSED");
        closedJob.setTitle("Closed Role");
        closedJob.setStatus("Closed");

        JobRepository jobRepo = (JobRepository) Proxy.newProxyInstance(
                JobRepository.class.getClassLoader(),
                new Class<?>[]{JobRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "existsById" -> "JOB-1".equals(args[0]) || "JOB-CLOSED".equals(args[0]);
                    case "findById" -> {
                        if ("JOB-1".equals(args[0])) yield Optional.of(openJob);
                        if ("JOB-CLOSED".equals(args[0])) yield Optional.of(closedJob);
                        yield Optional.empty();
                    }
                    default -> null;
                });

        JobApplicationService service = new JobApplicationService();
        ReflectionTestUtils.setField(service, "applicationRepository", appRepo);
        ReflectionTestUtils.setField(service, "candidateRepository", candRepo);
        ReflectionTestUtils.setField(service, "jobRepository", jobRepo);

        JobApplicationController controller = new JobApplicationController();
        ReflectionTestUtils.setField(controller, "applicationService", service);

        this.mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-APP-01 / Bug-026: POST /api/applications defaults stage to 'Applied' and returns 201")
    void createApplicationDefaultsStageToApplied() throws Exception {
        String payload = """
                {
                  "candidateId": "CAN-1",
                  "jobId": "JOB-1",
                  "source": "Portal"
                }
                """;

        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.candidateId").value("CAN-1"))
                .andExpect(jsonPath("$.jobId").value("JOB-1"))
                .andExpect(jsonPath("$.stage").value("Applied"))
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    @DisplayName("TC-APP-02 & TC-APP-03: Duplicate application returns 409; unknown candidate/job returns 404")
    void createApplicationDuplicateAndNotFoundHandledCleanly() throws Exception {
        String payload = "{\"candidateId\": \"CAN-1\", \"jobId\": \"JOB-1\"}";
        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value("error"));

        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\": \"CAN-999\", \"jobId\": \"JOB-1\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value("error"));

        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\": \"CAN-1\", \"jobId\": \"JOB-999\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value("error"));

        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\": \"CAN-1\", \"jobId\": \"null\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"));
    }

    @Test
    @DisplayName("TC-APP-04: Applying to a closed job returns 400 with standard error envelope")
    void createApplicationForClosedJobReturns400() throws Exception {
        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\": \"CAN-1\", \"jobId\": \"JOB-CLOSED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.message").value("Cannot apply to a closed job."));
    }

    @Test
    @DisplayName("TC-APP-05, TC-APP-07 & TC-APP-08: Init stages is idempotent; invalid stage outcome returns 400; FAIL sets REJECTED")
    void stagesLifecycleAndValidation() throws Exception {
        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\": \"CAN-1\", \"jobId\": \"JOB-1\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/applications/APP-1/stages/init"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stages.length()").value(5));

        mockMvc.perform(post("/api/applications/APP-1/stages/init"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stages.length()").value(5));

        mockMvc.perform(post("/api/applications/APP-1/stages/record")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"Screening\", \"outcome\": \"INVALID\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"));

        mockMvc.perform(post("/api/applications/APP-1/stages/record")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"Screening\", \"outcome\": \"FAIL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }

    @Test
    @DisplayName("TC-APP-10: DELETE /api/applications/{id} returns 204 for valid id and 404 for unknown id")
    void deleteApplicationReturns204Or404() throws Exception {
        String payload = "{\"candidateId\": \"CAN-1\", \"jobId\": \"JOB-1\"}";
        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());

        mockMvc.perform(delete("/api/applications/APP-1"))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/applications/APP-999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value("error"));
    }
}
