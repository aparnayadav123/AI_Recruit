package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Job;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.JobRepository;
import com.recruitai.agent.repository.NotificationRepository;
import com.recruitai.agent.service.JobService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class JobControllerValidationTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        JobRepository jobRepo = (JobRepository) Proxy.newProxyInstance(
                JobRepository.class.getClassLoader(),
                new Class<?>[]{JobRepository.class},
                (proxy, method, args) -> "save".equals(method.getName()) ? (Job) args[0] : null);

        NotificationRepository notifRepo = (NotificationRepository) Proxy.newProxyInstance(
                NotificationRepository.class.getClassLoader(),
                new Class<?>[]{NotificationRepository.class},
                (proxy, method, args) -> "save".equals(method.getName()) ? args[0] : null);

        JobService jobService = new JobService();
        ReflectionTestUtils.setField(jobService, "jobRepository", jobRepo);
        ReflectionTestUtils.setField(jobService, "notificationRepository", notifRepo);

        JobController controller = new JobController();
        ReflectionTestUtils.setField(controller, "jobService", jobService);

        this.mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-JOB-01 / Bug-006: POST /api/jobs with string skills array returns 201 unpublished with status Open")
    void createJobWithStringSkillsSucceeds() throws Exception {
        String payload = """
                {
                  "title": "Senior Java Developer",
                  "company": "OryFolks",
                  "department": "Engineering",
                  "industry": "Information Technology",
                  "location": "Nellore, AP",
                  "type": "Full-time",
                  "experienceMin": 4,
                  "experienceMax": 8,
                  "skills": ["Java", "Spring Boot", "MongoDB"]
                }
                """;

        mockMvc.perform(post("/api/jobs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Open"))
                .andExpect(jsonPath("$.publishedToCareers").value(false))
                .andExpect(jsonPath("$.employmentType").value("Full-time"))
                .andExpect(jsonPath("$.experienceMin").value(4.0))
                .andExpect(jsonPath("$.experienceMax").value(8.0))
                .andExpect(jsonPath("$.experienceLevel").value("4-8 years"))
                .andExpect(jsonPath("$.skills[0].name").value("Java"))
                .andExpect(jsonPath("$.skills[0].weight").value(50));
    }

    @Test
    @DisplayName("POST /api/jobs with SkillWeight objects continues to work")
    void createJobWithSkillWeightObjectsSucceeds() throws Exception {
        String payload = """
                {
                  "title": "Backend Engineer",
                  "company": "OryFolks",
                  "department": "Engineering",
                  "industry": "Information Technology",
                  "location": "Hyderabad",
                  "description": "Build resilient Java and Spring Boot microservices for enterprise hiring.",
                  "skills": [{"name": "Java", "weight": 85}]
                }
                """;

        mockMvc.perform(post("/api/jobs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Open"))
                .andExpect(jsonPath("$.skills[0].name").value("Java"))
                .andExpect(jsonPath("$.skills[0].weight").value(85));
    }

    @Test
    @DisplayName("TC-JOB-02: POST /api/jobs with missing title returns 400 standard error envelope")
    void createJobMissingTitleReturns400() throws Exception {
        String payload = """
                {
                  "company": "OryFolks",
                  "department": "Engineering",
                  "industry": "Information Technology",
                  "location": "Nellore, AP",
                  "skills": ["Java"]
                }
                """;

        mockMvc.perform(post("/api/jobs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.details.title").isNotEmpty());
    }

    @Test
    @DisplayName("TC-JOB-03: POST /api/jobs with experienceMin > experienceMax returns 400")
    void createJobInvalidExperienceRangeReturns400() throws Exception {
        String payload = """
                {
                  "title": "Senior Java Developer",
                  "company": "OryFolks",
                  "department": "Engineering",
                  "industry": "Information Technology",
                  "location": "Nellore, AP",
                  "experienceMin": 8,
                  "experienceMax": 4,
                  "skills": ["Java"]
                }
                """;

        mockMvc.perform(post("/api/jobs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("cannot be greater than maximum experience")));
    }
}
