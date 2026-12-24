package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Job;
import com.recruitai.agent.exception.GlobalExceptionHandler;
import com.recruitai.agent.repository.JobRepository;
import com.recruitai.agent.repository.NotificationRepository;
import com.recruitai.agent.service.JobService;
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
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
                (proxy, method, args) -> switch (method.getName()) {
                    case "save" -> (Job) args[0];
                    case "findAll" -> {
                        if (args != null && args.length == 1 && args[0] instanceof Pageable pageable) {
                            yield new PageImpl<>(Collections.emptyList(), pageable, 0);
                        }
                        yield Collections.emptyList();
                    }
                    case "findById" -> Optional.empty();
                    default -> null;
                });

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
    @DisplayName("TC-JOB-02 / Bug-007: POST /api/jobs with missing title and string skills returns 400 standard error envelope")
    void createJobMissingTitleReturns400() throws Exception {
        String payload = """
                {
                  "company": "OryFolks",
                  "department": "Engineering",
                  "industry": "Information Technology",
                  "location": "Nellore, AP",
                  "type": "Full-time",
                  "skills": ["Java", "Spring Boot", "MongoDB"]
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
    @DisplayName("TC-JOB-03 / Bug-008: POST /api/jobs discards unmapped experienceMin and experienceMax and returns 201 without them")
    void createJobDiscardsUnmappedExperienceMinAndMax() throws Exception {
        String payload = """
                {
                  "title": "Senior Java Developer",
                  "company": "OryFolks",
                  "department": "Engineering",
                  "industry": "Information Technology",
                  "location": "Nellore, AP",
                  "type": "Full-time",
                  "skills": ["Java", "Spring Boot", "MongoDB"],
                  "description": "Own and scale the RecruitAI backend services on Spring Boot and MongoDB, including the matching engine.",
                  "salary": "₹5L - ₹18L",
                  "experienceMin": 8,
                  "experienceMax": 4
                }
                """;

        mockMvc.perform(post("/api/jobs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("Open"))
                .andExpect(jsonPath("$.experienceMin").doesNotExist())
                .andExpect(jsonPath("$.experienceMax").doesNotExist());
    }

    @Test
    @DisplayName("TC-JOB-16 / Bug-024: Invalid salary formats ('abc', '80k', '$5L', reversed, degenerate) return 400")
    void createJobRejectsInvalidSalaryFormats() throws Exception {
        for (String badSalary : List.of("abc", "80k", "$5L", "$80k - $100k", "USD 50000", "0", "-", "₹15L - ₹10L", "")) {
            String payload = """
                    {
                      "title": "Senior Java Developer",
                      "company": "OryFolks",
                      "department": "Engineering",
                      "industry": "Information Technology",
                      "location": "Nellore, AP",
                      "type": "Full-time",
                      "skills": ["Java", "Spring Boot", "MongoDB"],
                      "description": "Own and scale the RecruitAI backend services on Spring Boot and MongoDB, including the matching engine.",
                      "salary": "%s"
                    }
                    """.formatted(badSalary);

            mockMvc.perform(post("/api/jobs")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(payload))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.status").value("error"))
                    .andExpect(jsonPath("$.message").value("Salary must be in rupees (e.g. ₹5L - ₹10L)"))
                    .andExpect(jsonPath("$.details.salary").value("Salary must be in rupees (e.g. ₹5L - ₹10L)"));
        }
    }

    @Test
    @DisplayName("TC-JOB-15: Valid Indian Rupee salary formats are accepted with 201")
    void createJobAcceptsValidRupeeSalaries() throws Exception {
        for (String goodSalary : List.of("₹5L - ₹10L", "5L to 10L", "Rs 5L - 10L", "500000 - 1000000 INR", "₹50,000 - ₹1,00,000", "5 - 10 LPA")) {
            String payload = """
                    {
                      "title": "Senior Java Developer",
                      "company": "OryFolks",
                      "department": "Engineering",
                      "industry": "Information Technology",
                      "location": "Nellore, AP",
                      "type": "Full-time",
                      "skills": ["Java", "Spring Boot", "MongoDB"],
                      "description": "Own and scale the RecruitAI backend services on Spring Boot and MongoDB, including the matching engine.",
                      "salary": "%s"
                    }
                    """.formatted(goodSalary);

            mockMvc.perform(post("/api/jobs")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(payload))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.salary").value(goodSalary));
        }
    }

    @Test
    @DisplayName("TC-JOB-22 / Bug-025: GET /api/jobs honors valid sortBy/sortDir, rejects invalid sortBy/sortDir with 400")
    void getAllJobsValidatesSortParameters() throws Exception {
        mockMvc.perform(get("/api/jobs").param("sortBy", "title").param("sortDir", "asc"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/jobs").param("sortBy", "unknownField").param("sortDir", "asc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.message").value("Invalid sort field: unknownField"));

        mockMvc.perform(get("/api/jobs").param("sortBy", "title").param("sortDir", "sideways"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"));

        mockMvc.perform(get("/api/jobs").param("sort", "title,asc"))
                .andExpect(status().isOk());
    }
}
